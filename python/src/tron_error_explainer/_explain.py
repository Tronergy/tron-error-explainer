from __future__ import annotations

import json
import math
import re
from collections.abc import Mapping, Sequence
from typing import Any, NoReturn

from ._revert import decode_revert, normalize_hex
from ._table import TABLE
from ._types import DecodedRevert, Explanation

_Row = dict[str, Any]
_MAX_DEPTH = 6
# The JSON-RPC API of a node and tronpy put the decoded Error(string) behind this text.
_REASON_PREFIX = "REVERT opcode executed: "
_SPACE = " \t\r\n"
_ROWS: dict[str, _Row] = {row["id"]: row for row in TABLE["rows"]}


def _group(name: str) -> list[_Row]:
    return [row for row in TABLE["rows"] if row["group"] == name]


_VM_ROWS = _group("vm")
_BROADCAST_ROWS = _group("broadcast")
_TEXT_ROWS = [*_VM_ROWS, *_group("http"), *_BROADCAST_ROWS, *_group("wallet")]
_DISTINCTIVE = {row["code"] for row in TABLE["rows"] if row.get("distinctive")}


def _base_row(group: str, code: Any) -> _Row | None:
    if not isinstance(code, str):
        return None
    return _ROWS.get(f"{group}.REVERT.no_data" if code == "REVERT" else f"{group}.{code}")


def _is_item(value: Any) -> bool:
    return isinstance(value, (Mapping, BaseException)) or hasattr(value, "status_code")


def _get(item: Any, key: str) -> Any:
    try:
        if isinstance(item, Mapping):
            return item.get(key)
        if isinstance(item, BaseException) and key == "message":
            return _exception_message(item)
        if isinstance(item, BaseException) and key == "code":
            return _exception_code(item)
        if key == "cause":
            return getattr(item, "__cause__", None)
        if key == "data" and not isinstance(item, BaseException):
            return getattr(item, "text", None)
        return getattr(item, key, None)
    except Exception:
        return None


def _exception_code(error: BaseException) -> Any:
    """tronpy raises UnknownError(message, code) for the codes that have no class of their own."""
    if len(error.args) == 2 and _base_row("broadcast", error.args[1]):
        return error.args[1]
    return getattr(error, "code", None)


def _exception_message(error: BaseException) -> str:
    return error.args[0] if error.args and isinstance(error.args[0], str) else str(error)


def _first(value: Any) -> Any:
    return value[0] if isinstance(value, (list, tuple)) and value else None


