from __future__ import annotations

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

from .musicgen_service import clip_wav_path, generate_clip, health_payload, list_clips

app = FastAPI(title="TRAX Studio MusicGen", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5173",
        "http://localhost:5173",
        "http://127.0.0.1:4173",
        "http://localhost:4173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class GenerateRequest(BaseModel):
    prompt: str = Field(min_length=3, max_length=500)
    duration_sec: float = Field(default=8, ge=4, le=15)
    bpm: int | None = Field(default=None, ge=60, le=180)
    style: str | None = Field(default=None, max_length=80)


@app.get("/api/health")
def health() -> dict:
    return health_payload()


@app.post("/api/generate")
def generate(body: GenerateRequest) -> dict:
    try:
        return generate_clip(body.prompt, body.duration_sec, body.bpm, body.style)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:  # pragma: no cover
        raise HTTPException(status_code=500, detail=f"Generation failed: {exc}") from exc


@app.get("/api/clips")
def clips() -> dict:
    return {"clips": list_clips()}


@app.get("/api/clips/{clip_id}.wav")
def clip_audio(clip_id: str) -> FileResponse:
    path = clip_wav_path(clip_id)
    if path is None:
        raise HTTPException(status_code=404, detail="Clip not found")
    return FileResponse(path, media_type="audio/wav", filename=path.name)
