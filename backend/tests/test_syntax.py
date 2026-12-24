from __future__ import annotations

import ast
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_backend_modules_parse() -> None:
    for path in [ROOT / "app" / "main.py", ROOT / "app" / "musicgen_service.py"]:
        ast.parse(path.read_text(encoding="utf-8"), filename=str(path))
