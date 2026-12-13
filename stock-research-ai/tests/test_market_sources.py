from tools.financial_tool import sec_annual_financials
from providers.finance.hexafinance_client import quote_number


def test_read_public_quote_fields():
    assert quote_number("$1,024.53") == 1024.53
    assert quote_number("−3.14%") == -3.14
    assert quote_number("N/A") is None
    assert quote_number("Infinity") is None


def test_sec_financials_use_same_fiscal_year_and_ignore_quarters():
    annual = {"form": "10-K", "start": "2024-09-29", "end": "2025-09-27", "filed": "2025-10-31"}
    prior = {"form": "10-K", "start": "2023-10-01", "end": "2024-09-28", "filed": "2024-11-01"}
    quarter = {"form": "10-Q", "start": "2025-09-28", "end": "2025-12-27", "filed": "2026-01-30"}

    def series(*rows):
        return {"units": {"USD": [{**row, "val": value} for row, value in rows]}}

    result = {
        "facts": {"us-gaap": {
            "Revenues": series((annual, 400), (prior, 350), (quarter, 95)),
            "NetIncomeLoss": series((annual, 95), (prior, 91), (quarter, 25)),
            "Assets": series((annual, 320), (quarter, 330)),
            "Liabilities": series((prior, 200)),
        }},
    }
    income, balance = sec_annual_financials(result)
    assert income == {"date": "2025-09-27", "revenue": 400, "netIncome": 95}
    assert balance == {"date": "2025-09-27", "totalAssets": 320}
