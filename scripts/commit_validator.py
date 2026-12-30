#!/usr/bin/env python3
"""Conventional-commit (colorful) title validator.

Usage:
    commit_validator.py "<PR/commit title>"     -> exit 0 if valid, 1 if invalid
    commit_validator.py --self-test             -> run built-in assertions, exit 0/1

Format: <type>(<scope>)!: <emoji> <subject>   (emoji AFTER the colon)
"""
from __future__ import annotations

import re
import sys

TYPES = {
    "feat": "✨", "fix": "🐛", "refactor": "♻️", "perf": "⚡",
    "docs": "📚", "test": "🧪", "build": "🔧", "ci": "🤖",
    "style": "🎨", "chore": "🧹", "revert": "⏪",
}
EMOJIS = "\u2705".join([]) + "".join(TYPES.values())  # concatenated emoji set
EMOJI_ALT = "\u2705|🐛|♻️|⚡|📚|🧪|🔧|🤖|🎨|🧹|⏪"  # ✨|... explicit alternation
EMOJI_PATTERN = r"(✨|🐛|♻️|⚡|📚|🧪|🔧|🤖|🎨|🧹|⏪)"

PATTERN = re.compile(
    r"^(feat|fix|refactor|perf|docs|test|build|ci|style|chore|revert)"
    r"(\([a-z0-9._/-]+\))?!?: "
    + EMOJI_PATTERN
    + r" \S.{0,60}$"
)

VALID_CASES = [
    "feat: ✨ add x",
    "fix(core): 🐛 handle empty input",
    "feat(api)!: ⚡ new endpoint",
    "docs: 📚 update readme",
    "ci(bot): 🤖 tune matrix",
    "chore: 🧹 cleanup",
    "revert: ⏪ undo abc",
    "test(utils): 🧪 cover edge cases",
]
INVALID_CASES = [
    "✨ feat: x",            # emoji before type
    "feature: ✨ x",          # unknown type
    "feat: add x",            # missing emoji
    "feat(core): ✨",         # empty subject
    "FEAT: ✨ x",             # uppercase type
    "feat(): ✨ x",           # empty scope
    "",                        # empty
    "feat: ✨ " + "a" * 90,   # too long subject
]


def validate(title: str) -> tuple[bool, str]:
    title = title.strip()
    if not title:
        return False, "empty title"
    if len(title) > 72:
        return False, f"title is {len(title)} chars (max 72): shorten the subject"
    if not PATTERN.match(title):
        m = re.match(r"^([a-z]+)", title)
        t = m.group(1) if m else None
        if t in TYPES and not re.search(PATTERN, title):
            # right type, wrong emoji placement/format
            if title.startswith(t) and ("✨" + " " + t not in title):
                if re.match(rf"^{t}(\([a-z0-9._/-]+\))?!?: ", title) and EMOJI_PATTERN not in title.split(": ", 1)[-1][:3]:
                    return False, (
                        f"emoji missing or misplaced. Use: {t}: {TYPES[t]} <subject>"
                        f"  (emoji goes AFTER the colon)"
                    )
        return False, (
            "expected format: <type>(<scope>)!: <emoji> <subject>  e.g. "
            f"feat(core): ✨ add x   (allowed types: {', '.join(TYPES)})"
        )
    return True, "ok"


def self_test() -> int:
    failures = []
    for case in VALID_CASES:
        ok, msg = validate(case)
        if not ok:
            failures.append(f"VALID case rejected: {case!r} -> {msg}")
    for case in INVALID_CASES:
        ok, _ = validate(case)
        if ok:
            failures.append(f"INVALID case accepted: {case!r}")
    if failures:
        for f in failures:
            print(f"FAIL {f}", file=sys.stderr)
        return 1
    print(f"self-test ok: {len(VALID_CASES)} valid + {len(INVALID_CASES)} invalid cases")
    return 0


def main(argv: list[str]) -> int:
    if not argv:
        print(__doc__)
        return 2
    if argv[0] == "--self-test":
        return self_test()
    ok, msg = validate(" ".join(argv))
    print(("OK " if ok else "INVALID ") + msg)
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
