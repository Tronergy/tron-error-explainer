from __future__ import annotations

from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class Explanation:
    """What a TRON error means.

    ``may_have_landed`` is ``no``, ``possible`` or ``yes`` and is about this one reply only: an earlier attempt or
    another node may have accepted the same bytes.

    ``next_step`` is one of ``resend_same_bytes`` (send the same signed transaction again, the txID stays the same),
    ``check_status_first`` (look up the txID before anything else), ``rebuild`` (build and sign a new transaction),
    ``fix_request`` (the request, the account or the contract must change first), ``wait_and_retry`` and ``none``.
    """

    code: str
    meaning: str
    cause: str
    may_have_landed: str
    next_step: str
    source: str
    reason: str | None = None

    def to_dict(self) -> dict[str, str]:
        """The same keys as the JavaScript version."""
        result = {"code": self.code}
        if self.reason:
            result["reason"] = self.reason
        result.update(
            meaning=self.meaning,
            cause=self.cause,
            mayHaveLanded=self.may_have_landed,
            nextStep=self.next_step,
            source=self.source,
        )
        return result


@dataclass(frozen=True)
class DecodedRevert:
    """``kind`` is ``error_string``, ``panic``, ``custom``, ``empty`` or ``unknown``.

    In ``args`` integers are decimal strings, addresses are TRON hex (41...), bytes are 0x hex, tuples and arrays are
    lists.
    """

    kind: str
    reason: str | None = None
    selector: str | None = None
    args: list[Any] | None = None

    def to_dict(self) -> dict[str, Any]:
        """The same keys as the JavaScript version."""
        return {key: value for key, value in self.__dict__.items() if value is not None}
