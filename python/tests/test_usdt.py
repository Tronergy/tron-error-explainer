import json
import os
import socket
import threading
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import pytest

from tron_error_explainer.usdt import explain_usdt_revert

CASES = json.loads((Path(__file__).parents[2] / "test/usdt-calls.json").read_text(encoding="utf-8"))
SENDER = "TNUC9Qb1rRpS5CbWLmNMxXBjyFoydXjWFR"


@contextmanager
def fake_node(answers):
    """Gives the answers in order and records the requests."""
    seen = []

    class Handler(BaseHTTPRequestHandler):
        def do_POST(self):
            body = json.loads(self.rfile.read(int(self.headers["content-length"])))
            seen.append((self.path, self.headers, body))
            status, text, *location = answers[min(len(seen), len(answers)) - 1]
            self.send_response(status)
            for url in location:
                self.send_header("location", url)
            self.end_headers()
            self.wfile.write(text.encode())

        def log_message(self, *args):
            pass

    server = HTTPServer(("127.0.0.1", 0), Handler)
    thread = threading.Thread(target=server.serve_forever, kwargs={"poll_interval": 0.01})
    thread.start()
    try:
        yield f"http://127.0.0.1:{server.server_port}", seen
    finally:
        server.shutdown()
        thread.join()
        server.server_close()


def arguments(transfer):
    return {("sender" if key == "from" else key): value for key, value in transfer.items()}


@pytest.mark.parametrize("case", CASES, ids=lambda case: case["name"])
def test_recorded_answers(case):
    with fake_node([(call.get("status", 200), json.dumps(call["response"])) for call in case["calls"]]) as (node, seen):
        assert explain_usdt_revert(node=node + "/", **arguments(case["transfer"])).to_dict() == case["expected"]
    assert [body for _, _, body in seen] == [call["request"] for call in case["calls"]]
    assert {path for path, _, _ in seen} == {"/wallet/triggerconstantcontract"}


def test_sends_the_extra_headers():
    with fake_node([(200, json.dumps(CASES[3]["calls"][0]["response"]))]) as (node, seen):
        explain_usdt_revert(node=node, sender=SENDER, to=SENDER, amount=1, headers={"TRON-PRO-API-KEY": "test"})
    assert seen[0][1]["tron-pro-api-key"] == "test"


@pytest.mark.parametrize("status", [301, 302, 307])
def test_does_not_follow_a_redirect(status):
    with socket.create_server(("127.0.0.1", 0)) as other:
        other.setblocking(False)
        url = f"http://127.0.0.1:{other.getsockname()[1]}"
        with fake_node([(status, "", url)]) as (node, _), pytest.raises(RuntimeError, match=f"HTTP {status}"):
            explain_usdt_revert(node=node, sender=SENDER, to=SENDER, amount=1, headers={"TRON-PRO-API-KEY": "test"})
        with pytest.raises(BlockingIOError):
            other.accept()


@pytest.mark.parametrize(
    ("status", "text", "message"),
    [
        (429, '{"Error":"request credit rate exceeded"}', "HTTP 429, HTTP_429"),
        (200, "<html>", "HTTP 200, UNKNOWN"),
        (200, "{}", "UNKNOWN"),
        (200, '{"result":{"result":true},"constant_result":[""]}', "SUCCESS"),
        (200, '{"result":{"code":"CONTRACT_VALIDATE_ERROR","message":"Smart contract is not exist."}}', "not exist"),
    ],
)
def test_no_answer_is_an_error_not_a_cause(status, text, message):
    with fake_node([(status, text)]) as (node, _), pytest.raises(RuntimeError, match=message):
        explain_usdt_revert(node=node, sender=SENDER, to=SENDER, amount=1)


@pytest.mark.parametrize(
    "wrong",
    [
        {"sender": "TNUC9Qb1rRpS5CbWLmNMxXBjyFoydXjWFr"},
        {"to": "0x00"},
        {"spender": ""},
        {"amount": "1.5"},
        {"amount": -1},
        {"amount": 1.0},
        {"amount": True},
        {"amount": 1 << 256},
        {"node": "file:///etc/hosts"},
    ],
)
def test_wrong_arguments(wrong):
    with pytest.raises(ValueError):
        explain_usdt_revert(**{"node": "http://127.0.0.1:1", "sender": SENDER, "to": SENDER, "amount": "1", **wrong})


@pytest.mark.skipif(not os.environ.get("LIVE"), reason="set LIVE=1 to run")
def test_live_balance_too_low():
    node = os.environ.get("TRON_NODE", "https://tron-rpc.publicnode.com")
    transfer = {"sender": SENDER, "to": "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t", "amount": "99999999999999999"}
    assert explain_usdt_revert(node=node, **transfer).cause == "balance_too_low"
