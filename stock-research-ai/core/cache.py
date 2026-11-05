
import json
from typing import Any

from redis.asyncio import Redis
from loguru import logger

from core.config import settings

_client: Redis | None = None


def _get_client() -> Redis:
    global _client

    if _client is None:
        _client = Redis.from_url(
            settings.redis_url,
            decode_responses=True,
            socket_connect_timeout=3,
            socket_timeout=3,
        )

    return _client


async def cache_get(namespace: str, key: str) -> Any:
    try:
        client = _get_client()
        value = await client.get(f"{namespace}:{key}")

        return json.loads(value) if value else None

    except Exception as exc:
        logger.warning(f"Redis get failed ({namespace}:{key}): {exc}")
        return None


async def cache_set(
    namespace: str,
    key: str,
    value: Any,
    ttl: int,
) -> None:
    try:
        client = _get_client()

        await client.setex(
            f"{namespace}:{key}",
            ttl,
            json.dumps(value),
        )

    except Exception as exc:
        logger.warning(f"Redis set failed ({namespace}:{key}): {exc}")


async def cache_delete(namespace: str, key: str) -> None:
    try:
        client = _get_client()
        await client.delete(f"{namespace}:{key}")

    except Exception as exc:
        logger.warning(f"Redis delete failed ({namespace}:{key}): {exc}")


async def cache_ping() -> bool:
    try:
        client = _get_client()
        return bool(await client.ping())

    except Exception as exc:
        logger.warning(f"Redis ping failed: {exc}")
        return False


async def cache_close() -> None:
    global _client

    if _client is not None:
        await _client.aclose()
        _client = None
