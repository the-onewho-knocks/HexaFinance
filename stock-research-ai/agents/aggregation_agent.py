import json

from agents.report_summary import build_executive_summary, money, number
from core.exceptions import LLMError
from loguru import logger
from providers.llm.gateway import LLMGateway
from schemas.llm import LLMRequest


class AggregationAgent:
    def __init__(self):
        self._llm = LLMGateway()

    async def run(self, agent_outputs: dict) -> dict:
        news = agent_outputs.get("news", {})
        financial = agent_outputs.get("financial", {})
        market = agent_outputs.get("market", {})
        sec = agent_outputs.get("sec", {})
        memory = agent_outputs.get("memory", {})
        qdrant = agent_outputs.get("qdrant", "")

        result = None
        if self._llm.available:
            try:
                result = await self._llm_aggregate(news, financial, market, sec, memory, qdrant)
            except LLMError as exc:
                logger.warning(f"Research aggregation model unavailable: {exc}")
        if result is None:
            result = self._deterministic_aggregate(news, financial, market, sec, memory, qdrant)

        for field in ("strengths", "risks", "opportunities", "red_flags"):
            result[field] = self._normalize_insights(result.get(field, []))

        return result


    @staticmethod
    def _normalize_insights(items: list) -> list[dict]:
        import re

        valid_sources = {
            "News", "Financial", "Market", "SEC", "Qdrant", "Memory"
        }

        normalized = []

        for item in items:
            if isinstance(item, dict):
                point = str(item.get("point", ""))
                source = item.get("source")
            else:
                point = str(item)
                source = None

            # Extract source even when followed by punctuation.
            match = re.search(
                r"\s*\(([^()]*)\)[.!?]?\s*$",
                point
            )

            if match and not source:
                candidate = match.group(1).strip()

                sources = [
                    s.strip()
                    for s in candidate.split(",")
                ]

                if sources and all(s in valid_sources for s in sources):
                    source = ", ".join(sources)
                    point = point[:match.start()].strip()

            if point:
                normalized.append({
                    "point": point,
                    "source": str(source) if source else "Analysis",
                })

        return normalized

    async def _llm_aggregate(
        self, news: dict, financial: dict,
        market: dict, sec: dict, memory: dict,
        qdrant_context: str = "",
    ) -> dict:
        prompt = (
            "Financial analyst task. Synthesize the 6 sources below into one detailed "
            "recommendation. Weigh all sources together. Treat News/Market as sentiment "
            "signals, Financial/SEC as factual. Flag contradictions. If a source is N/A, "
            "note it as a gap and lower confidence_score.\n\n"
            f"News: {news.get('news_summary', 'N/A')}\n"
            f"Financial: {financial.get('financial_summary', 'N/A')}\n"
            f"Market: {market.get('market_summary', 'N/A')}\n"
            f"SEC: {sec.get('sec_summary', 'N/A')}\n"
            f"Risks stated in the filing: {json.dumps(sec.get('risk_factors', []), ensure_ascii=False)}\n"
            f"Memory: {memory.get('memory_summary', 'N/A')}\n"
            f"Qdrant (semantic SEC filing chunks): {qdrant_context}\n\n"
            "For strengths, risks, opportunities and red flags, give up to three specific "
            "points per section and identify the source. Write the executive summary for a "
            "reader who is new to investing. Use short paragraphs separated by blank lines. "
            "Explain the company’s financial results and what the numbers mean in plain language, "
            "then describe the most relevant market move, news, or filing risks and any important gaps. "
            "Use only the supplied facts and define any essential financial terms.\n\n"
            "Return ONLY this JSON (no markdown, no preamble), empty arrays if nothing notable:\n"
            '{"recommendation":"BUY|SELL|HOLD","confidence_score":0.0-1.0,'
            '"executive_summary":"plain-language paragraphs","strengths":[],"risks":[],'
            '"opportunities":[],"red_flags":[],"data_gaps":[]}'
        )

        req = LLMRequest(prompt=prompt, max_tokens=2048, temperature=0.3)
        resp = await self._llm.complete(req)
        result = self._parse_llm_response(resp.text, news, financial, market, sec, memory)
        if result.get("source") == "llm":
            result["model"] = resp.model
        return result

    def _parse_llm_response(
        self, text: str, news: dict, financial: dict,
        market: dict, sec: dict, memory: dict,
    ) -> dict:
        try:
            data = json.loads(text.strip().removeprefix("```json").removeprefix("```").removesuffix("```").strip())
            confidence = float(data.get("confidence_score", 0.5))
            if (
                not 0 <= confidence <= 1
                or data.get("recommendation") not in ("BUY", "SELL", "HOLD")
                or not isinstance(data.get("executive_summary"), str)
                or not data["executive_summary"].strip()
                or not all(isinstance(data.get(field, []), list) for field in ("strengths", "risks", "opportunities", "red_flags"))
            ):
                raise ValueError("invalid aggregation output")
            return {
                "executive_summary": data.get("executive_summary", ""),
                "investment_thesis": data.get("investment_thesis", ""),
                "recommendation": data.get("recommendation", "HOLD"),
                "confidence_score": confidence,
                "strengths": data.get("strengths", []),
                "risks": data.get("risks", []),
                "opportunities": data.get("opportunities", []),
                "red_flags": data.get("red_flags", []),
                "memory_summary": memory.get("memory_summary", ""),
                "news_summary": news.get("news_summary", ""),
                "financial_summary": financial.get("financial_summary", ""),
                "market_summary": market.get("market_summary", ""),
                "sec_summary": sec.get("sec_summary", ""),
                "sec_risk_factors": sec.get("risk_factors", []),
                "sec_red_flags": sec.get("red_flags", []),
                "sec_opportunities": sec.get("opportunities", []),
                "sec_insider_trades": sec.get("insider_trading", []),
                "sec_management_outlook": sec.get("management_outlook", ""),
                "source": "llm",
                "error": None,
            }
        except (AttributeError, TypeError, ValueError):
            return self._deterministic_aggregate(
                news, financial, market, sec, memory,
            )

    def _deterministic_aggregate(
        self, news: dict, financial: dict,
        market: dict, sec: dict, memory: dict,
        qdrant_context: str = "",
    ) -> dict:
        news_text = news.get("news_summary", "")
        fin_text = financial.get("financial_summary", "")
        mkt_text = market.get("market_summary", "")
        sec_text = sec.get("sec_summary", "")
        mem_text = memory.get("memory_summary", "")

        strengths: list[str] = []
        risks: list[str] = []

        fin_metrics = financial.get("key_metrics", {})

        if fin_metrics.get("pe_ratio") and fin_metrics["pe_ratio"] < 25:
            strengths.append("Reasonable valuation (P/E ratio)")
        if fin_metrics.get("debt_to_equity") and fin_metrics["debt_to_equity"] < 1.5:
            strengths.append("Healthy debt-to-equity ratio")
        revenue = number(fin_metrics.get("revenue"))
        if revenue is not None and revenue > 0:
            strengths.append(f"Reported {money(revenue)} in sales for the latest financial period (Financial)")

        fin_risks = financial.get("risks", [])
        risks.extend(f"{risk} (Financial)" for risk in fin_risks)

        sec_risks = sec.get("risk_factors", [])
        risks.extend(f"{risk} (SEC)" for risk in sec_risks)

        sec_red_flags = sec.get("red_flags", [])
        sec_opportunities = sec.get("opportunities", [])
        sec_insider_trades = sec.get("insider_trading", [])
        sec_management_outlook = sec.get("management_outlook", "")
        sec_key_metrics = sec.get("key_metrics", {})

        red_flags = list(sec_red_flags)
        opportunities = [f"{point} (SEC)" if isinstance(point, str) else point for point in sec_opportunities]

        confidence = 0.5

        # Confidence boost from positive management outlook
        if sec_management_outlook:
            positive_words = ["growth", "increase", "strong",
                              "positive", "improvement", "record"]
            if any(w in sec_management_outlook.lower() for w in positive_words):
                confidence = min(confidence + 0.05, 1.0)

        # Insider selling penalty
        sell_count = sum(
            1 for t in sec_insider_trades
            if "sell" in str(t.get("document", "")).lower()
        )
        if sell_count >= 3:
            red_flags.append(f"Multiple insider sales detected ({sell_count})")
            confidence = max(confidence - 0.1, 0)

        sentiment = news.get("sentiment", "neutral")
        recommendation = "HOLD"

        if sentiment == "positive" and len(strengths) >= 2:
            recommendation = "BUY"
            confidence = 0.65
        elif sentiment == "negative" or len(risks) >= 2:
            recommendation = "SELL"
            confidence = 0.55

        return {
            "executive_summary": build_executive_summary(news, financial, market, sec),
            "investment_thesis": f"Analysis based on {len(strengths)} strengths and {len(risks)} risk factors.",
            "recommendation": recommendation,
            "confidence_score": confidence,
            "strengths": strengths,
            "risks": risks,
            "red_flags": red_flags,
            "opportunities": opportunities,
            "memory_summary": mem_text,
            "news_summary": news_text,
            "financial_summary": fin_text,
            "market_summary": mkt_text,
            "sec_summary": sec_text,
            "source": "deterministic",
            "error": None,
        }
