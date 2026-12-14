from agents.report_summary import build_executive_summary
from agents.sec_agent import SECAgent
from tools.sec_tool import SECTool, annual_report_exhibit_name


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


def test_linked_annual_report_uses_same_accession_and_recovers_findings():
    primary = """
    <div>Item 1A. Risk Factors</div>
    <div>The information required by this Item is set forth in the Annual Report under “MD&amp;A – Risk Factors,” which portion is incorporated herein by reference.</div>
    <div>Item 1B. Unresolved Staff Comments</div>
    <table><tr><td>13.1</td><td>Annual Report to Shareholders</td>
    <td><a href="https://example.com/annual.htm">External copy</a>
    <a href="../annual.htm">Wrong accession</a><a href="annual.htm">Filed herewith</a></td></tr></table>
    """
    exhibit = """
    <div>Management’s Discussion and Analysis of Financial Condition and Results of Operations</div>
    <div>Fee revenue increased 6%, primarily reflecting net new business and higher client activity in the U.S. market. Higher market values also contributed to these results.</div>
    <div>Risk Factors</div>
    <div>The bank describes material risks that may affect its operations, financial condition, or results. These risks can arise together and may be more severe when they do.</div>
    <div>•Unauthorized access to company or customer data could disrupt operations.</div>
    <div>Forward-looking Statements</div>
    """
    tool = SECTool()
    parsed_primary = tool.extract_filing_content(primary)
    assert parsed_primary["references_annual_report"]
    assert not parsed_primary["risk_disclosures_read"]
    assert annual_report_exhibit_name(primary) == "annual.htm"
    parsed_exhibit = tool.extract_filing_content(exhibit, is_exhibit=True)
    assert parsed_exhibit["risk_disclosures_read"]
    assert parsed_exhibit["management_discussion_read"]
    insights = SECAgent()._deterministic_insights(parsed_exhibit["risk_factors"], parsed_exhibit["management"], [], [], {})
    assert insights["risk_factors"] == ["Unauthorized access to company or customer data could disrupt operations"]
    assert "U.S. market." in insights["opportunities"][0]
    assert insights["red_flags"] == []
