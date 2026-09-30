"""
Ollama proxy endpoints — forwards to the local Ollama server.
Exposes: list models, pull (streaming progress), delete model, show model info.
"""
import json
import httpx
from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from ..core.config import get_settings
from ..core.deps import get_current_user
from ..models.user import User

router = APIRouter(prefix="/ollama", tags=["ollama"])

TIMEOUT = httpx.Timeout(60.0, connect=10.0)


def _ollama_url() -> str:
    return get_settings().ollama_base_url.rstrip("/")


@router.get("/models")
async def list_ollama_models(
    current_user: User = Depends(get_current_user),
):
    """List all locally pulled Ollama models."""
    try:
        async with httpx.AsyncClient(timeout=TIMEOUT) as client:
            r = await client.get(f"{_ollama_url()}/api/tags")
            r.raise_for_status()
        return r.json()
    except httpx.ConnectError:
        raise HTTPException(status_code=503, detail="Ollama not reachable — is it running?")
    except Exception as e:
        raise HTTPException(status_code=502, detail=str(e))


@router.get("/models/{model_name:path}")
async def get_ollama_model_info(
    model_name: str,
    current_user: User = Depends(get_current_user),
):
    """Get info for a specific Ollama model."""
    try:
        async with httpx.AsyncClient(timeout=TIMEOUT) as client:
            r = await client.post(
                f"{_ollama_url()}/api/show",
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
    current_user: User = Depends(get_current_user),
):
    """
    Pull an Ollama model. Returns SSE stream of progress events:
    data: {"status": "downloading", "completed": 1234, "total": 5678}
    data: {"status": "done"}
    """
    async def progress_stream():
        try:
            async with httpx.AsyncClient(timeout=httpx.Timeout(600.0, connect=10.0)) as client:
                async with client.stream(
                    "POST",
                    f"{_ollama_url()}/api/pull",
                    json={"name": req.name, "stream": True},
                ) as response:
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
    current_user: User = Depends(get_current_user),
):
    """Delete a locally pulled Ollama model."""
    try:
        async with httpx.AsyncClient(timeout=TIMEOUT) as client:
            r = await client.request(
                "DELETE",
                f"{_ollama_url()}/api/delete",
                json={"name": model_name},
            )
            if r.status_code not in (200, 204):
                raise HTTPException(status_code=r.status_code, detail=r.text)
    except httpx.ConnectError:
        raise HTTPException(status_code=503, detail="Ollama not reachable")
