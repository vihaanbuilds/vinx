from __future__ import annotations

import json
import math
import os
import threading
import uuid
import wave
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
GENERATED_DIR = Path(os.environ.get("TRAX_GENERATED_DIR", ROOT / "generated"))
DEFAULT_MODEL = os.environ.get("MUSICGEN_MODEL", "facebook/musicgen-small")
MOCK = os.environ.get("MUSICGEN_MOCK", "").strip() in {"1", "true", "yes"}

_lock = threading.Lock()
_model = None
_processor = None
_device = "cpu"
_load_error: str | None = None


def generated_dir() -> Path:
    GENERATED_DIR.mkdir(parents=True, exist_ok=True)
    return GENERATED_DIR


def torch_available() -> bool:
    try:
        import torch  # noqa: F401

        return True
    except Exception:
        return False


def detect_device() -> str:
    if MOCK:
        return "cpu"
    try:
        import torch

        if getattr(torch.backends, "mps", None) and torch.backends.mps.is_available():
            return "mps"
        if torch.cuda.is_available():
            return "cuda"
        return "cpu"
    except Exception:
        return "cpu"


def model_loaded() -> bool:
    return MOCK or _model is not None


def health_payload() -> dict[str, Any]:
    device = detect_device() if not MOCK else "cpu"
    detail = None
    if MOCK:
        detail = "MUSICGEN_MOCK is enabled; the server writes a local test tone instead of running MusicGen."
    elif not torch_available():
        detail = "PyTorch is not installed. Install backend/requirements.txt to enable MusicGen."
    elif _load_error:
        detail = _load_error
    return {
        "status": "ok",
        "model": "mock-tone" if MOCK else DEFAULT_MODEL,
        "model_loaded": model_loaded(),
        "device": device if MOCK else (_device if _model is not None else device),
        "mock": MOCK,
        "torch_available": torch_available() or MOCK,
        "detail": detail,
    }


def _load_model() -> None:
    global _model, _processor, _device, _load_error
    if MOCK or _model is not None:
        return
    try:
        import torch
        from transformers import AutoProcessor, MusicgenForConditionalGeneration

        _device = detect_device()
        _processor = AutoProcessor.from_pretrained(DEFAULT_MODEL)
        _model = MusicgenForConditionalGeneration.from_pretrained(DEFAULT_MODEL)
        _model.to(_device)
        _model.eval()
        if _device == "cpu":
            torch.set_num_threads(max(1, os.cpu_count() or 1))
        _load_error = None
    except ImportError as exc:
        _model = None
        _processor = None
        _load_error = "MusicGen dependencies are missing. Install backend/requirements.txt."
        raise RuntimeError(_load_error) from exc
    except Exception as exc:  # pragma: no cover - depends on local ML stack
        _model = None
        _processor = None
        _load_error = f"Could not load MusicGen: {exc}"
        raise RuntimeError(_load_error) from exc


def _compose_prompt(prompt: str, bpm: int | None, style: str | None) -> str:
    parts = [prompt.strip()]
    if style:
        parts.append(style.strip())
    if bpm:
        parts.append(f"{bpm} bpm")
    return ", ".join(part for part in parts if part)


def _write_wav(path: Path, audio: np.ndarray, sample_rate: int) -> None:
    clipped = np.clip(audio, -1.0, 1.0)
    pcm = (clipped * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as handle:
        handle.setnchannels(1)
        handle.setsampwidth(2)
        handle.setframerate(sample_rate)
        handle.writeframes(pcm.tobytes())


def _mock_audio(duration_sec: float, bpm: int | None) -> tuple[np.ndarray, int]:
    sample_rate = 32000
    total = int(sample_rate * duration_sec)
    t = np.arange(total, dtype=np.float32) / sample_rate
    tempo = float(bpm or 100)
    pulse = 0.5 * (1.0 + np.sin(2 * math.pi * (tempo / 60.0) * t))
    tone = 0.22 * np.sin(2 * math.pi * 220.0 * t) * pulse
    fifth = 0.12 * np.sin(2 * math.pi * 330.0 * t)
    noise = 0.015 * np.random.default_rng(7).standard_normal(total).astype(np.float32)
    envelope = np.minimum(1.0, t * 8) * np.minimum(1.0, (duration_sec - t) * 8)
    audio = (tone + fifth + noise) * envelope
    return audio.astype(np.float32), sample_rate


def _musicgen_audio(prompt: str, duration_sec: float) -> tuple[np.ndarray, int]:
    import torch

    _load_model()
    assert _model is not None and _processor is not None
    inputs = _processor(text=[prompt], padding=True, return_tensors="pt")
    inputs = {key: value.to(_device) for key, value in inputs.items()}
    max_new_tokens = max(64, int(duration_sec * 50))
    with torch.no_grad():
        tokens = _model.generate(
            **inputs,
            do_sample=True,
            guidance_scale=3.0,
            max_new_tokens=max_new_tokens,
        )
    audio = tokens[0, 0].detach().cpu().numpy().astype(np.float32)
    sample_rate = int(_model.config.audio_encoder.sampling_rate)
    target = int(sample_rate * duration_sec)
    if audio.shape[0] > target:
        audio = audio[:target]
    return audio, sample_rate


def generate_clip(prompt: str, duration_sec: float, bpm: int | None = None, style: str | None = None) -> dict[str, Any]:
    duration = float(duration_sec)
    if duration < 4 or duration > 15:
        raise ValueError("duration_sec must be between 4 and 15")
    text = _compose_prompt(prompt, bpm, style)
    if not text:
        raise ValueError("prompt is required")

    with _lock:
        if MOCK:
            audio, sample_rate = _mock_audio(duration, bpm)
            device = "cpu"
            model_name = "mock-tone"
        else:
            if not torch_available():
                raise RuntimeError(
                    "PyTorch is not installed. From backend/, run: pip install -r requirements.txt"
                )
            audio, sample_rate = _musicgen_audio(text, duration)
            device = _device
            model_name = DEFAULT_MODEL

    clip_id = uuid.uuid4().hex[:12]
    folder = generated_dir()
    wav_path = folder / f"{clip_id}.wav"
    meta_path = folder / f"{clip_id}.json"
    _write_wav(wav_path, audio, sample_rate)
    payload = {
        "id": clip_id,
        "prompt": prompt.strip(),
        "duration_sec": duration,
        "sample_rate": sample_rate,
        "device": device,
        "model": model_name,
        "bpm": bpm,
        "style": style,
        "audio_url": f"/api/clips/{clip_id}.wav",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "composed_prompt": text,
    }
    meta_path.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    return payload


def list_clips() -> list[dict[str, Any]]:
    folder = generated_dir()
    clips: list[dict[str, Any]] = []
    for meta_path in sorted(folder.glob("*.json"), reverse=True):
        try:
            clips.append(json.loads(meta_path.read_text(encoding="utf-8")))
        except json.JSONDecodeError:
            continue
    clips.sort(key=lambda item: item.get("created_at", ""), reverse=True)
    return clips


def clip_wav_path(clip_id: str) -> Path | None:
    safe = "".join(ch for ch in clip_id if ch.isalnum())
    path = generated_dir() / f"{safe}.wav"
    return path if path.exists() else None
