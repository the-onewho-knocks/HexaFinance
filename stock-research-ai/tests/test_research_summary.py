from agents.report_summary import build_executive_summary
from tools.sec_tool import SECTool


def test_filing_extraction_reads_the_body_and_decodes_entities():
    filing = """
    <ix:header>Hidden XBRL metadata that mentions risk factors</ix:header>
    <table><tr><td>Item 1A.</td><td>Risk Factors</td></tr>
    <tr><td>Item 1B.</td><td>Unresolved Staff Comments</td></tr></table>
    <table><tr><td>Item 1A.</td><td>Risk Factors</td></tr></table>
    <div>We Face Competition&#160;in Our Markets</div>
    <div>Competitors can offer lower prices and deliver products faster. These pressures could reduce the company's sales, make it harder to win customers, and increase the cost of keeping its existing customers.</div>
    <div>Item 1B. Unresolved Staff Comments</div>
    <div>Item 7. Management&#8217;s Discussion and Analysis of Financial Condition and Results of Operations</div>
    <div>Our sales increased because customers bought more products in the last quarter and the company added several retail locations. Those locations contributed sales for only part of the quarter.</div>
    <div>Item 7A. Quantitative and Qualitative Disclosures About Market Risk</div>
    """
    content = SECTool().extract_filing_content(filing)
    assert content["risk_factors"] == ["We Face Competition in Our Markets"]
    assert content["management"].startswith("Our sales increased")
    assert "Hidden XBRL" not in str(content)


def test_summary_explains_the_numbers_and_keeps_unrelated_headlines_out():
    summary = build_executive_summary(
        {"total_articles": 2, "major_events": ["Crypto markets rise on Friday", "Amazon opens a new warehouse"]},
        {"key_metrics": {"revenue": 8e9, "net_income": 1e9, "fiscal_period_end": "2025-12-31"}},
        {"key_metrics": {"company_name": "Amazon.com, Inc. Common Stock", "current_price": 200, "percent_change": -1.5}},
        {"risk_factors": ["We Face Intense Competition"]},
    )
    assert len(summary.split("\n\n")) == 5
    assert "December 31, 2025" in summary
    assert "profit for every $100 in sales" in summary
    assert "down 1.50%" in summary
    assert "pressure from competitors" in summary
    assert "Amazon opens a new warehouse" in summary
    assert "Crypto markets" not in summary
