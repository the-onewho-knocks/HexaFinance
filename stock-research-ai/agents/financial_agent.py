from tools.financial_tool import FinancialTool


class FinancialAgent:
    def __init__(self) -> None:
        self._tool = FinancialTool()

    async def run(self, symbol: str) -> dict:
        raw = await self._tool.get_financials(symbol)

        income = raw.get("income_statement", [])
        balance = raw.get("balance_sheet", [])
        ratios = raw.get("ratios", [])

        if not income and not balance:
            return {
                "financial_summary": f"Financial data unavailable for {symbol}.",
                "key_metrics": {},
                "risks": [],
                "error": raw.get("error"),
            }

        latest_income = income[0] if income else {}
        latest_balance = balance[0] if balance else {}
        latest_ratios = ratios[0] if ratios else {}

        revenue = latest_income.get("revenue")
        net_income = latest_income.get("netIncome")
        total_assets = latest_balance.get("totalAssets")
        total_liabilities = latest_balance.get("totalLiabilities")
        pe_ratio = (
            latest_ratios.get("priceEarningsRatio")
            or latest_ratios.get("priceToEarningsRatio")
            or latest_ratios.get("peRatio")
        )
        debt_equity = (
            latest_ratios.get("debtEquityRatio")
            or latest_ratios.get("debtToEquityRatio")
            or latest_ratios.get("debtEquity")
        )
        key_metrics = {
            "revenue": revenue,
            "net_income": net_income,
            "total_assets": total_assets,
            "total_liabilities": total_liabilities,
            "pe_ratio": pe_ratio,
            "debt_to_equity": debt_equity,
            "fiscal_period_end": latest_income.get("date") or latest_balance.get("date"),
        }

        risks = []
        if debt_equity and debt_equity > 2:
            risks.append("High debt-to-equity ratio")
        if net_income and revenue and net_income / revenue < 0.05:
            risks.append("Low profit margin")

        figures = ", ".join(
            f"{label}: ${value:,.0f}" for label, value in (
                ("Revenue", revenue), ("Net income", net_income),
                ("Assets", total_assets), ("Liabilities", total_liabilities),
            ) if value is not None
        )
        summary = figures or "No figures were reported for the selected period."
        if key_metrics["fiscal_period_end"]:
            summary += f" (period ended {key_metrics['fiscal_period_end']})."
        if pe_ratio is not None:
            summary += f" P/E: {pe_ratio}."
        if debt_equity is not None:
            summary += f" D/E: {debt_equity}."
        if raw.get("source") == "sec_company_facts":
            summary += " Source: SEC annual financial statements."

        return {
            "financial_summary": summary,
            "key_metrics": key_metrics,
            "risks": risks,
            "source": raw.get("source"),
            "sources": raw.get("sources", []),
            "error": None,
        }