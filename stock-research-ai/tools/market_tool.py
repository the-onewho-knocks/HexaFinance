
from loguru import logger

from providers.finance.finnhub_client import FinhubClient
from providers.finance.polygon_client import PolygonClient


class MarketTool:
    def __init__(self) -> None:
        self._polygon_client = PolygonClient()
        self._finnhub_client = FinhubClient()

    async def get_market_data(self, symbol: str) -> dict:
        result: dict = {
            "source": "finnhub+polygon",
            "quote": None,
            "profile": None,
            "ticker_details": None,
        }

        # 1. Primary quote: Finnhub
        try:
            quote = await self._finnhub_client.get_quote(symbol)
            result["quote"] = quote
            result["quote_source"] = "finnhub"

        except Exception as exc:
            logger.warning(f"Finnhub quote failed for {symbol}: {exc}")
            result["quote_error"] = str(exc)

            # 2. Fallback: Polygon previous closing price
            try:
                previous_close = (
                    await self._polygon_client.get_previous_close(symbol)
                )

                result["quote"] = previous_close
                result["quote_source"] = "polygon_previous_close"

            except Exception as fallback_exc:
                logger.error(
                    f"Polygon fallback failed for {symbol}: {fallback_exc}"
                )
                result["quote_fallback_error"] = str(fallback_exc)

        # 3. Company profile: Finnhub
        try:
            profile = await self._finnhub_client.get_company_profile(symbol)
            result["profile"] = profile

        except Exception as exc:
            logger.warning(f"Finnhub profile failed for {symbol}: {exc}")
            result["profile_error"] = str(exc)

        # 4. Ticker details: Polygon
        try:
            details = await self._polygon_client.get_ticker_details(symbol)
            result["ticker_details"] = details

        except Exception as exc:
            logger.warning(
                f"Polygon ticker details failed for {symbol}: {exc}"
            )
            result["ticker_details_error"] = str(exc)

        return result
