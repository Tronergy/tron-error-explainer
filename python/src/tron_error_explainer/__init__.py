"""Explains TRON errors in plain words. Works offline, no dependencies."""

from ._explain import explain_tron_error
from ._revert import decode_revert
from ._types import DecodedRevert, Explanation

__all__ = ["DecodedRevert", "Explanation", "decode_revert", "explain_tron_error"]
__version__ = "0.1.0"
