import asyncio
import re
from collections import defaultdict
from html import unescape
from html.parser import HTMLParser

from loguru import logger

from providers.finance.sec_client import ARCHIVES, SECClient


class FilingTextParser(HTMLParser):
    block_tags = {"div", "p", "li", "br", "tr", "h1", "h2", "h3", "h4", "h5", "h6"}
    hidden_tags = {"head", "script", "style", "ix:header", "ix:hidden"}

    def __init__(self):
        super().__init__()
        self.parts: list[str] = []
        self.hidden: list[str] = []

    def handle_starttag(self, tag, attrs):
        if tag in self.hidden_tags:
            self.hidden.append(tag)
        elif not self.hidden and tag in self.block_tags:
            self.parts.append("\n")
        elif not self.hidden and tag in {"td", "th"}:
            self.parts.append(" ")

    def handle_endtag(self, tag):
        if self.hidden and self.hidden[-1] == tag:
            self.hidden.pop()
        elif not self.hidden and tag in self.block_tags:
            self.parts.append("\n")

    def handle_data(self, data):
        if not self.hidden:
            self.parts.append(data)


def filing_text(html: str) -> str:
    parser = FilingTextParser()
    parser.feed(html)
    parser.close()
    return "\n".join(line for raw in "".join(parser.parts).splitlines() if (line := " ".join(raw.split())))


def filing_section(text: str, heading: str, next_heading: str) -> str:
    for start in re.finditer(rf"^{heading}[^\S\n]*$", text, re.IGNORECASE | re.MULTILINE):
        tail = text[start.end():]
        end = re.search(rf"^(?:{next_heading})\b", tail, re.IGNORECASE | re.MULTILINE)
        # Table-of-contents entries have no body between consecutive headings.
        if end:
            section = tail[:end.start()].strip()
            if any(len(line) >= 140 for line in section.splitlines()):
                return section
    return ""


def annual_report_exhibit_name(html: str) -> str | None:
    for row in re.findall(r"<tr\b[^>]*>.*?</tr\s*>", html, re.IGNORECASE | re.DOTALL):
        if "annual report" not in row.lower():
            continue
        if not re.match(r"^13(?:\.\d+)?\s", filing_text(row)):
            continue
        for href in re.findall(r"""\bhref\s*=\s*["']([^"']+)["']""", row, re.IGNORECASE):
            # Only open a document within the same filing accession.
            if re.fullmatch(r"[a-z0-9][a-z0-9_.-]*\.html?", href, re.IGNORECASE):
                return href
    return None


