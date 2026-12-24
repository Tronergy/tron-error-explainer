"""Finds out why a USDT (TRC-20) transfer reverts. The only module here that uses the network."""

from __future__ import annotations

import hashlib
import json
import re
import urllib.error
import urllib.request
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any

from ._explain import explain_tron_error

USDT = "TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t"
_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz"
_TIMEOUT_SECONDS = 15


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    """Another host would get the headers, which can hold an API key."""

    def redirect_request(self, *args: Any) -> None:
        return None


@dataclass(frozen=True)
class UsdtRevert:
    """``cause`` is ``balance_too_low``, ``sender_blacklisted``, ``token_paused``, ``allowance_too_low`` or
    ``not_found``. ``details`` holds what the node answered, with amounts as decimal strings in the smallest unit."""

    cause: str
    details: dict[str, Any]

    def to_dict(self) -> dict[str, Any]:
        return {"cause": self.cause, "details": self.details}


def _address_word(address: str) -> str:
    data = address if isinstance(address, str) else ""
    if re.fullmatch(r"T[1-9A-HJ-NP-Za-km-z]{33}", data):
        value = 0
        for letter in data:
            value = value * 58 + _ALPHABET.index(letter)
        raw = value.to_bytes(26, "big")
        checksum = hashlib.sha256(hashlib.sha256(raw[1:22]).digest()).digest()[:4]
        data = raw[1:22].hex() if raw[0] == 0 and raw[22:] == checksum else ""
    if not re.fullmatch(r"41[0-9a-fA-F]{40}", data):
        raise ValueError(f"Not a TRON address: {address}")
    return data[2:].lower().rjust(64, "0")


def _parse_amount(amount: int | str) -> int:
    valid = (isinstance(amount, int) and not isinstance(amount, bool)) or (
        isinstance(amount, str) and re.fullmatch(r"[0-9]+", amount) is not None
    )
    value = int(amount) if valid else -1
    if not 0 <= value < 1 << 256:
        raise ValueError("amount must be a whole number in the smallest unit, 1 USDT is 1000000")
    return value


def explain_usdt_revert(
    *,
    node: str,
    sender: str,
    to: str,
    amount: int | str,
    spender: str | None = None,
    headers: Mapping[str, str] | None = None,
) -> UsdtRevert:
    """Finds out why a USDT transfer reverts on TRON mainnet, because the contract itself gives no reason.

    Runs the transfer as a read-only call and, if it reverts, reads the state in the order in which the contract checks
    it. Up to 5 calls to ``node``, nothing is signed or sent. ``amount`` is in the smallest unit: 1 USDT is 1000000.
    Pass ``spender`` for transferFrom, and ``headers`` for an API key. Raises ``ValueError`` for a wrong argument and
    ``RuntimeError`` or ``OSError`` if the node gives no usable answer.
    """
    value = _parse_amount(amount)
    from_word, to_word = _address_word(sender), _address_word(to)
    spender_word = None if spender is None else _address_word(spender)
    url = node.rstrip("/") + "/wallet/triggerconstantcontract"
    if not url.startswith(("https://", "http://")):
        raise ValueError("node must be an http or https URL")

    opener = urllib.request.build_opener(_NoRedirect)

    def call(selector: str, parameter: str, caller: str) -> str:
        body = {
            "owner_address": "41" + caller[24:],
            "contract_address": "41" + _address_word(USDT)[24:],
            "function_selector": selector,
            "parameter": parameter,
        }
        request = urllib.request.Request(
            url,
            json.dumps(body).encode(),
            {"user-agent": "tron-error-explainer", **(headers or {}), "content-type": "application/json"},
        )
        try:
            with opener.open(request, timeout=_TIMEOUT_SECONDS) as response:
                status, text = response.status, response.read().decode("utf-8", "replace")
        except urllib.error.HTTPError as error:
            with error:
                status, text = error.code, error.read().decode("utf-8", "replace")
        is_ok = 200 <= status < 300
        explanation = explain_tron_error(text if is_ok else {"status": status, "message": text})
        if is_ok and explanation.may_have_landed == "no":
            if explanation.code == "REVERT":
                return "REVERT"
            result = (json.loads(text).get("constant_result") or [None])[0] if explanation.code == "SUCCESS" else None
            if isinstance(result, str) and re.fullmatch(r"[0-9a-fA-F]{64}", result):
                return result
        reason = f": {explanation.reason[:300]}" if explanation.reason else ""
        raise RuntimeError(f"The node gave no usable answer to {selector} (HTTP {status}, {explanation.code}{reason})")

    def read(selector: str, parameter: str = "") -> int:
        result = call(selector, parameter, from_word)
        if result == "REVERT":
            raise RuntimeError(f"The read-only call {selector} reverted")
        return int(result, 16)

    amount_word = f"{value:064x}"
    if spender_word is None:
        simulation = call("transfer(address,uint256)", to_word + amount_word, from_word)
    else:
        simulation = call("transferFrom(address,address,uint256)", from_word + to_word + amount_word, spender_word)
    details: dict[str, Any] = {"simulation": "reverted" if simulation == "REVERT" else "ok", "amount": str(value)}
    if simulation != "REVERT":
        return UsdtRevert("not_found", details)

    details["paused"] = read("paused()") != 0
    if details["paused"]:
        return UsdtRevert("token_paused", details)
    details["blacklisted"] = read("isBlackListed(address)", from_word) != 0
    if details["blacklisted"]:
        return UsdtRevert("sender_blacklisted", details)
    details["toIsZeroAddress"] = int(to_word, 16) == 0
    if details["toIsZeroAddress"]:
        return UsdtRevert("not_found", details)
    balance = read("balanceOf(address)", from_word)
    details["balance"] = str(balance)
    if balance < value:
        return UsdtRevert("balance_too_low", details)
    if spender_word is not None:
        allowance = read("allowance(address,address)", from_word + spender_word)
        details["allowance"] = str(allowance)
        if allowance < value:
            return UsdtRevert("allowance_too_low", details)
    return UsdtRevert("not_found", details)
