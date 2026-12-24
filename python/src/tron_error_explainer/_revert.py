from __future__ import annotations

import re
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from typing import Any

from ._keccak import selector_of
from ._table import TABLE
from ._types import DecodedRevert

_ERROR_STRING = "08c379a0"
_PANIC = "4e487b71"
_MAX_VALUES = 10_000
_MAX_DEPTH = 16
_MAX_TEXT_BYTES = 1_000_000
_SPACE = " \t\r\n"
_TYPE = re.compile(
    r"(tuple|address|bool|string|bytes(?:[1-9]|[12][0-9]|3[0-2])?|u?int(?:[0-9]{1,3})?)((?:\[[0-9]{0,9}\])*)"
)


def normalize_hex(text: str) -> str | None:
    """Lower-case hex without 0x, or None if the text is not whole bytes of hex."""
    value = text.strip(_SPACE)
    if value[:2] in ("0x", "0X"):
        value = value[2:]
    return value.lower() if len(value) % 2 == 0 and re.fullmatch(r"[0-9a-fA-F]*", value) else None


@dataclass(frozen=True)
class _Type:
    base: str
    sizes: tuple[int, ...] = ()  # from the inside out, -1 for a dynamic size
    components: tuple[_Type, ...] = ()


def _parse_type(param: Mapping[str, Any], depth: int = 0) -> _Type:
    parts = _TYPE.fullmatch(param["type"])
    if not parts or depth > _MAX_DEPTH:
        raise ValueError("unsupported type")
    base = parts[1] + "256" if parts[1] in ("int", "uint") else parts[1]
    sizes = tuple(int(size) if size else -1 for size in re.findall(r"\[([0-9]*)\]", parts[2]))
    if len(sizes) > _MAX_DEPTH:
        raise ValueError("unsupported type")
    components = (
        tuple(_parse_type(component, depth + 1) for component in param.get("components") or ())
        if base == "tuple"
        else ()
    )
    return _Type(base, sizes, components)


def _type_name(kind: _Type) -> str:
    base = f"({','.join(map(_type_name, kind.components))})" if kind.base == "tuple" else kind.base
    return base + "".join("[]" if size < 0 else f"[{size}]" for size in kind.sizes)


def _is_dynamic(kind: _Type) -> bool:
    return -1 in kind.sizes or kind.base in ("string", "bytes") or any(map(_is_dynamic, kind.components))


def _head_size(kind: _Type) -> int:
    if _is_dynamic(kind):
        return 32
    size = sum(map(_head_size, kind.components)) if kind.base == "tuple" else 32
    for count in kind.sizes:
        size *= count
    return size


class _Reader:
    def __init__(self, data: str) -> None:
        self._hex = data
        self._length = len(data) // 2
        self._values = 0
        self._text_bytes = 0

    def _slice(self, offset: int, length: int) -> str:
        if offset + length > self._length:
            raise ValueError("data is cut")
        return self._hex[offset * 2 : (offset + length) * 2]

    def _word(self, offset: int) -> int:
        return int(self._slice(offset, 32), 16)

    def _size(self, offset: int) -> int:
        value = self._word(offset)
        if value > self._length:
            raise ValueError("data is cut")
        return value

    def sequence(self, types: Sequence[_Type], start: int) -> list[Any]:
        head = start
        values = []
        for kind in types:
            values.append(self._value(kind, start + self._size(head) if _is_dynamic(kind) else head))
            head += _head_size(kind)
        return values

    def _value(self, kind: _Type, offset: int) -> Any:
        self._values += 1
        if self._values > _MAX_VALUES:
            raise ValueError("too many values")
        if kind.sizes:
            count = kind.sizes[-1]
            element = _Type(kind.base, kind.sizes[:-1], kind.components)
            length = self._size(offset) if count < 0 else count
            start = offset + 32 if count < 0 else offset
            if length > _MAX_VALUES or start + length * _head_size(element) > self._length:
                raise ValueError("data is cut")
            return self.sequence([element] * length, start)
        if kind.base == "tuple":
            return self.sequence(kind.components, offset)
        if kind.base in ("string", "bytes"):
            length = self._size(offset)
            self._text_bytes += length
            if self._text_bytes > _MAX_TEXT_BYTES:
                raise ValueError("too much text")
            content = self._slice(offset + 32, length)
            return f"0x{content}" if kind.base == "bytes" else bytes.fromhex(content).decode("utf-8", "replace")
        if kind.base == "address":
            return "41" + self._slice(offset, 32)[24:]
        if kind.base.startswith("bytes"):
            return "0x" + self._slice(offset, 32)[: int(kind.base[5:]) * 2]
        word = self._word(offset)
        if kind.base == "bool":
            if word > 1:
                raise ValueError("not a bool")
            return word == 1
        return str(word - (1 << 256) if kind.base.startswith("int") and word >> 255 else word)


def _format(value: Any) -> str:
    if isinstance(value, list):
        return f"[{', '.join(map(_format, value))}]"
    return str(value).lower() if isinstance(value, bool) else str(value)


def _find_error(abi: Sequence[Any], selector: str) -> tuple[str, list[_Type]] | None:
    for item in abi:
        try:
            if item["type"].lower() != "error" or not isinstance(item["name"], str):
                continue
            types = [_parse_type(param) for param in item.get("inputs") or ()]
            if selector_of(f"{item['name']}({','.join(map(_type_name, types))})") == selector:
                return item["name"], types
        except Exception:
            continue
    return None


def decode_revert(hex: str, abi: Sequence[Mapping[str, Any]] | None = None) -> DecodedRevert:
    """Decodes the data that a contract returned with a revert. Never raises.

    Pass the ABI of the contract to name custom errors. For the ABI from wallet/getcontract pass ``abi["entrys"]``.
    """
    data = normalize_hex(hex) if isinstance(hex, str) else None
    if data is None:
        return DecodedRevert("unknown")
    if data == "":
        return DecodedRevert("empty")
    if len(data) < 8:
        return DecodedRevert("unknown")
    selector, body = data[:8], data[8:]
    if selector == _ERROR_STRING:
        try:
            return DecodedRevert("error_string", _Reader(body).sequence([_Type("string")], 0)[0], selector)
        except ValueError:
            return DecodedRevert("unknown", selector=selector)
    if selector == _PANIC:
        if len(body) < 64:
            return DecodedRevert("unknown", selector=selector)
        code = int(body[:64], 16)
        text = TABLE["panics"].get(str(code))
        name = f"Panic(0x{code:02x})"
        return DecodedRevert("panic", f"{name}: {text}" if text else name, selector, [str(code)])
    if len(body) % 64 != 0:
        return DecodedRevert("unknown", selector=selector)
    known = _find_error(abi, selector) if isinstance(abi, (list, tuple)) else None
    if not known:
        return DecodedRevert("custom", selector=selector)
    name, types = known
    try:
        args = _Reader(body).sequence(types, 0)
        return DecodedRevert("custom", f"{name}({', '.join(map(_format, args))})", selector, args)
    except ValueError:
        return DecodedRevert("custom", f"{name}({','.join(map(_type_name, types))})", selector)
