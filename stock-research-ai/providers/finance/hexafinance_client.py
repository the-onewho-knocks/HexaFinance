from datetime import datetime, timedelta, timezone
from math import isfinite
from urllib.parse import quote

import httpx

from core.config import settings


def quote_number(value: str | None) -> float | None:
    if not isinstance(value, str):
        return None
    try:
        number = float(value.translate(str.maketrans("−", "-", "$,%")).strip())
    except ValueError:
        return None
    return number if isfinite(number) else None


class HexaFinanceClient:
    async def _get(self, path: str) -> dict:
        async with httpx.AsyncClient(timeout=17, trust_env=False) as client:
            response = await client.get(f"{settings.hexafinance_market_api_url.rstrip('/')}{path}")
            response.raise_for_status()
            return response.json()

    async def quote(self, symbol: str) -> dict:
        response = await self._get(f"/market/price/{quote(symbol, safe='')}")
        body = response.get("body") or {}
        values = body.get("primaryData") or {}
        price = quote_number(values.get("lastSalePrice"))
        if price is None or price <= 0:
            raise ValueError("market feed returned no valid price")
        return {
            "price": price,
            "change": quote_number(values.get("percentageChange")),
            "company_name": body.get("companyName") or symbol,
            "provider": (response.get("meta") or {}).get("copyright")
                or (response.get("meta") or {}).get("copywrite") or "HexaFinance market feed",
        }

    async def news(self, symbol: str, days: int) -> list[dict]:
        response = await self._get(f"/market/news/{quote(symbol, safe='')}")
        since = datetime.now(timezone.utc) - timedelta(days=days)
        articles = []
        for row in response.get("data") or []:
            date = row.get("pubDate", "")
            try:
                published = datetime.fromisoformat(date.replace("Z", "+00:00"))
                if published.tzinfo and published < since:
                    continue
            except (AttributeError, ValueError):
                date = ""
            link = row.get("link") or ""
            headline = row.get("title") or ""
            if not headline or not link.startswith(("https://", "http://")):
                continue
            articles.append({
                "headline": headline,
                "url": link,
                "datetime": date,
                "publisher": row.get("publisher") or "Market news",
            })
        return articles
