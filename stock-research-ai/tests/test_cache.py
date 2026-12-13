import pytest

from core import cache


@pytest.mark.asyncio
async def test_cache_round_trip(monkeypatch):
    class RedisStub:
        values = {}

        async def setex(self, key, ttl, value):
            assert ttl == 60
            self.values[key] = value

        async def get(self, key):
            return self.values.get(key)

    monkeypatch.setattr(cache, "_client", RedisStub())
    await cache.cache_set("test", "stock", {"symbol": "TSLA", "price": 350}, ttl=60)
    assert await cache.cache_get("test", "stock") == {"symbol": "TSLA", "price": 350}
    assert await cache.cache_get("unrelated", "stock") is None
