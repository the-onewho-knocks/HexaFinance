from datetime import date

from loguru import logger

from core.cache import cache_get, cache_set
from core.config import settings
from providers.finance.fmp_client import FMPClient
from providers.finance.sec_client import COMPANY_FACTS_URL, SECClient

ANNUAL_FORMS = {"10-K", "10-K/A", "20-F", "20-F/A"}
REVENUE_CONCEPTS = (
    "RevenueFromContractWithCustomerExcludingAssessedTax",
    "Revenues",
    "SalesRevenueNet",
    "RevenueFromContractWithCustomerIncludingAssessedTax",
)


def annual_values(facts: dict, names: tuple[str, ...], *, duration: bool) -> dict[str, float]:
    observations = []
    for index, name in enumerate(names):
        for row in facts.get(name, {}).get("units", {}).get("USD", []):
            if row.get("form") not in ANNUAL_FORMS or not isinstance(row.get("val"), (int, float)):
                continue
            try:
                end = date.fromisoformat(row["end"])
                if duration:
                    days = (end - date.fromisoformat(row["start"])).days
                    if not 320 <= days <= 400:
                        continue
            except (ValueError, KeyError, TypeError):
                continue
            observations.append((end.isoformat(), row.get("filed", ""), -index, row["val"]))
    # Later filings may restate a number. For the same date and filing, prefer the first concept.
    return {end: value for end, _, _, value in sorted(observations)}


def sec_annual_financials(data: dict) -> tuple[dict, dict]:
    facts = data.get("facts", {}).get("us-gaap", {})
    revenue = annual_values(facts, REVENUE_CONCEPTS, duration=True)
    income = annual_values(facts, ("NetIncomeLoss", "ProfitLoss"), duration=True)
    assets = annual_values(facts, ("Assets",), duration=False)
    liabilities = annual_values(facts, ("Liabilities",), duration=False)
    fiscal_years = revenue.keys() | income.keys()
    if not fiscal_years:
        fiscal_years = assets.keys() | liabilities.keys()
    if not fiscal_years:
        return {}, {}
    end = max(fiscal_years)
    return (
        {key: values[end] for key, values in (("revenue", revenue), ("netIncome", income)) if end in values}
        | {"date": end},
        {key: values[end] for key, values in (("totalAssets", assets), ("totalLiabilities", liabilities)) if end in values}
        | {"date": end},
    )


class FinancialTool:
    def __init__(self) -> None:
        self._client = FMPClient()
        self._sec = SECClient()

    async def get_financials(self, symbol: str) -> dict:
        if settings.fmp_api_key:
            try:
                income = await self._client.get_income_statement(symbol)
                balance = await self._client.get_balance_sheet(symbol)
                ratios = await self._client.get_ratios(symbol)
                if income or balance:
                    return {
                        "income_statement": (income or [])[:4], "balance_sheet": (balance or [])[:4], "ratios": (ratios or [])[:1], "source": "fmp",
                    }
            except Exception as exc:
                logger.warning("FMP financials unavailable for {}: {}", symbol, type(exc).__name__)

        try:
            key = f"annual_financials:{symbol}"
            cached = await cache_get("sec", key)
            if cached:
                return cached
            cik = await self._sec.cik_from_ticker(symbol)
            if not cik:
                raise ValueError("No SEC identifier for this symbol")
            facts = await self._sec.get_company_facts(cik)
            income, balance = sec_annual_financials(facts)
            if not income and not balance:
                raise ValueError("No annual USD financial statements for this symbol")
            result = {
                "income_statement": [income],
                "balance_sheet": [balance],
                "ratios": [],
                "source": "sec_company_facts",
                "sources": [{"type": "financial", "title": f"{symbol} annual financial facts (SEC)", "url": COMPANY_FACTS_URL.format(cik=cik)}],
            }
            await cache_set("sec", key, result, ttl=3600)
            return result
        except Exception as exc:
            logger.warning("SEC financials unavailable for {}: {}", symbol, type(exc).__name__)
            return {"error": "No source returned financial statements."}
