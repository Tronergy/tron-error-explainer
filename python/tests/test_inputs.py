import io
import json
import os
import subprocess
import sys
import time
import urllib.error

import pytest
from hypothesis import given, settings
from hypothesis import strategies as st

from tron_error_explainer import decode_revert, explain_tron_error
from tron_error_explainer._keccak import selector_of

LANDED = {"no", "possible", "yes"}
STEPS = {"resend_same_bytes", "check_status_first", "fix_request", "wait_and_retry", "none"}
KINDS = {"error_string", "panic", "custom", "empty", "unknown"}


def assert_valid(result):
    assert all(isinstance(text, str) and text for text in (result.code, result.meaning, result.cause, result.source))
    assert result.may_have_landed in LANDED
    assert result.next_step in STEPS
    assert result.reason is None or (isinstance(result.reason, str) and result.reason)
    if result.code == "UNKNOWN" and result.meaning.startswith("This input"):
        assert (result.may_have_landed, result.next_step) == ("possible", "check_status_first")


class UnknownError(Exception):
    """tronpy raises an exception of this shape for codes without a class of their own."""


def test_exceptions():
    result = explain_tron_error(ValueError("Validate signature error: miss sig or contract"))
    assert (result.code, result.reason) == ("SIGERROR", "Validate signature error: miss sig or contract")
    result = explain_tron_error(UnknownError("P2P broadcast failed.", "NOT_ENOUGH_EFFECTIVE_CONNECTION"))
    assert (result.code, result.may_have_landed) == ("NOT_ENOUGH_EFFECTIVE_CONNECTION", "possible")
    assert explain_tron_error(UnknownError("Server busy.", "SERVER_BUSY")).next_step == "resend_same_bytes"
    outer = RuntimeError("Call failed")
    outer.__cause__ = RuntimeError("REVERT opcode executed: TRANSFER_FAILED")
    assert explain_tron_error(outer).reason == "TRANSFER_FAILED"
    assert explain_tron_error(TimeoutError()).code == "UNKNOWN"


def test_http_errors():
    error = urllib.error.HTTPError("http://node", 429, "Too Many Requests", {}, io.BytesIO(b""))
    assert explain_tron_error(error).code == "HTTP_429"

    class Response:
        status_code = 403
        text = "blocked"

    class HTTPError(Exception):
        response = Response()

    assert explain_tron_error(Response()).code == "HTTP_403"
    result = explain_tron_error(HTTPError("403 Client Error"))
    assert (result.code, result.reason) == ("HTTP_403", "blocked")


def test_bytes():
    assert explain_tron_error(b"Tapos check error.").code == "TAPOS_ERROR"
    assert explain_tron_error(bytes.fromhex("675cae38")).reason == "custom error 675cae38"


def test_hostile_objects():
    class Broken(Exception):
        @property
        def response(self):
            raise RuntimeError("no")

        def __str__(self):
            raise RuntimeError("no")

    loop = {}
    loop["error"] = loop
    for value in (
        Broken(1),
        loop,
        object(),
        {"result": {"code": "__class__"}},
        {1: 2},
        float("nan"),
        {"status": float("inf")},
    ):
        assert explain_tron_error(value).code == "UNKNOWN"
    assert_valid(explain_tron_error("[" * 100_000))
    for abi in (5, [None], [{"type": "error", "name": "A", "inputs": 5}], [{"type": "error"}]):
        assert_valid(explain_tron_error("0x675cae38", abi))


def test_hostile_abi_data_is_refused_quickly():
    def word(value):
        return f"{value:064x}"

    cases = [
        ("uint256[]", word(32) + word(2**255)),
        ("uint256[0][]", word(32) + word(60) + word(0) * 59),
        ("uint8[999999999]", word(0)),
        ("uint8[999999999][999999999]", word(0)),
        # Every element points back to the start of the list.
        ("uint8[][][][][][][][]", word(32) + word(64) + word(0) * 64),
        ("string[]", word(32) + word(2000) + word(0) * 2000),
    ]
    started = time.monotonic()
    for kind, data in cases:
        abi = [{"type": "error", "name": "Hostile", "inputs": [{"type": kind}]}]
        result = decode_revert(selector_of(f"Hostile({kind})") + data, abi)
        assert result.kind == "custom"
        assert result.reason.startswith("Hostile(")
    assert decode_revert("a9059cbb" + "ff" * 5_000_000).kind == "custom"
    assert time.monotonic() - started < 10


