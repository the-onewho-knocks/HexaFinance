from datetime import date, timedelta

from loguru import logger

from core.config import settings
from providers.finance.finnhub_client import FinhubClient
from providers.finance.hexafinance_client import HexaFinanceClient


class NewsTool:
    def __init__(self):
        self._client = FinhubClient()
        self._market_feed = HexaFinanceClient()

    async def get_news(self, symbol: str, days: int = 7) -> dict:
        if settings.finnhub_api_key:
            today = date.today()
            try:
                articles = await self._client.get_company_news(
                    symbol, (today - timedelta(days=days)).isoformat(), today.isoformat(),
                )
                if articles:
                    return {"articles": articles[:20], "total": len(articles), "source": "finnhub"}
            except Exception as exc:
                logger.warning("Finnhub news unavailable for {}: {}", symbol, type(exc).__name__)

        try:
            articles = await self._market_feed.news(symbol, days)
            return {"articles": articles[:20], "total": len(articles), "source": "market_feed"}
        except Exception as exc:
            logger.warning("Market news unavailable for {}: {}", symbol, type(exc).__name__)
            return {"articles": [], "total": 0, "error": "No news source answered."}
