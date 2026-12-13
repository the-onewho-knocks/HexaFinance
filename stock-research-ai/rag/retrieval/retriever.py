from rag.retrieval.search import search_similar


async def retrieve_evidence(
    query: str,
    *,
    symbol: str | None = None,
    limit: int = 5,
) -> tuple[str, list[dict]]:
    sources = await search_similar(query=query, symbol=symbol, limit=limit)
    context = [
        f"[Relevance: {row['score']:.2f}] {row['text']}"
        for row in sources
        if row.get("score", 0) >= 0.5 and row.get("text")
    ]
    return "\n\n".join(context[:3]) or "No relevant context found.", sources
