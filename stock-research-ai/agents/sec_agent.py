import json
import re

from loguru import logger

from providers.llm.gateway import LLMGateway
from schemas.llm import LLMRequest
from tools.sec_tool import SECTool


class SECAgent:
    def __init__(self) -> None:
        self._tool = SECTool()
        self._llm = LLMGateway()

    async def run(self, symbol: str) -> dict:
        filings_result = await self._tool.get_all_filings(symbol)

        # If CIK lookup failed, fall back to metadata-only search
        if not filings_result.get("cik"):
            return await self._metadata_fallback(symbol)

        html = filings_result.get("latest_10k_html", "")
        insider_trades = filings_result.get("insider_trades", [])

        filing = self._tool.extract_filing_content(html)
        sources = self._build_sources(filings_result)
        if filing["references_annual_report"]:
            exhibit = await self._tool.get_annual_report_exhibit(filings_result)
            if exhibit:
                exhibit_html, exhibit_url = exhibit
                supplement = self._tool.extract_filing_content(exhibit_html, is_exhibit=True)
                if supplement["risk_disclosures_read"] or supplement["management_discussion_read"]:
                    sources.append({"type": "sec", "title": "Annual report exhibit (SEC)", "url": exhibit_url})
                    for key in ("risk_factors", "management", "risk_disclosures_read", "management_discussion_read"):
                        filing[key] = filing[key] or supplement[key]

        risk_factors = filing["risk_factors"]
        mda_text = filing["management"]
        key_metrics = filing["key_metrics"]
        material_events = filing["material_events"]

        if self._llm.available:
            insights = await self._llm_insights(
                symbol, risk_factors, mda_text,
                insider_trades, material_events, key_metrics,
            )
        else:
            insights = self._deterministic_insights(
                risk_factors, mda_text,
                insider_trades, material_events, key_metrics,
            )

        sec_summary = self._build_summary(
            symbol, filings_result, risk_factors,
            insights, insider_trades,
        )

        return {
            "sec_summary": sec_summary,
            "risk_factors": insights.get("risk_factors", risk_factors),
            "management_outlook": insights.get("management_outlook", ""),
            "growth_trends": insights.get("growth_trends", []),
            "material_events": insights.get(
                "material_events", material_events
            ),
            "insider_trading": insights.get(
                "insider_trading", insider_trades
            ),
            "key_metrics": insights.get("key_metrics", key_metrics),
            "red_flags": insights.get("red_flags", []),
            "opportunities": insights.get("opportunities", []),
            "source": "sec",
            "sources": sources,
            "annual_filing_read": bool(html),
            "risk_disclosures_read": filing["risk_disclosures_read"],
            "management_discussion_read": filing["management_discussion_read"],
            "error": filings_result.get("error"),
        }

    async def _llm_insights(
        self,
        symbol: str,
        risk_factors: list[str],
        mda_text: str,
        insider_trades: list[dict],
        material_events: list[str],
        key_metrics: dict,
    ) -> dict:
        prompt = (
            f"Analyze SEC filings for {symbol} and return structured JSON with:\n"
            f"- risk_factors: list of top risks from the filing\n"
            f"- management_outlook: brief outlook from MD&A\n"
            f"- growth_trends: list of positive trends\n"
            f"- material_events: list of significant events\n"
            f"- red_flags: list of warning signs\n"
            f"- opportunities: list of opportunities\n"
            f"- key_metrics: dict of financial metrics\n\n"
            f"Risk factors: {str(risk_factors)[:3000]}\n\n"
            f"MD&A: {mda_text[:1500]}\n\n"
            f"Insider trades: {insider_trades}\n\n"
            f"Events: {material_events}\n\n"
            f"Metrics: {key_metrics}\n\n"
            "Respond in JSON format only."
        )

        try:
            req = LLMRequest(
                prompt=prompt, max_tokens=1024, temperature=0.3
            )
            resp = await self._llm.complete(req)
            return self._parse_llm_json(resp.text, risk_factors, mda_text, insider_trades, material_events, key_metrics)
        
        except Exception as exc:
            logger.warning(f"LLM SEC insights failed: {exc}")
            return self._deterministic_insights(
                risk_factors, mda_text,
                insider_trades, material_events, key_metrics,
            )

    def _deterministic_insights(
        self,
        risk_factors: list[str],
        mda_text: str,
        insider_trades: list[dict],
        material_events: list[str],
        key_metrics: dict,
    ) -> dict:
        red_flags = []
        opportunities = []
        growth_trends = []

        # Red flags from risk factors
        high_risk_keywords = ["material adverse", "significant loss",
                              "going concern", "substantial doubt"]
        for rf in risk_factors:
            if any(kw in rf.lower() for kw in high_risk_keywords):
                red_flags.append(rf)

        # Opportunities from MD&A
        # Use concrete developments management described, rather than general forward-looking boilerplate.
        growth_driver = re.compile(
            r"\b(?:net new business|higher client activity|higher customer demand|"
            r"new markets|expansion into|(?:revenue|sales|interest income) (?:increased|grew))\b",
            re.IGNORECASE,
        )
        if mda_text:
            sentences = re.split(r"(?<!\b[A-Za-z]\.[A-Za-z]\.)(?<=[.!?])\s+|\n+", mda_text)
            for sentence in sentences:
                sentence = sentence.strip("• ")
                if 45 <= len(sentence) <= 320 and growth_driver.search(sentence):
                    opportunities.append(sentence)
                    if len(opportunities) == 3:
                        break
            growth_sentences = [s for s in sentences
                                if "growth" in s.lower() or "increase" in s.lower()]
            growth_trends = growth_sentences[:3]

        # Red flags from insider trading
        insider_sell_count = 0
        for trade in insider_trades:
            doc = trade.get("document", "").lower()
            if "sell" in doc:
                insider_sell_count += 1
        if insider_sell_count >= 3:
            red_flags.append(
                f"High insider selling activity detected "
                f"({insider_sell_count} sell transactions)"
            )

        return {
            "risk_factors": risk_factors,
            "management_outlook": mda_text[:500] if mda_text else "",
            "growth_trends": growth_trends,
            "material_events": material_events,
            "insider_trading": insider_trades,
            "key_metrics": key_metrics,
            "red_flags": red_flags,
            "opportunities": opportunities,
        }

    async def _metadata_fallback(self, symbol: str) -> dict:
        raw = await self._tool.get_filings(symbol, form_type="10-K", hits=3)
        filings = raw.get("filings", [])

        if not filings:
            return {
                "sec_summary": (
                    f"Found {len(filings)} SEC filings for {symbol}. "
                    f"Content analysis unavailable (CIK lookup failed)."
                ),
                "risk_factors": [],
                "management_outlook": "",
                "growth_trends": [],
                "material_events": [],
                "insider_trading": [],
                "key_metrics": {},
                "red_flags": [],
                "opportunities": [],
                "source": "sec",
                "sources": [],
                "annual_filing_read": False,
                "risk_disclosures_read": False,
                "management_discussion_read": False,
                "error": raw.get("error"),
            }

        sources = []
        for f in filings[:3]:
            raw_title = (
                f.get("displayNames")
                or f.get("display_name")
                or f.get("summary")
                or ""
            )
            title = (
                "; ".join(raw_title)
                if isinstance(raw_title, list)
                else str(raw_title)
            )
            sources.append({
                "type": "sec",
                "title": title,
                "url": None,
            })

        return {
            "sec_summary": (
                f"Found {len(filings)} SEC filings for {symbol}. "
                f"Content analysis unavailable (CIK lookup failed)."
            ),
            "risk_factors": [],
            "management_outlook": "",
            "growth_trends": [],
            "material_events": [],
            "insider_trading": [],
            "key_metrics": {},
            "red_flags": [],
            "opportunities": [],
            "source": "sec",
            "sources": sources,
            "annual_filing_read": False,
            "risk_disclosures_read": False,
            "management_discussion_read": False,
            "error": raw.get("error"),
        }

    def _build_summary(
        self,
        symbol: str,
        filings_result: dict,
        risk_factors: list[str],
        insights: dict,
        insider_trades: list[dict],
    ) -> str:
        filings_by_type = filings_result.get("filings_by_type", {})
        counts = {k: len(v) for k, v in filings_by_type.items()}
        parts = [f"SEC analysis for {symbol}:"]

        if counts.get("10-K"):
            parts.append(f"Annual report (10-K): {counts['10-K']} filing(s)")
        if counts.get("10-Q"):
            parts.append(f"Quarterly reports (10-Q): {counts['10-Q']} filing(s)")
        if counts.get("8-K"):
            parts.append(f"Current reports (8-K): {counts['8-K']} filing(s)")

        if risk_factors:
            parts.append(
                f"Risk factors identified: {len(risk_factors)} key risks"
            )
        if insights.get("opportunities"):
            parts.append(
                f"Opportunities identified: {len(insights['opportunities'])}"
            )
        if insights.get("red_flags"):
            parts.append(
                f"Red flags: {len(insights['red_flags'])} warning signs"
            )
        if insider_trades:
            part = f"Insider trading activity detected: {len(insider_trades)} Form 4 filings"
            parts.append(part)

        return ". ".join(parts)

    def _build_sources(self, filings_result: dict) -> list[dict]:
        sources = []
        for ftype, filings in filings_result.get("filings_by_type", {}).items():
            for f in filings[:3]:
                title = f"{ftype} — filed {f.get('filing_date', '')}"
                doc = f.get("primary_document", "")
                url = (
                    f"https://www.sec.gov/Archives/edgar/data/"
                    f"{filings_result.get('cik')}/"
                    f"{f.get('accession_number', '').replace('-', '')}/{doc}"
                    if filings_result.get("cik") and doc else None
                )
                sources.append({"type": "sec", "title": title, "url": url})
        return sources
    
    def _parse_llm_json(self, text: str, risk_factors, mda_text, insider_trades, material_events, key_metrics) -> dict:
        import re
        # Strip markdown code fences
        cleaned = re.sub(r"```(?:json)?\s*", "", text).strip()
        # Try to find JSON object
        match = re.search(r"\{.*\}", cleaned, re.DOTALL)
        if match:
            return json.loads(match.group(0))
        # Fallback
        return self._deterministic_insights(risk_factors, mda_text, insider_trades, material_events, key_metrics)
