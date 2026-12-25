# Changelog

## 0.2.0 (2026-12-25)

- Knows the words that wallets and block explorers use for "no TRX for the fee", "out of energy", "too little bandwidth" and "revert", in English and partly in Russian. Before, these gave `UNKNOWN`.
- New code `WALLET_NO_FUNDS_FOR_FEE` for a wallet that stops before sending because it cannot pay the fee. It is a name of this library and not a code of the network.
- A deeply nested error in JSON text gives the same answer as the parsed object. Before, the text was read one level less deep.
- Knows the older text `contract validate error : account does not exist`, which names no address.

## 0.1.0 (2026-12-24)

First release.

- `explainTronError` and `decodeRevert` for JavaScript, TypeScript and Python, with one shared table and the same answers.
- `explainUsdtRevert` finds out why a USDT transfer reverts.
- Command for npm and Python.
- Facts read in java-tron 4.8.3, commit `d0c6f76fc811345e82d0567b61f4528156345ab5`.
