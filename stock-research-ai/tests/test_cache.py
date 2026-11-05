import asyncio
from core.cache import cache_set, cache_get, cache_ping

async def main():
    print("Redis:", await cache_ping())

    await cache_set(
        "test",
        "stock",
        {"symbol": "TSLA", "price": 350},
        ttl=60
    )

    result = await cache_get("test", "stock")
    print("Cached data:", result)

asyncio.run(main())