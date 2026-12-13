import math
import re
from datetime import date


def number(value):
    return value if type(value) in (int, float) and math.isfinite(value) else None


def money(value: int | float) -> str:
    for scale, unit in ((1e12, "trillion"), (1e9, "billion"), (1e6, "million")):
        if abs(value) >= scale:
            return f"${value / scale:,.2f} {unit}"
    return f"${value:,.0f}"


def period_label(value: str) -> str:
    try:
        period = date.fromisoformat(value)
        return f"{period:%B} {period.day}, {period.year}"
    except (TypeError, ValueError):
        return ""


def summarize_risks(risks: list[str]) -> str:
    subjects = (
        (r"competition|competitors", "pressure from competitors"),
        (r"expansion into|new markets|new products", "the challenges of expanding into new products or markets"),
        (r"economic conditions|macroeconomic", "changes in the economy"),
        (r"design and manufacturing defects|product defects", "problems with product design or manufacturing"),
        (r"evolving needs|changing.*needs", "keeping up with changes in its markets"),
        (r"supply chain|lead times|third-party suppliers", "disruptions involving suppliers or production"),
        (r"cyber|data loss|security incidents", "cyberattacks or data loss"),
        (r"international operations|international sales", "risks from operating in other countries"),
    )
    topics = []
    for risk in risks[:2]:
        topic = next((label for pattern, label in subjects if re.search(pattern, risk, re.IGNORECASE)), None)
        topics.append(topic or f"“{risk.rstrip('.')}”")
    return " and ".join(dict.fromkeys(topics))


def build_executive_summary(news: dict, financial: dict, market: dict, sec: dict) -> str:
    figures = financial.get("key_metrics") or {}
    quote = market.get("key_metrics") or {}
    name = re.sub(
        r"\s+(?:(?:class|series) [a-z0-9]+ )?(?:common stock|ordinary shares?)\b.*$",
        "",
        quote.get("company_name") or "",
        flags=re.IGNORECASE,
    ).strip()

    paragraphs = []
    revenue = number(figures.get("revenue"))
    profit = number(figures.get("net_income"))
    assets = number(figures.get("total_assets"))
    liabilities = number(figures.get("total_liabilities"))
    period = period_label(figures.get("fiscal_period_end"))
    results = []
    if revenue is not None:
        results.append(f"{money(revenue)} in sales")
    if profit is not None:
        results.append(f"{money(abs(profit))} in {'profit' if profit >= 0 else 'losses'} after expenses")
    if results or assets is not None or liabilities is not None:
        timing = f" for the financial period ended {period}" if period else ""
        sentences = [
            f"{name or 'The company'} reported {' and '.join(results)}{timing}."
        ] if results else [f"Balance-sheet figures are available{timing}."]
        if revenue and revenue > 0 and profit is not None:
            if profit >= 0:
                sentences.append(f"That means it kept about ${profit / revenue * 100:,.0f} in profit for every $100 in sales.")
            else:
                sentences.append(f"That means it lost about ${abs(profit) / revenue * 100:,.0f} for every $100 in sales.")
        if assets is not None and liabilities is not None:
            sentences.append(f"It reported {money(assets)} in assets and {money(liabilities)} in liabilities, which include amounts it owes.")
        elif assets is not None:
            sentences.append(f"It reported {money(assets)} in assets.")
        elif liabilities is not None:
            sentences.append(f"It reported {money(liabilities)} in liabilities, which include amounts it owes.")
        paragraphs.append(" ".join(sentences))
    else:
        paragraphs.append("The available sources did not return enough financial figures to assess the company’s sales or profitability.")

    price = number(quote.get("current_price"))
    change = number(quote.get("percent_change"))
    market_sentences = []
    if price is not None and price > 0:
        provider = quote.get("quote_provider")
        source = f" from {provider}" if provider else ""
        if quote.get("quote_source") == "polygon_previous_close":
            market_sentences.append(f"The most recent closing price provided{source} was ${price:,.2f} per share.")
        else:
            market_sentences.append(f"The latest available quote{source} was ${price:,.2f} per share.")
            if change is not None and change != 0:
                direction = "up" if change > 0 else "down"
                market_sentences.append(f"The provider reported that the shares were {direction} {abs(change):.2f}% for that trading session.")
            elif change == 0:
                market_sentences.append("The provider reported that the shares were unchanged for that trading session.")
    else:
        market_sentences.append("A recent stock price was unavailable for this report.")
    paragraphs.append(" ".join(market_sentences))

    risks = sec.get("risk_factors") or []
    if risks:
        examples = summarize_risks(risks)
        paragraphs.append(f"In its latest annual filing, the company flags {examples} as risks to watch.")
    elif sec.get("annual_filing_read"):
        paragraphs.append("The annual filing was available, but this report could not extract a clear summary of its risks.")

    company_keyword = re.split(r",?\s+(?:Inc\.?|Corp\.?|Corporation|Company|Ltd\.?|PLC)\b", name, maxsplit=1, flags=re.IGNORECASE)[0]
    mentions = [company_keyword, *([company_keyword.split('.')[0]] if '.' in company_keyword else [])]
    match_terms = [term for term in mentions if len(term) >= 3]
    headline = next((
        title for title in news.get("major_events", []) if isinstance(title, str) and 0 < len(title) <= 180
        and any(re.search(rf"\b{re.escape(term)}\b", title, re.IGNORECASE) for term in match_terms)
    ), None)
    if headline:
        paragraphs.append(f"One recent story that mentions the company is “{headline.rstrip('.')}”. See the news links below for the full coverage.")
    elif news.get("total_articles"):
        paragraphs.append("Recent news links are available below. The headline feed can include broader market stories.")
    else:
        paragraphs.append("No recent news was returned for this report.")

    missing_ratios = [
        label for key, label in (("pe_ratio", "how much investors pay for each dollar of profit"), ("debt_to_equity", "how much debt the company carries compared with the owners’ stake in the business"))
        if number(figures.get(key)) is None
    ]
    if missing_ratios and results:
        paragraphs.append(f"The available data does not show {' or '.join(missing_ratios)}.")

    return "\n\n".join(paragraphs)
