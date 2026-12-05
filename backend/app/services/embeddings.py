import math
import httpx
from fastapi import HTTPException
from .ollama_connection import connection


async def vectors(user, db, model, texts):
    base, headers = await connection(user, db)
    result = []
    try:
        async with httpx.AsyncClient(base_url=base, headers=headers, timeout=90) as client:
            for start in range(0, len(texts), 32):
                batch = texts[start:start+32]
                response = await client.post("api/embed", json={"model":model, "input":batch})
                response.raise_for_status()
                embeddings = response.json()["embeddings"]
                if len(embeddings) != len(batch): raise ValueError()
                for values in embeddings:
                    norm = math.sqrt(sum(x*x for x in values))
                    if not norm or not math.isfinite(norm): raise ValueError()
                    result.append([x/norm for x in values])
    except (httpx.HTTPError, KeyError, TypeError, ValueError) as error:
        raise HTTPException(422, "Embedding model unavailable. Check that it is installed and supports embeddings.") from error
    return result