def _readable_text(data: str) -> str | None:
    if data == "":
        return None
    try:
        text = bytes.fromhex(data).decode("utf-8")
    except ValueError:
        return None
    return None if re.search(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", text) else text.strip(_SPACE)


def _read_message(value: Any) -> str | None:
    """Nodes return messages as plain text or as hex of the text, depending on ``visible``."""
    if not isinstance(value, str):
        return None
    text = value.strip(_SPACE)
    data = normalize_hex(text)
    return (_readable_text(data) if data is not None else None) or text or None


def _matches(match: Mapping[str, Any], text: str) -> bool:
    if "exact" in match:
        return bool(text == match["exact"])
    start = 0
    for part in match["contains"]:
        index = text.find(part, start)
        if index < 0:
            return False
        start = index + len(part)
    return True


def _find_text(rows: Sequence[_Row], text: str) -> _Row | None:
    return next((row for row in rows if any(_matches(match, text) for match in row.get("match", ()))), None)


def _finish(row: _Row, context: str, reason: str | None = None) -> Explanation:
    landed, step = row["mayHaveLanded"], row["nextStep"]
    if row["group"] != "other":
        if context == "block":
            landed = "yes"
            if row["id"] == "vm.UNKNOWN":
                step = "fix_request"
        elif context == "simulation":
            landed = "no"
            if step == "check_status_first":
                step = "fix_request"
        elif context == "stored":
            landed, step = "possible", "check_status_first"
    return Explanation(row["code"], row["meaning"], row["cause"], landed, step, row["source"], reason or None)


def _unknown(reason: str | None = None) -> Explanation:
    return _finish(_ROWS["other.UNKNOWN"], "text", reason)


def _is_number(value: Any) -> bool:
    return isinstance(value, (int, float)) and not isinstance(value, bool)


def _refuse_constant(name: str) -> NoReturn:
    raise ValueError(f"{name} is not JSON")


class _Explainer:
    """The context says where the input comes from: ``block``, ``simulation`` (a read-only call), ``stored`` (a stored
    transaction without proof of a block) or ``text``."""

    def __init__(self, abi: Sequence[Mapping[str, Any]] | None) -> None:
        self._abi = abi

    def _decode(self, data: str) -> DecodedRevert:
        return decode_revert(data, self._abi)

    def _revert(self, data: Any, context: str) -> Explanation:
        if not isinstance(data, str):
            return _finish(_ROWS["vm.REVERT.no_data"], context)
        decoded = self._decode(data)
        reason = decoded.reason
        if reason is None and decoded.kind == "custom":
            reason = f"custom error {decoded.selector}"
        return _finish(_ROWS[f"vm.REVERT.{decoded.kind}"], context, reason)

    def _vm(self, row: _Row, data: Any, context: str, reason: str | None = None) -> Explanation:
        if row["code"] != "REVERT":
            return _finish(row, context, reason)
        text = (reason or "").partition(_REASON_PREFIX)[2]
        if not isinstance(data, str) and text:
            return _finish(_ROWS["vm.REVERT.error_string"], context, text)
        return self._revert(data, context)

    def explain(self, value: Any, depth: int = 0) -> Explanation:
        if depth > _MAX_DEPTH:
            return _unknown()
        if isinstance(value, str):
            return self._text(value.strip(_SPACE), depth)
        if isinstance(value, (bytes, bytearray)):
            return self._hex(value.hex(), True, depth) if value else _unknown()
        if isinstance(value, (list, tuple)):
            return self.explain(value[0], depth + 1) if len(value) == 1 else _unknown()
        return self._item(value, depth) if _is_item(value) else _unknown()

    def _text(self, text: str, depth: int) -> Explanation:
        if text == "":
            return _unknown()
        if text[0] in '[{"':
            try:
                parsed = json.loads(text, parse_constant=_refuse_constant)
            except (ValueError, RecursionError):
                pass
            else:
                return self.explain(parsed, depth + 1 if isinstance(parsed, str) else depth)
        data = normalize_hex(text)
        if data:
            clearly_hex = text[:2] in ("0x", "0X") or re.search(r"[a-fA-F]", text) is not None
            return self._hex(data, clearly_hex, depth)
        return self._words(text)

    def _words(self, text: str, context: str = "text") -> Explanation:
        matched = _find_text(_TEXT_ROWS, text)
        if matched:
            return self._vm(matched, None, context, text)
        whole = next(filter(None, (_base_row(name, text) for name in ("broadcast", "vm", "sign_weight", "http"))), None)
        if whole:
            return _unknown() if text == "UNKNOWN" else _finish(whole, context)
        codes = {word for word in re.findall(r"[A-Za-z0-9_]+", text) if word in _DISTINCTIVE}
        if len(codes) == 1:
            code = codes.pop()
            row = _base_row("broadcast", code) or _base_row("vm", code)
            if row:
                return _finish(row, context, text)
        return _unknown(text)

    def _hex(self, data: str, clearly_hex: bool, depth: int) -> Explanation:
        decoded = self._decode(data)
        if decoded.kind in ("error_string", "panic"):
            return self._revert(data, "text")
        text = _readable_text(data)
        if decoded.kind == "custom" and (decoded.reason or (clearly_hex and not text)):
            return self._revert(data, "text")
        return self.explain(text, depth + 1) if text else _unknown(data)

    def _item(self, item: Any, depth: int) -> Explanation:
        fallback: Explanation | None = None

        def attempt(value: Any) -> Explanation | None:
            nonlocal fallback
            if value is None:
                return None
            result = self.explain(value, depth + 1)
            if result.code != "UNKNOWN":
                return result
            if fallback is None or not fallback.reason:
                fallback = result
            return None

        response = _get(item, "response")
        if response is not None and _is_item(response):
            known = attempt(_get(response, "data")) or self._status(response, fallback.reason if fallback else None)
            if known:
                return known
        direct = self._info(item) or self._call(item) or self._broadcast(item) or self._stored(item)
        if direct:
            return direct

        message = _read_message(_get(item, "message"))
        data = _get(item, "data")
        if isinstance(data, str):
            kind = self._decode(data).kind
            row = _find_text(_VM_ROWS, message) if message else None
            if kind in ("error_string", "panic") or (row and row["code"] == "REVERT"):
                return self._revert(data, "text")
        return (
            attempt(_get(item, "Error"))
            or attempt(_get(item, "error"))
            or attempt(message)
            or attempt(data)
            or self._status(item, fallback.reason if fallback else None)
            or attempt(_get(item, "cause"))
            or fallback
            or _unknown()
        )

    def _status(self, item: Any, reason: str | None = None) -> Explanation | None:
        for key in ("status", "statusCode", "status_code"):
            value = _get(item, key)
            if _is_number(value) and math.isfinite(value) and value == int(value):
                row = _base_row("http", f"HTTP_{int(value)}")
                if row:
                    return _finish(row, "text", reason)
        return None

    def _info(self, item: Any) -> Explanation | None:
        """wallet/gettransactioninfobyid"""
        receipt = _get(item, "receipt")
        block = _get(item, "blockNumber")
        in_block = (_is_number(block) and math.isfinite(block) and block >= 0) or (
            isinstance(block, str) and re.fullmatch(r"[0-9]+", block) is not None
        )
        if not isinstance(receipt, Mapping) and not (in_block and isinstance(_get(item, "contractResult"), list)):
            return None
        context = "block" if in_block else "stored"
        code = _get(receipt, "result")
        message = _read_message(_get(item, "resMessage"))
        data = _first(_get(item, "contractResult"))
        if isinstance(code, str) and code not in ("SUCCESS", "DEFAULT"):
            row = _base_row("vm", code)
            return self._vm(row, data, context, message) if row else _unknown(f"{code}: {message}" if message else code)
        if _get(item, "result") == "FAILED":
            row = (_find_text(_VM_ROWS, message) if message else None) or _ROWS["vm.UNKNOWN"]
            return self._vm(row, data, context, message)
        return _finish(_ROWS["vm.SUCCESS"], context)

    def _call(self, item: Any) -> Explanation | None:
        """wallet/triggerconstantcontract, triggersmartcontract, estimateenergy, getsignweight, getapprovedlist"""
        result = _get(item, "result")
        constant = _get(item, "constant_result")
        if not isinstance(result, Mapping) and not isinstance(constant, list):
            return None
        code = _get(result, "code")
        message = _read_message(_get(result, "message"))
        if any(_get(item, key) is not None for key in ("approved_list", "permission", "current_weight")):
            row = _base_row("sign_weight", code)
            return _finish(row, "simulation", message) if row else _unknown(message)
        if not self._is_call(item, code, message):
            return self._broadcast(result) or _unknown()
        data = _first(constant)
        failure = _find_text(_VM_ROWS, message) if message else None
        if failure:
            return self._vm(failure, data, "simulation", message)
        if isinstance(code, str) and code != "SUCCESS":
            return self._coded(code, message, "simulation")
        if message:
            row = _find_text(_TEXT_ROWS, message)
            return _finish(row, "simulation", message) if row else _unknown(message)
        if _get(result, "result") is not True:
            return _unknown()
        ret = _first(_get(_get(item, "transaction"), "ret"))
        contract_ret = _get(ret, "contractRet")
        if isinstance(contract_ret, str) and contract_ret not in ("SUCCESS", "DEFAULT"):
            row = _base_row("vm", contract_ret)
            return self._vm(row, data, "simulation") if row else _unknown(contract_ret)
        return _unknown() if _get(ret, "ret") == "FAILED" else _finish(_ROWS["simulation.SUCCESS"], "simulation")

    @staticmethod
    def _is_call(item: Any, code: Any, message: str | None) -> bool:
        """A reply to a broadcast can sit in ``result`` too. Only a sure sign of a read-only call may give ``no``."""
        transaction = _get(item, "transaction")
        if _get(_get(item, "result"), "txid") is not None or _get(transaction, "signature") is not None:
            return False
        return (
            isinstance(transaction, Mapping)
            or any(_get(item, key) is not None for key in ("constant_result", "energy_used", "energy_required"))
            or code in ("CONTRACT_VALIDATE_ERROR", "CONTRACT_EXE_ERROR")
            or (message or "").startswith("class ")
        )

    def _coded(self, code: str, message: str | None, context: str) -> Explanation:
        base = (_base_row("simulation", code) if context == "simulation" else None) or _base_row("broadcast", code)
        if not base:
            return _unknown(f"{code}: {message}" if message else code)
        rows = [row for row in _BROADCAST_ROWS if row["code"] == code]
        return _finish((_find_text(rows, message) if message else None) or base, context, message)

    def _broadcast(self, item: Any) -> Explanation | None:
        """wallet/broadcasttransaction"""
        code = _get(item, "code")
        result = _get(item, "result")
        message = _read_message(_get(item, "message"))
        if isinstance(code, str) and code != "SUCCESS" and (_base_row("broadcast", code) or isinstance(result, bool)):
            return self._coded(code, message, "text")
        if not isinstance(result, bool):
            return None
        if message:
            return self._words(message)
        return _finish(_ROWS["broadcast.SUCCESS"], "text") if result else None

    def _stored(self, item: Any) -> Explanation | None:
        """wallet/gettransactionbyid. The node also returns transactions that still wait for a block."""
        code = _get(_first(_get(item, "ret")), "contractRet")
        if not isinstance(code, str):
            return None
        row = _base_row("vm", code)
        return _finish(row, "stored") if row else _unknown(code)


def explain_tron_error(value: Any, abi: Sequence[Mapping[str, Any]] | None = None) -> Explanation:
    """Explains a failed TRON call or broadcast.

    Accepts replies of a node (dicts or JSON text), exceptions, HTTP responses, plain text and hex. Never raises and
    never uses the network. A value that is not in the table gives the code ``UNKNOWN``. Pass the ABI of the contract
    to name custom errors.
    """
    try:
        return _Explainer(abi).explain(value)
    except Exception:
        return _unknown()