class SECTool:
    def __init__(self) -> None:
        self._client = SECClient()

    async def get_filings(
        self,
        symbol: str,
        form_type: str = "10-K",
        hits: int = 3,
    ) -> dict:
        try:
            filings = await self._client.search_filings(
                query=symbol,
                form_type=form_type,
                hits=hits,
            )
            return {
                "filings": filings,
                "total": len(filings),
                "source": "sec",
                "form_type": form_type,
                "error": None,
            }
        except Exception as exc:
            logger.warning(f"SEC filings fetch failed for {symbol}: {exc}")
            return {
                "filings": [],
                "total": 0,
                "source": "sec",
                "form_type": form_type,
                "error": str(exc),
            }

    async def get_all_filings(self, symbol: str) -> dict:
        result: dict = {
            "symbol": symbol,
            "cik": None,
            "filings_by_type": defaultdict(list),
            "latest_10k_html": "",
            "insider_trades": [],
            "error": None,
        }

        cik = await self._client.cik_from_ticker(symbol)
        if not cik:
            logger.warning(f"CIK lookup failed for {symbol}, falling back to search")
            return self._fallback(symbol, "CIK lookup failed")

        result["cik"] = cik

        try:
            submissions = await self._client.get_submissions(cik)
        except Exception as exc:
            logger.warning(f"Submissions fetch failed for {symbol}: {exc}")
            return self._fallback(symbol, str(exc))

        recent = submissions.get("filings", {}).get("recent", {})
        forms = recent.get("form", [])
        accession = recent.get("accessionNumber", [])
        primary_doc = recent.get("primaryDocument", [])
        filing_date = recent.get("filingDate", [])

        for i in range(len(forms)):
            ftype = forms[i]
            if ftype in ("10-K", "10-Q", "8-K", "4"):
                result["filings_by_type"][ftype].append({
                    "form": ftype,
                    "accession_number": accession[i] if i < len(accession) else "",
                    "primary_document": primary_doc[i] if i < len(primary_doc) else "",
                    "filing_date": filing_date[i] if i < len(filing_date) else "",
                })

        # Fetch latest 10-K HTML
        latest_10k = None
        for f in result["filings_by_type"].get("10-K", []):
            latest_10k = f
            break

        if latest_10k:
            try:
                acc = latest_10k["accession_number"].replace("-", "")
                doc = latest_10k["primary_document"]
                html = await self._client.get_filing_html(cik, acc, doc)
                result["latest_10k_html"] = html
            except Exception as exc:
                logger.warning(f"10-K HTML fetch failed for {symbol}: {exc}")

        # Parse insider trades from Form 4
        result["insider_trades"] = self._parse_insider_trades(
            result["filings_by_type"].get("4", [])
        )

        return result

    async def get_annual_report_exhibit(self, filings: dict) -> tuple[str, str] | None:
        doc = annual_report_exhibit_name(filings["latest_10k_html"])
        annual = filings["filings_by_type"].get("10-K", [])
        if not doc or not annual:
            return None
        accession = annual[0]["accession_number"].replace("-", "")
        cik = filings["cik"]
        try:
            async with asyncio.timeout(12):
                html = await self._client.get_filing_html(cik, accession, doc)
        except Exception as exc:
            logger.warning("SEC annual report exhibit unavailable for {}: {}", filings["symbol"], type(exc).__name__)
            return None
        return html, ARCHIVES.format(cik=int(cik), accession=accession, primary_doc=doc)

    def extract_filing_content(self, html: str, *, is_exhibit: bool = False) -> dict:
        text = filing_text(html)
        item = r"Item[ \t]+"
        risk_heading = r"Risk\s+Factors"
        management_heading = r"Management['’]?s?\s+Discussion\s+and\s+Analysis[^\n]*"
        risks = filing_section(
            text,
            risk_heading if is_exhibit else rf"{item}1A\.?\s+{risk_heading}",
            r"Forward[- ]looking Statements|Consolidated Financial Statements" if is_exhibit else rf"{item}(?:1B|1C|2)",
        )
        management = filing_section(
            text,
            management_heading if is_exhibit else rf"{item}7\.?\s+{management_heading}",
            r"Risk Management|Risk Factors|Consolidated Financial Statements" if is_exhibit else rf"{item}(?:7A|8)",
        )
        reference = r"incorporated (?:herein )?by reference"
        risk_reference = len(risks) < 1000 and bool(re.search(reference, risks, re.I))
        management_reference = len(management) < 1000 and bool(re.search(reference, management, re.I))
        risks = "" if risk_reference else risks
        management = "" if management_reference else management
        paragraphs = risks.splitlines()
        risk_factors = []
        for index, line in enumerate(paragraphs):
            following = paragraphs[index + 1] if index + 1 < len(paragraphs) else ""
            if line == "•":
                line = f"•{following}"
            if 20 <= len(line) <= 230 and (
                line.startswith("•") or (
                    re.match(r"^(?:We\b|Our\b|The Company[’']s\b)", line)
                    and (len(following) >= 160 or re.search(r"\b(?:could|may|risks?|competition)\b", line, re.I))
                )
            ):
                risk_factors.append(line.lstrip("• ").rstrip(".;"))
        management_paragraphs = [
            line for line in management.splitlines()
            if len(line) >= 100 and not re.match(
                r"(?i)^(?:the following|this annual report|in this annual report|see item)", line,
            )
        ]
        return {
            "risk_factors": list(dict.fromkeys(risk_factors))[:6],
            "management": "\n\n".join(management_paragraphs)[:6000],
            "risk_disclosures_read": bool(risks),
            "management_discussion_read": bool(management_paragraphs),
            "references_annual_report": risk_reference or management_reference,
            "key_metrics": self._extract_key_metrics(" ".join(text.split())),
            "material_events": self.extract_material_events(html),
        }

    @staticmethod
    def _extract_key_metrics(text: str) -> dict:
        metrics = {}
        patterns = {
            "total_revenue": r"(?:total\s+)?revenues?\s*(?:of|:)?\s*\$?([0-9,]+(?:\.[0-9]+)?)\s*(?:million|billion|M|B)",
            "net_income": r"net\s+income\s*(?:of|:)?\s*\$?([0-9,]+(?:\.[0-9]+)?)\s*(?:million|billion|M|B)",
            "r_and_d": r"(?:research\s+(?:and|&)\s+development|R&D)\s*(?:expense|costs)?\s*(?:of|:)?\s*\$?([0-9,]+(?:\.[0-9]+)?)\s*(?:million|billion|M|B)",
        }
        for key, pat in patterns.items():
            m = re.search(pat, text, re.IGNORECASE)
            if m:
                raw = m.group(1).replace(",", "")
                try:
                    metrics[key] = float(raw)
                except ValueError:
                    pass
        return metrics

    def _parse_insider_trades(self, form4_list: list[dict]) -> list[dict]:
        trades = []
        for f in form4_list[:10]:
            doc = f.get("primary_document", "")
            # Basic metadata from submissions API
            trades.append({
                "type": "Form 4",
                "filing_date": f.get("filing_date", ""),
                "document": doc,
            })
        return trades

    def extract_material_events(self, html: str) -> list[str]:
        if not html:
            return []
        events_pat = r"Item\s*8\.?\s*01\s*(.*?)(?=Item\s*9\.?\s*01|\Z)"
        m = re.search(events_pat, html, re.DOTALL | re.IGNORECASE)
        if m:
            text = self._clean_html(m.group(1))
            return self._split_bullets(text)[:5]
        return []

    def _fallback(self, symbol: str, error: str) -> dict:
        return {
            "symbol": symbol,
            "cik": None,
            "filings_by_type": {},
            "latest_10k_html": "",
            "insider_trades": [],
            "error": error,
        }

    @staticmethod
    def _clean_html(html: str) -> str:
        return " ".join(unescape(re.sub(r"<[^>]+>", " ", html)).split())

    @staticmethod
    def _split_bullets(text: str) -> list[str]:
        items = re.split(r"(?:^|\n)\s*(?:•|[-*]|\d+\.)\s*", text)
        return [i.strip() for i in items if len(i.strip()) > 20]

    async def get_filing_document(self, url: str) -> dict:
        try:
            text = await self._client.get_filing_document(url)
            return {"text": text[:5000], "source": "sec", "error": None}
        except Exception as exc:
            logger.warning(f"SEC document fetch failed for {url}: {exc}")
            return {"text": "", "source": "sec", "error": str(exc)}

