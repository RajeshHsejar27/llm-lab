"""
Ollama proxy endpoints — forwards to the local Ollama server.
Exposes: list models, pull (streaming progress), delete model, show model info.
"""
import json
import httpx
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from ..services.ollama_connection import local_client, connection
from sqlalchemy.ext.asyncio import AsyncSession
from ..core.database import get_db
from ..core.deps import get_current_user
from ..models.user import User

router = APIRouter(prefix="/ollama", tags=["ollama"])

TIMEOUT = httpx.Timeout(60.0, connect=10.0)


@router.get("/models")
async def list_ollama_models(
    client: httpx.AsyncClient = Depends(local_client),
):
    """List all locally pulled Ollama models."""
    try:
        r = await client.get("api/tags")
        r.raise_for_status()
        data = r.json()
        running = await client.get("api/ps")
        running.raise_for_status()
        from ..services.training_models import training_source
        for model in data.get("models", []):
            model["training_source"] = training_source(model)
        return {**data, "running": running.json().get("models", []), "endpoint": str(client.base_url)}
    except httpx.ConnectError:
        raise HTTPException(status_code=503, detail="Ollama not reachable — is it running?")
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))


@router.get("/models/{model_name:path}")
async def get_ollama_model_info(
    model_name: str,
    client: httpx.AsyncClient = Depends(local_client),
):
    """Get info for a specific Ollama model."""
    try:
        r = await client.post(
            "api/show",
            json={"name": model_name},
        )
        r.raise_for_status()
        return r.json()
    except httpx.ConnectError:
        raise HTTPException(status_code=503, detail="Ollama not reachable")
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))


class PullRequest(BaseModel):
    name: str


@router.post("/pull")
async def pull_ollama_model(
    req: PullRequest,
    client: httpx.AsyncClient = Depends(local_client),
):
    """
    Pull an Ollama model. Returns SSE stream of progress events:
    data: {"status": "downloading", "completed": 1234, "total": 5678}
    data: {"status": "done"}
    """
    async def progress_stream():
        try:
            async with httpx.AsyncClient(base_url=client.base_url, headers=client.headers, timeout=httpx.Timeout(600.0, connect=10.0)) as stream_client:
                async with stream_client.stream(
                    "POST",
                    "api/pull",
                    json={"name": req.name, "stream": True},
                ) as response:
                    response.raise_for_status()
                    async for line in response.aiter_lines():
                        if line:
                            yield f"data: {line}\n\n"
        except httpx.ConnectError:
            yield f"data: {json.dumps({'error': 'Ollama not reachable'})}\n\n"
        except Exception as e:
            yield f"data: {json.dumps({'error': str(e)})}\n\n"

    return StreamingResponse(progress_stream(), media_type="text/event-stream")


@router.delete("/models/{model_name:path}", status_code=204)
async def delete_ollama_model(
    model_name: str,
    client: httpx.AsyncClient = Depends(local_client),
):
    """Delete a locally pulled Ollama model."""
    try:
        r = await client.request(
            "DELETE",
            "api/delete",
            json={"name": model_name},
        )
        if r.status_code not in (200, 204):
            raise HTTPException(status_code=r.status_code, detail=r.text)
    except httpx.ConnectError:
        raise HTTPException(status_code=503, detail="Ollama not reachable")


@router.get("/cloud-models")
async def cloud_models(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    base, headers = await connection(user, db, "ollama-cloud")
    async with httpx.AsyncClient(base_url=base, headers=headers, timeout=10) as client:
        response = await client.get("api/tags")
        if response.status_code != 200:
            raise HTTPException(502, "Could not load Ollama Cloud models")
        return response.json()


@router.get("/embedding-models")
async def embedding_models(client: httpx.AsyncClient = Depends(local_client)):
    try:
        tags = await client.get("api/tags")
        tags.raise_for_status()
        supported = []
        for item in tags.json()["models"]:
            if item.get("remote_model"): continue
            detail = await client.post("api/show", json={"model": item["name"]})
            if detail.is_success and "embedding" in detail.json().get("capabilities", []):
                supported.append(item["name"])
        return supported
    except httpx.HTTPError as error:
        raise HTTPException(503, "Ollama inventory unavailable") from error


@router.get("/library")
async def library(user: User = Depends(get_current_user)):
    import re
    async with httpx.AsyncClient(timeout=12, follow_redirects=True) as client:
        try:
            page = await client.get("https://ollama.com/library")
            page.raise_for_status()
        except httpx.HTTPError as error:
            raise HTTPException(502, "Ollama library unavailable; enter a model tag manually") from error
    return list(dict.fromkeys(re.findall(r'href="/library/([a-zA-Z0-9._-]+)"', page.text)))
