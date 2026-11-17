"""Load an Anthropic API key from D:\\VR4_Viam\\.env without ever printing or copying it.

Order: ANTHROPIC_API_KEY env var (if already set) -> the .env file (ANTHROPIC_API_KEY_<n>, then ANTHROPIC_API_KEY).
"""
import os
from pathlib import Path

ENV_FILE = Path(os.environ.get("AEIOU_KEY_FILE", r"D:\VR4_Viam\.env"))


def _parse_env(path: Path) -> dict:
    out = {}
    try:
        for line in path.read_text(encoding="utf-8", errors="ignore").splitlines():
            line = line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            out[k.strip()] = v.strip().strip('"').strip("'")
    except OSError:
        pass
    return out


def load_key(which: int = 1) -> str:
    """Return the key for slot `which` (1 or 2). Raises if none found. Never logs the value."""
    if os.environ.get("ANTHROPIC_API_KEY"):
        return os.environ["ANTHROPIC_API_KEY"]
    env = _parse_env(ENV_FILE)
    for name in (f"ANTHROPIC_API_KEY_{which}", "ANTHROPIC_API_KEY"):
        if env.get(name):
            return env[name]
    raise RuntimeError(f"No Anthropic key found (looked for ANTHROPIC_API_KEY_{which} / ANTHROPIC_API_KEY in {ENV_FILE})")


def masked(key: str) -> str:
    return key[:7] + "..." + key[-2:] if len(key) > 12 else "***"
