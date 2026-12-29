#!/usr/bin/env python3
"""Single Source of Truth (SSOT) version checker & syncer for LinkForge.

Usage:
  python3 scripts/version.py check [--tag v1.0.0]
  python3 scripts/version.py sync
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PACKAGE_JSON = ROOT / "package.json"
MANIFEST_JSON = ROOT / ".release-please-manifest.json"


def read_ssot_version() -> str:
    data = json.loads(PACKAGE_JSON.read_text(encoding="utf-8"))
    return str(data["version"]).strip()


def read_manifest_version() -> str:
    data = json.loads(MANIFEST_JSON.read_text(encoding="utf-8"))
    return str(data["."]).strip()


def check(tag: str | None = None) -> int:
    ssot = read_ssot_version()
    manifest = read_manifest_version()
    errors: list[str] = []

    if manifest != ssot:
        errors.append(
            f".release-please-manifest.json ({manifest}) != package.json ({ssot})"
        )

    if tag:
        normalized_tag = tag.removeprefix("refs/tags/").removeprefix("v")
        if normalized_tag != ssot:
            errors.append(
                f"Git tag ({tag} -> {normalized_tag}) != package.json ({ssot})"
            )

    if errors:
        for err in errors:
            print(f"ERROR: {err}", file=sys.stderr)
        return 1

    print(f"Version SSOT OK: {ssot}" + (f" (tag {tag})" if tag else ""))
    return 0


def sync() -> int:
    ssot = read_ssot_version()
    MANIFEST_JSON.write_text(
        json.dumps({".": ssot}, indent=2) + "\n",
        encoding="utf-8",
    )
    print(f"Synced .release-please-manifest.json to {ssot}")
    return 0


def main(argv: list[str]) -> int:
    if len(argv) < 2 or argv[1] == "check":
        tag = None
        if "--tag" in argv:
            idx = argv.index("--tag")
            if idx + 1 < len(argv):
                tag = argv[idx + 1]
        return check(tag)
    if argv[1] == "sync":
        return sync()
    print(__doc__)
    return 2


if __name__ == "__main__":
    raise SystemExit(main(sys.argv))