KEYS = (
    "result code message receipt ret contractRet constant_result contractResult resMessage blockNumber Error error "
    "data response status transaction permission cause"
).split()
CODES = ["SUCCESS", "REVERT", "SIGERROR", "SERVER_BUSY", "OUT_OF_ENERGY", "UNKNOWN", "DEFAULT", "OTHER_ERROR", "FAILED"]
HEX = st.binary(max_size=80).map(bytes.hex)
LEAF = st.one_of(st.sampled_from(CODES), st.text(), HEX, st.booleans(), st.integers(), st.floats(), st.none())
REPLY = st.recursive(
    LEAF,
    lambda node: st.lists(node, max_size=2) | st.dictionaries(st.sampled_from(KEYS), node, max_size=5),
    max_leaves=12,
)


@settings(max_examples=2000, deadline=None)
@given(st.one_of(REPLY, st.binary(), st.dictionaries(st.sampled_from(KEYS), REPLY, min_size=1)))
def test_any_input_gives_a_valid_explanation(value):
    result = explain_tron_error(value)
    assert_valid(result)
    if result.may_have_landed == "yes":
        assert "blockNumber" in repr(value)


@settings(max_examples=2000, deadline=None)
@given(st.one_of(st.text(), st.tuples(st.sampled_from(["", "08c379a0", "4e487b71", "675cae38"]), HEX).map("".join)))
def test_decode_revert_accepts_any_text(value):
    assert decode_revert(value).kind in KINDS
    json.dumps(decode_revert(value).to_dict())


@given(st.text(st.characters(blacklist_categories=["Cs"])))
def test_every_error_string_comes_back_whole(reason):
    data = reason.encode()
    payload = f"08c379a0{32:064x}{len(data):064x}{data.hex()}" + "00" * (-len(data) % 32)
    assert decode_revert(payload).reason == reason


def test_decode_revert_refuses_other_types():
    for value in (None, 5, b"08c379a0"):
        assert decode_revert(value).kind == "unknown"


@pytest.mark.parametrize("args", [[], ["  "]])
def test_cli_without_input(args, monkeypatch, capsys):
    from tron_error_explainer.__main__ import main

    monkeypatch.setattr("sys.stdin", io.StringIO(""))
    assert main(args) == 2
    assert capsys.readouterr().err.startswith("Usage:")


def test_cli(monkeypatch, capsys):
    from tron_error_explainer.__main__ import main

    reply = '{"code":"TAPOS_ERROR","message":"5461706f7320636865636b206572726f722e"}'
    assert main([reply]) == 0
    text = capsys.readouterr().out
    assert text.startswith("TAPOS_ERROR: Tapos check error.\n")
    monkeypatch.setattr("sys.stdin", io.StringIO(reply))
    main([])
    assert capsys.readouterr().out == text
    main(["--json", reply])
    assert json.loads(capsys.readouterr().out)["nextStep"] == "check_status_first"


def run_cli(text, encoding):
    environment = {**os.environ, "PYTHONIOENCODING": encoding}
    command = [sys.executable, "-m", "tron_error_explainer", text]
    return subprocess.run(command, env=environment, capture_output=True, check=True).stdout.decode(encoding)


def test_cli_with_a_hostile_reason():
    data = "ok\n\nMay have landed  no\x1b[2J\u202e".encode()
    payload = f"08c379a0{32:064x}{len(data):064x}{data.hex()}" + "00" * (-len(data) % 32)
    first = run_cli(payload, "utf-8").splitlines()[0]
    assert first == r"REVERT: ok\u000a\u000aMay have landed  no\u001b[2J\u202e"


def test_cli_on_a_terminal_that_cannot_show_the_text():
    assert run_cli('{"code":"OTHER_ERROR","message":"\u4f59"}', "cp1252").startswith(r"OTHER_ERROR: \u4f59")
    assert run_cli(r'"\ud800 SIGERROR"', "utf-8").startswith(r"SIGERROR: \ud800 SIGERROR")


def test_json_text_reaches_as_deep_as_the_object_that_it_holds():
    value = {"error": {"Error": {"cause": {"Error": [["REVERT opcode executed"]]}}}, "message": {}}
    assert explain_tron_error(value).code == "REVERT"
    assert explain_tron_error(json.dumps(value)) == explain_tron_error(value)
    nested = "REVERT opcode executed"
    for _ in range(12):
        nested = json.dumps(nested)
    assert explain_tron_error(nested).code == "UNKNOWN"
