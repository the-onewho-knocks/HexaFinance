
from tools.market_tool import MarketTool


class MarketAgent:
    def __init__(self):
        self._tool = MarketTool()

    async def run(self, symbol: str) -> dict:
        raw = await self._tool.get_market_data(symbol)

        quote = raw.get("quote") or {}
        profile = raw.get("profile") or {}

        quote_source = raw.get("quote_source", "unknown")

        if not quote and not profile:
            return {
                "market_summary": f"Market data unavailable for {symbol}.",
                "key_metrics": {},
                "error": (
                    raw.get("quote_error")
                    or raw.get("profile_error")
                ),
            }

        current_price = 0
        percent_change = 0
        high = 0
        low = 0
        previous_close = 0

        # Finnhub quote format
        if quote_source == "finnhub":
            current_price = quote.get("c", 0)
            percent_change = quote.get("dp", 0)
            high = quote.get("h", 0)
            low = quote.get("l", 0)
            previous_close = quote.get("pc", 0)

        elif quote_source == "market_feed":
            current_price = quote["price"]
            percent_change = quote["change"]
            high = low = previous_close = None

        # Polygon previous-close format
        elif quote_source == "polygon_previous_close":
            results = quote.get("results", [])

            if results:
                previous = results[0]

                current_price = previous.get("c", 0)
                high = previous.get("h", 0)
                low = previous.get("l", 0)

                previous_close = current_price

        company_name = profile.get("name", symbol)

        key_metrics = {
            "company_name": company_name,
            "current_price": current_price,
            "percent_change": percent_change,
            "day_high": high,
            "day_low": low,
            "previous_close": previous_close,
            "market_cap": profile.get("marketCapitalization"),
            "exchange": profile.get("exchange"),
            "quote_source": quote_source,
            "quote_provider": quote.get("provider"),
            "is_live_quote": quote_source == "finnhub",
        }

        if quote_source == "polygon_previous_close":
            summary = (
                f"{company_name} ({symbol}): "
                f"Previous closing price ${current_price}. "
                "Live quote unavailable."
            )
        elif quote_source == "finnhub":
            summary = (
                f"{company_name} ({symbol}): ${current_price} "
                f"({percent_change:+.2f}% today)"
            )
        elif quote_source == "market_feed":
            change = f" ({percent_change:+.2f}% reported daily change)" if percent_change is not None else ""
            summary = f"{company_name} ({symbol}): ${current_price:,.2f}{change}. Source: {quote['provider']}."
        else:
            summary = (
                f"{company_name} ({symbol}): "
                "Price unavailable."
            )

        return {
            "market_summary": summary,
            "key_metrics": key_metrics,
            "source": quote_source,
            "error": raw.get("quote_error"),
        }
