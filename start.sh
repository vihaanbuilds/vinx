#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
WITH_AI=0
FRONTEND_PID=""
BACKEND_PID=""

for arg in "$@"; do
  case "$arg" in
    --with-ai) WITH_AI=1 ;;
    -h|--help)
      cat <<'EOF'
TRAX Studio local launcher

  ./start.sh            Start the React studio only (fully offline)
  ./start.sh --with-ai  Start the studio and the local MusicGen FastAPI server
EOF
      exit 0
      ;;
    *)
      echo "Unknown option: $arg" >&2
      exit 1
      ;;
  esac
done

cleanup() {
  if [[ -n "$FRONTEND_PID" ]] && kill -0 "$FRONTEND_PID" 2>/dev/null; then
    kill "$FRONTEND_PID" 2>/dev/null || true
  fi
  if [[ -n "$BACKEND_PID" ]] && kill -0 "$BACKEND_PID" 2>/dev/null; then
    kill "$BACKEND_PID" 2>/dev/null || true
  fi
}
trap cleanup EXIT INT TERM

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is required. Install it from https://nodejs.org or with: brew install node" >&2
  exit 1
fi

if ! command -v npm >/dev/null 2>&1; then
  echo "npm is required. It ships with Node.js." >&2
  exit 1
fi

cd "$ROOT/frontend"
if [[ ! -d node_modules ]]; then
  echo "Installing frontend dependencies..."
  npm install
fi

echo "Starting TRAX Studio at http://127.0.0.1:5173"
npm run dev -- --host 127.0.0.1 --port 5173 &
FRONTEND_PID=$!

if [[ "$WITH_AI" == 1 ]]; then
  if ! command -v python3 >/dev/null 2>&1; then
    echo "python3 is required for the AI backend. Install it with: brew install python" >&2
    exit 1
  fi

  cd "$ROOT/backend"
  if [[ ! -d .venv ]]; then
    echo "Creating Python virtualenv..."
    python3 -m venv .venv
  fi
  # shellcheck disable=SC1091
  source .venv/bin/activate
  echo "Installing / checking MusicGen backend dependencies..."
  python -m pip install --upgrade pip
  python -m pip install -r requirements.txt

  export PYTORCH_ENABLE_MPS_FALLBACK="${PYTORCH_ENABLE_MPS_FALLBACK:-1}"
  export MUSICGEN_MODEL="${MUSICGEN_MODEL:-facebook/musicgen-small}"
  echo "Starting MusicGen server at http://127.0.0.1:8000  (model: $MUSICGEN_MODEL)"
  python -m uvicorn app.main:app --host 127.0.0.1 --port 8000 &
  BACKEND_PID=$!
else
  echo "AI backend not started. The studio and Auto-Generate still work offline."
  echo "To enable local MusicGen later: ./start.sh --with-ai"
fi

echo
echo "Open http://127.0.0.1:5173 in Chrome or Safari."
echo "Press Ctrl+C to stop."
wait
