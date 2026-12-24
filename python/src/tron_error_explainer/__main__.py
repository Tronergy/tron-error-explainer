from __future__ import annotations

import json
import sys

from ._explain import explain_tron_error

USAGE = """Usage: python -m tron_error_explainer [--json] '<JSON, hex or text>'
       some-command | python -m tron_error_explainer [--json]"""


def main(argv: list[str] | None = None) -> int:
    args = sys.argv[1:] if argv is None else argv
    words = [arg for arg in args if arg != "--json"]
    if "--help" in words or "-h" in words:
        print(USAGE)
        return 0
    text = " ".join(words) if words else "" if sys.stdin.isatty() else sys.stdin.read()
    if not text.strip():
        print(USAGE, file=sys.stderr)
        return 2
    result = explain_tron_error(text)
    if "--json" in args:
        print(json.dumps(result.to_dict(), indent=2, ensure_ascii=False))
        return 0
    print(result.code + (f": {result.reason}" if result.reason else ""))
    print(f"\n{result.meaning}\n{result.cause}\n")
    print(f"May have landed  {result.may_have_landed} (this reply only, not earlier attempts or other nodes)")
    print(f"Next step        {result.next_step}")
    print(f"Source           {result.source}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
