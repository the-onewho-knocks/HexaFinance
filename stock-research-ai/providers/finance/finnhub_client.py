
import httpx

from core.cache import cache_get, cache_set
from core.config import settings
from core.exceptions import ProviderError

BASE = "https://finnhub.io/api/v1"

# Cache durations in seconds
NEWS_TTL = 21600          # 6 hours
QUOTE_TTL = 300           # 5 minutes
PROFILE_TTL = 180000      # 50 hours


class FinhubClient:
    def __init__(self):
        self._key = settings.finnhub_api_key

    async def get_company_news(
        self,
        symbol: str,
        from_date: str,
        to_date: str,
    ) -> list[dict]:

        cache_key = f"news:{symbol.upper()}:{from_date}:{to_date}"

        cached = await cache_get("finnhub", cache_key)
        if cached is not None:
            return cached

        url = f"{BASE}/company-news"

        params = {
            "symbol": symbol,
            "from": from_date,
            "to": to_date,
            "token": self._key,
        }

        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.get(url, params=params)

        if resp.status_code != 200:
            raise ProviderError(
                "finnhub error",
                f"news failed: {resp.text}",
            )

        data = resp.json()

        await cache_set(
            "finnhub",
            cache_key,
            data,
            ttl=NEWS_TTL,
        )

        return data

    async def get_quote(self, symbol: str) -> dict:

        cache_key = f"quote:{symbol.upper()}"

        cached = await cache_get("finnhub", cache_key)
        if cached is not None:
            return cached

        url = f"{BASE}/quote"

        params = {
            "symbol": symbol,
            "token": self._key,
        }

        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.get(url, params=params)

        if resp.status_code != 200:
            raise ProviderError(
                "finnhub error",
                f"quote failed: {resp.text}",
            )

        data = resp.json()

        await cache_set(
            "finnhub",
            cache_key,
            data,
            ttl=QUOTE_TTL,
        )

        return data

    async def get_company_profile(self, symbol: str) -> dict:

        cache_key = f"profile:{symbol.upper()}"

        cached = await cache_get("finnhub", cache_key)
        if cached is not None:
            return cached

        url = f"{BASE}/stock/profile2"

        params = {
            "symbol": symbol,
            "token": self._key,
        }

        async with httpx.AsyncClient(timeout=10) as client:
            resp = await client.get(url, params=params)

        if resp.status_code != 200:
            raise ProviderError(
                "finnhub error",
                f"profile failed: {resp.text}",
            )

        data = resp.json()

        await cache_set(
            "finnhub",
            cache_key,
            data,
            ttl=PROFILE_TTL,
        )

        return data
