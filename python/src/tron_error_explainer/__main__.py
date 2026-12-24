from __future__ import annotations

import io
import json
import re
import sys

from ._explain import explain_tron_error

USAGE = """Usage: python -m tron_error_explainer [--json] '<JSON, hex or text>'
       some-command | python -m tron_error_explainer [--json]"""


def _printable(text: str) -> str:
    """A contract chooses its reason. Control characters in it could forge lines or drive the terminal."""
    unsafe = r"[\x00-\x1f\x7f-\x9f\u2028-\u202e\u2066-\u2069]"
    return re.sub(unsafe, lambda match: f"\\u{ord(match[0]):04x}", text)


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
    if isinstance(sys.stdout, io.TextIOWrapper):
        sys.stdout.reconfigure(errors="backslashreplace")
    result = explain_tron_error(text)
    if "--json" in args:
        print(json.dumps(result.to_dict(), indent=2, ensure_ascii=False))
        return 0
    print(result.code + (f": {_printable(result.reason)}" if result.reason else ""))
    print(f"\n{result.meaning}\n{result.cause}\n")
    print(f"May have landed  {result.may_have_landed} (this reply only, not earlier attempts or other nodes)")
    print(f"Next step        {result.next_step}")
    print(f"Source           {result.source}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
