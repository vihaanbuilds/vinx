from __future__ import annotations

import os
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

os.environ["MUSICGEN_MOCK"] = "1"
os.environ["TRAX_GENERATED_DIR"] = str(ROOT / "generated" / "test-run")

from app.main import app  # noqa: E402


@pytest.fixture()
def client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    generated = tmp_path / "generated"
    generated.mkdir()
    monkeypatch.setenv("MUSICGEN_MOCK", "1")
    monkeypatch.setenv("TRAX_GENERATED_DIR", str(generated))
    import app.musicgen_service as service

    service.GENERATED_DIR = generated
    service.MOCK = True
    return TestClient(app)


def test_health_reports_mock_device(client: TestClient) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["mock"] is True
    assert payload["device"] in {"cpu", "mps", "cuda"}
    assert payload["model_loaded"] is True


def test_generate_returns_wav_and_metadata(client: TestClient) -> None:
    response = client.post(
        "/api/generate",
        json={
            "prompt": "dreamy lo-fi rhodes piano loop",
            "duration_sec": 4,
            "bpm": 85,
            "style": "lo-fi",
        },
    )
    assert response.status_code == 200
    payload = response.json()
    assert payload["prompt"].startswith("dreamy lo-fi")
    assert payload["duration_sec"] == 4
    assert payload["audio_url"].endswith(".wav")
    wav = client.get(payload["audio_url"])
    assert wav.status_code == 200
    assert wav.headers["content-type"].startswith("audio/wav")
    assert wav.content[:4] == b"RIFF"


def test_generate_rejects_short_duration(client: TestClient) -> None:
    response = client.post("/api/generate", json={"prompt": "too short", "duration_sec": 2})
    assert response.status_code == 422


def test_generate_without_torch_returns_503(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    generated = tmp_path / "generated-no-torch"
    generated.mkdir()
    monkeypatch.setenv("MUSICGEN_MOCK", "0")
    import app.musicgen_service as service

    service.GENERATED_DIR = generated
    service.MOCK = False
    monkeypatch.setattr(service, "torch_available", lambda: False)
    local = TestClient(app)
    response = local.post("/api/generate", json={"prompt": "night drive synthwave", "duration_sec": 4})
    assert response.status_code == 503
    assert "PyTorch" in response.json()["detail"]
    service.MOCK = True


def test_list_clips_includes_generated_item(client: TestClient) -> None:
    created = client.post("/api/generate", json={"prompt": "night drive synthwave", "duration_sec": 4}).json()
    listed = client.get("/api/clips")
    assert listed.status_code == 200
    ids = [item["id"] for item in listed.json()["clips"]]
    assert created["id"] in ids