# from loguru import logger

# from providers.finance.sec_client import SECClient


# class SECTool:
#     def __init__(self) -> None:
#         self._client = SECClient()

#     async def get_filings(
#         self,
#         symbol: str,
#         form_type: str = "10-K",
#         hits: int = 3,
#     ) -> dict:
#         try:
#             cik = await self._client.resolve_cik(symbol)

#             if cik:
#                 filings = await self._client.search_filings(
#                     cik=cik,
#                     form_type=form_type,
#                     hits=hits,
#                 )
#             else:
#                 logger.warning(
#                     f"No CIK found for {symbol}, falling back to text search"
#                 )
#                 filings = await self._client.search_filings(
#                     query=symbol,
#                     form_type=form_type,
#                     hits=hits,
#                 )

#             # attach resolved url + title to each filing for downstream use
#             for f in filings:
#                 f["url"] = self._client.build_filing_url(f)
#                 f["title"] = self._client.build_title(f)

#             return {
#                 "filings": filings,
#                 "total": len(filings),
#                 "source": "sec",
#                 "error": None,
#             }

#         except Exception as exc:
#             logger.warning(
#                 f"SEC filings fetch failed for {symbol}: {exc}"
#             )

#             return {
#                 "filings": [],
#                 "total": 0,
#                 "source": "sec",
#                 "error": str(exc),
#             }

#     async def get_filing_document(self, url: str) -> dict:
#         try:
#             text = await self._client.get_filing_document(url)

#             return {
#                 "text": text[:5000],
#                 "source": "sec",
#                 "error": None,
#             }

#         except Exception as exc:
#             logger.warning(
#                 f"SEC document fetch failed for {url}: {exc}"
#             )

#             return {
#                 "text": "",
#                 "source": "sec",
#                 "error": str(exc),
#             }
