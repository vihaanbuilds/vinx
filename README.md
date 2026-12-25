# TRAX Studio

Local-first music studio inspired by Tesla TRAX. It runs on your Mac, keeps projects in the browser, and can generate loops with a local MusicGen server. The sequencer, synths, drums, mixer, WAV export, and Auto-Generate panel all work offline with no sample library and no cloud account.

This app is an independent project. It is not affiliated with Tesla.

## What you get

- Dark touchscreen-style DAW: transport, BPM, swing, key/scale, 16/32-step loops, master volume
- Drum tracks with a built-in Web Audio drum synth (kick, snare, closed/open hat, clap, rim, low/high tom, crash, ride, shaker, cowbell)
- 19 synthesized melodic sounds: synths, keys, basses, guitar, strings, brass, flute, mallets, and choir
- **Add instrument** for extra melodic tracks, each with its own notes and mixer strip
- Scale-locked piano roll, on-screen keyboard, drum pads, and computer-keyboard mapping
- AI Audio stem tracks with waveform view, looping, and mixer sends
- Per-track volume, pan, mute, solo, clear, filter, reverb send, and delay send
- Browser WAV export via `OfflineAudioContext`
- Autosave to `localStorage`, plus project JSON import/export
- Instant procedural generator for Trap, Lo-Fi, Synthwave, House, Cyber/EDM, and Ambient
- Optional local FastAPI + Hugging Face MusicGen backend with Apple Silicon MPS

## Requirements

- macOS on Apple Silicon (M1/M2/M3/M4/M5)
- Node.js 20+ and npm
- For AI audio only: Python 3.11+ and enough disk space for PyTorch + MusicGen weights

The studio itself does not need Python.

## Quick start on macOS

```bash
cd /path/to/this/repo
chmod +x start.sh
./start.sh
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173).

To start the studio **and** the local MusicGen server:

```bash
./start.sh --with-ai
```

The first `--with-ai` run creates `backend/.venv`, installs Python packages, and later downloads `facebook/musicgen-small` on the first generate request.

## Manual frontend setup

```bash
cd frontend
npm install
npm run dev
```

Production build check:

```bash
cd frontend
npm run build
npm run preview
```

## Manual AI backend setup (Apple Silicon)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
export PYTORCH_ENABLE_MPS_FALLBACK=1
export MUSICGEN_MODEL=facebook/musicgen-small
python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Use a larger model if you have the RAM:

```bash
export MUSICGEN_MODEL=facebook/musicgen-medium
```

The server picks **MPS** automatically when PyTorch reports Apple Silicon acceleration, then falls back to CPU.

### Backend endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Model name, loaded state, device (`mps` / `cpu`) |
| `POST` | `/api/generate` | `{ prompt, duration_sec, bpm?, style? }` → clip metadata + WAV URL |
| `GET` | `/api/clips` | Saved generations |
| `GET` | `/api/clips/{id}.wav` | WAV audio for a saved clip |

`duration_sec` must be between 4 and 15. Clips are written to `backend/generated/`.

If the backend is not running, the studio stays fully usable. The AI Audio drawer shows the start commands above.

## How to play

1. Press **Play** or Space. A synthwave session is generated on first launch.
2. Click drum steps or piano-roll cells to edit.
3. Use **Auto-Generate** to rewrite the full song or just drums, bass, chords, or lead.
4. Play pads with keys `1-9`, `0`, `-`, `=` and the keyboard with `A W S E D F T G Y H U J K`. `Z` / `X` change octave. `R` toggles record.
5. Open **AI Audio**, generate a prompt such as `dreamy lo-fi rhodes piano loop at 85 bpm`, then **Add to Track**.
6. **Export WAV** renders four loops of the current mix in the browser.

Projects autosave locally. **Save JSON** / **Load JSON** move a session, including stem audio, between browsers or machines.

## Tests

Frontend build:

```bash
cd frontend
npm run build
```

Backend mock tests (no model download):

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
python -m pip install fastapi uvicorn pydantic numpy pytest httpx
MUSICGEN_MOCK=1 python -m pytest -q
```

`MUSICGEN_MOCK=1` makes `/api/generate` write a local test tone so the API can be verified without Hugging Face weights.

## Project layout

```
frontend/     React + Vite + TypeScript + Tailwind studio
backend/      FastAPI MusicGen server
start.sh      Local launcher for macOS
```

## Notes for Apple Silicon M5

- Prefer Chrome or Safari for Web Audio playback and WAV export.
- Keep the MusicGen server on `127.0.0.1:8000`. The Vite dev server proxies `/api` there.
- `musicgen-small` is the default because it is the most practical local model. Switch to `musicgen-medium` only if generation quality matters more than speed and memory.
- If MPS hits an unsupported op, `PYTORCH_ENABLE_MPS_FALLBACK=1` lets that op run on CPU instead of crashing the request.
