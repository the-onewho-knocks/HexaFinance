from loguru import logger

from core.config import settings
from providers.finance.finnhub_client import FinhubClient
from providers.finance.hexafinance_client import HexaFinanceClient
from providers.finance.polygon_client import PolygonClient


class MarketTool:
    def __init__(self) -> None:
        self._polygon_client = PolygonClient()
        self._finnhub_client = FinhubClient()
        self._market_feed = HexaFinanceClient()

    async def get_market_data(self, symbol: str) -> dict:
        result = {}

        if settings.finnhub_api_key:
            try:
                quote = await self._finnhub_client.get_quote(symbol)
                if quote and quote.get("c", 0) > 0:
                    result.update(quote=quote, quote_source="finnhub")
            except Exception as exc:
                logger.warning("Finnhub quote unavailable for {}: {}", symbol, type(exc).__name__)
            try:
                result["profile"] = await self._finnhub_client.get_company_profile(symbol)
            except Exception as exc:
                logger.warning("Finnhub profile unavailable for {}: {}", symbol, type(exc).__name__)

        if not result.get("quote"):
            try:
                quote = await self._market_feed.quote(symbol)
                result.update(quote=quote, quote_source="market_feed")
                if not result.get("profile"):
                    result["profile"] = {"name": quote["company_name"]}
            except Exception as exc:
                logger.warning("Market feed quote unavailable for {}: {}", symbol, type(exc).__name__)

        if not result.get("quote") and settings.polygon_api_key:
            try:
                previous_close = await self._polygon_client.get_previous_close(symbol)
                if previous_close and previous_close.get("results"):
                    result.update(quote=previous_close, quote_source="polygon_previous_close")
            except Exception as exc:
                logger.warning("Polygon quote unavailable for {}: {}", symbol, type(exc).__name__)

        if not result.get("quote"):
            result["quote_error"] = "No quote source returned a price."
        return result
