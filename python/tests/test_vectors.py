import json
from pathlib import Path

import pytest

from tron_error_explainer import decode_revert, explain_tron_error
from tron_error_explainer._keccak import selector_of

ROOT = Path(__file__).parents[2]
VECTORS = json.loads((ROOT / "test/vectors.json").read_text(encoding="utf-8"))
ROWS = {row["id"]: row for row in json.loads((ROOT / "errors.json").read_text(encoding="utf-8"))["rows"]}


@pytest.mark.parametrize("vector", VECTORS["explain"], ids=lambda vector: vector["name"])
def test_explain(vector):
    want = vector["expected"]
    row = ROWS[want["row"]]
    expected = {key: row[key] for key in ("code", "meaning", "cause", "source")}
    expected.update({key: want[key] for key in ("reason", "mayHaveLanded", "nextStep") if key in want})
    value, abi = vector["input"], vector.get("abi")
    assert explain_tron_error(value, abi).to_dict() == expected
    if isinstance(value, (dict, list)):
        assert explain_tron_error(json.dumps(value), abi).to_dict() == expected


@pytest.mark.parametrize("vector", VECTORS["decode"], ids=lambda vector: vector["name"])
def test_decode(vector):
    assert decode_revert(vector["input"], vector.get("abi")).to_dict() == vector["expected"]


def test_selectors_match_ethers():
    for signature, selector in VECTORS["selectors"].items():
        assert selector_of(signature) == selector
