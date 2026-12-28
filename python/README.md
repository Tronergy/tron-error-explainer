# tron-error-explainer: what does this TRON error mean, and what do I do now?

English | [简体中文](https://github.com/Tronergy/tron-error-explainer/blob/main/README.zh-CN.md) | [Русский](https://github.com/Tronergy/tron-error-explainer/blob/main/README.ru.md)

`REVERT opcode executed`. `SIGERROR`. `DUP_TRANSACTION_ERROR`. `436f6e74726163742076616c6964617465206572726f72`. A TRON call or broadcast fails, and the node says no more than that.

This library takes what you got (a reply from the node, an exception, a hex message or plain text) and tells you:

- what it means and what usually causes it, with the decoded revert reason if the data holds one
- **if the transaction may still land**, so that you do not pay twice
- what to do next: send the same bytes again, check the status first, wait, or fix something

For `OUT_OF_ENERGY` on a USDT transfer, compare two numbers first. In December 2026 the transfer needs 64,285 energy if the recipient holds USDT and 130,285 if it holds none. A wallet without energy burns 6.4285 or 13.0285 TRX for that, plus up to 0.345 TRX for bandwidth. The `fee_limit` must cover the whole amount, also when the energy is rented. Your own transfer can be checked on a public node with `npx tron-usdt-fee RECIPIENT`.

It works offline with any client (TronWeb, tronpy, plain HTTP). No dependencies, no API key. For JavaScript, TypeScript and Python, and as a command.

```sh
npx tron-error-explainer '{"code":"DUP_TRANSACTION_ERROR","message":"5472616e73616374696f6e20616c7265616479206578697374732e"}'
```

```text
DUP_TRANSACTION_ERROR: Transaction already exists.

This node was sent the same transaction before. That does not prove that it accepted it.
The message says 'Transaction already exists.'. The node stores the txID before it checks the contract and the expiration, so a transaction that it refused gives this answer too.

May have landed  possible (this reply only, not earlier attempts or other nodes)
Next step        check_status_first
Source           https://github.com/tronprotocol/java-tron/blob/d0c6f76fc811345e82d0567b61f4528156345ab5/framework/src/main/java/org/tron/core/Wallet.java#L570-L578
```

## Install

```sh
# Node.js 20 or newer, ESM and CommonJS, types included
npm install tron-error-explainer

# Python 3.9 or newer
pip install tron-error-explainer
```

## Get the revert reason behind "REVERT opcode executed"

TronWeb throws only this text and drops the data that holds the reason. So ask the node yourself and pass the whole reply. This example runs as it is:

<!-- example: js -->
```js
import { explainTronError } from 'tron-error-explainer'

// Ask SunSwap for the price of 0 TRX, which reverts. A read-only call: nothing is signed or sent.
const word = (hex) => hex.padStart(64, '0')
const response = await fetch('https://tron-rpc.publicnode.com/wallet/triggerconstantcontract', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({
    owner_address: 'TNUC9Qb1rRpS5CbWLmNMxXBjyFoydXjWFR',
    contract_address: 'TKzxdSv2FZKQrEqkKVgp5DcwEXBEKMg2Ax',
    function_selector: 'getAmountsOut(uint256,address[])',
    parameter:
      word('0') + word('40') + word('2') +
      word('891cdb91d149f23b1a45d9c5ca78a88d0cb44c18') + // WTRX
      word('a614f803b6fd780986a42c78ec9c7f77e6ded13c'), // USDT
    visible: true,
  }),
})

const { code, reason, mayHaveLanded, nextStep } = explainTronError(await response.json())
console.log({ code, reason, mayHaveLanded, nextStep })
```

```text
{
  code: 'REVERT',
  reason: 'UniswapV2Library: INSUFFICIENT_INPUT_AMOUNT',
  mayHaveLanded: 'no',
  nextStep: 'fix_request'
}
```

The reply of the node to this call says `"result": {"result": true}`, although the call failed. The library looks at the message as well.

For a transaction that you already sent, pass the reply of `wallet/gettransactioninfobyid`. For a custom error such as `675cae38`, pass the ABI of the contract to get its name and values: `explainTronError(reply, { abi })`. For the ABI from `wallet/getcontract` that is `abi.entrys`.

## Decide what to do after a broadcast

```js
const reply = await tronWeb.trx.sendRawTransaction(signed)
const { code, reason, nextStep } = explainTronError(reply)

switch (nextStep) {
  case 'resend_same_bytes':
    break // send the same signed transaction again: same txID, so it cannot be paid twice
  case 'wait_and_retry':
    break // the same, but later
  case 'check_status_first':
    break // look up signed.txID with gettransactioninfobyid before anything else
  case 'fix_request':
    break // something must change first: read code and reason
}
```

An accepted broadcast gives `check_status_first` too, because accepted is not the same as confirmed.

`mayHaveLanded` is about **this one reply**. If you sent the same transaction before, or to another node, look up its txID first, whatever this reply says. No `nextStep` says "build a new transaction at once", because that is how people pay twice. Build a new transaction only after the old one has expired and its txID is still unknown.

## Why does my USDT transfer revert?

USDT on TRON reverts without any reason. This function finds it: it runs the transfer as a read-only call and then reads the state that the contract checks. It is the only function here that uses the network, and it talks only to the node you pass.

```js
import { explainUsdtRevert } from 'tron-error-explainer/usdt'

const { cause, details } = await explainUsdtRevert({
  node: 'https://tron-rpc.publicnode.com',
  from: 'TNUC9Qb1rRpS5CbWLmNMxXBjyFoydXjWFR',
  to: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
  amount: '99999999999999999', // smallest unit, 1 USDT is 1000000
})
console.log(cause) // balance_too_low
```

`cause` is `balance_too_low`, `sender_blacklisted`, `token_paused`, `allowance_too_low` (pass `spender` for `transferFrom`) or `not_found`. It names the first check that fails, in the order of the contract. `details` holds what the node answered. Use `headers` for an API key.

## Python

<!-- example: python -->
```python
from tron_error_explainer import decode_revert, explain_tron_error
from tron_error_explainer.usdt import explain_usdt_revert

result = explain_tron_error('{"code": "SERVER_BUSY", "message": "53657276657220627573792e"}')
print(result.code, result.reason, result.may_have_landed, result.next_step)

print(decode_revert("0x4e487b710000000000000000000000000000000000000000000000000000000000000011").reason)

usdt = explain_usdt_revert(
    node="https://tron-rpc.publicnode.com",
    sender="TNUC9Qb1rRpS5CbWLmNMxXBjyFoydXjWFR",
    to="TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t",
    amount=99999999999999999,
)
print(usdt.cause)
```

```text
SERVER_BUSY Server busy. no resend_same_bytes
Panic(0x11): arithmetic overflow or underflow
balance_too_low
```

`explain_tron_error` also takes exceptions, for example those of tronpy and requests. The command is `python -m tron_error_explainer '<JSON, hex or text>'`.

If `explain_usdt_revert` fails with `CERTIFICATE_VERIFY_FAILED` on a Mac, your Python has no root certificates yet. For Python from python.org, run `Install Certificates.command` in its folder under Applications.

## The errors in short

<!-- table -->
| Error | Meaning | May have landed | Next step |
| --- | --- | --- | --- |
| `SIGERROR` | The signature is not valid for this transaction. The node refused it. | no | `fix_request` |
| `CONTRACT_VALIDATE_ERROR` | The transaction cannot be valid in the present state of the chain. The node refused it. | no | `fix_request` |
| `CONTRACT_EXE_ERROR` | The node could not execute the contract when it checked the transaction, so it did not accept it. | no | `fix_request` |
| `BANDWITH_ERROR` | The sender cannot pay for the size of the transaction. The node refused it. | no | `fix_request` |
| `DUP_TRANSACTION_ERROR` | This node has seen the same transaction before. That is neither a success nor a failure. | possible | `check_status_first` |
| `TAPOS_ERROR` | The transaction names a reference block that this node does not have. The node refused it. | no | `check_status_first` |
| `TOO_BIG_TRANSACTION_ERROR` | The transaction is larger than the network allows. The node refused it. | no | `fix_request` |
| `TRANSACTION_EXPIRATION_ERROR` | The node refused the transaction because of its expiration time. | no | `check_status_first` |
| `SERVER_BUSY`, "Server busy." | The node has too many waiting transactions and did not look at this one. | no | `resend_same_bytes` |
| `SERVER_BUSY`, "Transaction was rejected locally." | The node did not take the transaction and did not pass it on. | no | `resend_same_bytes` |
| `NO_CONNECTION` | The node has no peers, so it did not take the transaction. | no | `resend_same_bytes` |
| `NOT_ENOUGH_EFFECTIVE_CONNECTION`, "Effective connection:..." | The node has too few peers, so it did not take the transaction. | no | `resend_same_bytes` |
| `NOT_ENOUGH_EFFECTIVE_CONNECTION`, "P2P broadcast failed." | The node took the transaction but could not pass it to any peer at that moment. | possible | `check_status_first` |
| `BLOCK_UNSOLIDIFIED` | The node sees too many blocks without final confirmation and takes no transactions now. | no | `wait_and_retry` |
| `OTHER_ERROR` | The node had an unexpected error. The reply does not say how far it got. | possible | `check_status_first` |
| `OUT_OF_ENERGY` | The call needed more energy than it was allowed to use. | yes, as a failure | `fix_request` |
| `REVERT` | The contract stopped the call and gave a reason. | yes, as a failure | `fix_request` |
<!-- /table -->

These are the codes of the network, spelled as the node spells them (`BANDWITH_ERROR` has no second D). The library also knows the messages behind them, all virtual machine errors, `wallet/getsignweight`, and HTTP 401, 403, 429 and 503.

Wallets and block explorers often use their own words. The library knows these, in English and partly in Russian:

| Message | Shown by | Code |
| --- | --- | --- |
| `Insufficient TRX to cover the transaction fee.` | Trezor Suite | `WALLET_NO_FUNDS_FOR_FEE` |
| `Insufficient TRX balance to cover network fees.` | Gem Wallet | `WALLET_NO_FUNDS_FOR_FEE` |
| `Not enough TRX for the network fee: ...` | KeepKey | `WALLET_NO_FUNDS_FOR_FEE` |
| `Not enough funds to cover the blockchain fee` | Tonkeeper | `WALLET_NO_FUNDS_FOR_FEE` |
| `The Bandwidth (BW) of your address is not enough to complete a tx. ...` | Trustee | `BANDWITH_ERROR` |
| `The account is out of Energy, or the contract's fee limit has been exceeded.` | TronLink | `OUT_OF_ENERGY` |
| `FAILED - OUT OF ENERGY`, `FAIL-NOT ENOUGH ENERGY FOR '...` | block explorer | `OUT_OF_ENERGY` |
| `FAIL-TRANSACTION REVERT` | block explorer | `REVERT` |

`WALLET_NO_FUNDS_FOR_FEE` is a name of this library and not a code of the network: the wallet stopped before sending. Wallets change their texts, and a text that is not in the table gives `UNKNOWN`.

The full table with a source link for each row is [errors.json](https://github.com/Tronergy/tron-error-explainer/blob/main/errors.json).

## Reference

| JavaScript | Python |
| --- | --- |
| `explainTronError(input, { abi? })` | `explain_tron_error(value, abi=None)` |
| `decodeRevert(hex, { abi? })` | `decode_revert(hex, abi=None)` |
| `explainUsdtRevert({ node, from, to, amount, spender?, headers? })` | `explain_usdt_revert(node=, sender=, to=, amount=, spender=None, headers=None)` |

- An explanation has `code`, `reason`, `meaning`, `cause`, `mayHaveLanded` (`no`, `possible`, `yes`), `nextStep` and `source`. Python uses `may_have_landed` and `next_step`, and `to_dict()` gives the JavaScript names.
- `decodeRevert` returns `kind` (`error_string`, `panic`, `custom`, `empty`, `unknown`) with `reason`, `selector` and `args`. In `args`, integers are decimal strings and addresses are TRON hex (`41...`).
- The first two functions never throw and never use the network. An input that is not in the table gives `UNKNOWN`, `possible` and `check_status_first`. There is no guessing.
- The command reads an argument or standard input. `--json` prints JSON.

## Limits

- The facts about broadcasts come from the source code of java-tron 4.8.3. Another version, or a service in front of the node, can answer differently.
- `mayHaveLanded: 'yes'` means that the node has the transaction in a block. The last blocks are not final yet.
- `UNKNOWN` is also a value of the network itself. In that case `meaning` says so.
- A bare hex string can be call data and not an error. The library cannot always tell, and says "if this data comes from a revert".
- One input is one reply. Do not pass a log that holds several attempts: the answer is then about one of them only.
- Codes must be names, not the numbers that some gRPC clients print.
- `explainUsdtRevert` works for USDT on mainnet only. The state can change between its calls.

## How it is tested

The JavaScript and the Python version read the same table and must give the same answers to the same [test file](https://github.com/Tronergy/tron-error-explainer/blob/main/test/vectors.json). It holds real answers recorded from public nodes on 24 December 2026, each with its node, date and txID. Answers that cannot be recorded without a broadcast are built from the java-tron source and marked `constructed`. So are the messages of wallets, which come from their public source code or from public reports. A test reads the protocol files of java-tron and fails if a code has no row in the table.

## See also

- [Errors](https://developers.tron.network/docs/errors) and [smart contract errors](https://developers.tron.network/docs/smart-contract-errors) in the TRON docs
- [tviem](https://github.com/tronweb3/tviem), a TypeScript client for TRON that decodes reverts itself. If you use it, you need this library less.
- [TRON error codes: cause and fix](https://docs.tronergy.io/docs/guides/tron-errors), our guide with more background

## Related tools

- [tron-usdt-fee](https://github.com/Tronergy/tron-usdt-fee): what one USDT transfer will cost, for Node.js, Python and Go
- [tron-tx-verdict](https://github.com/Tronergy/tron-tx-verdict): is a sent transaction final, and is it safe to pay again
- [tron-mock-node](https://github.com/Tronergy/tron-mock-node): a mock TRON node for tests of timeouts, lost and failed payments
- [tron-permissions](https://github.com/Tronergy/tron-permissions): read, build and check multisig permissions

## Who makes this

Made by [Tronergy](https://tronergy.io), a service that rents TRON energy. The library is not an official TRON or Tether project. It does not need us, does not call our servers and does not track you.

Does renting energy help with your error? Sellers offer it in sizes of 65,000 and 131,000, one for each kind of USDT transfer. It helps with `OUT_OF_ENERGY` when the cause is too little energy or TRX. It does not help when `fee_limit` is too low, and never with a revert. [What to check after a failed USDT transfer](https://tronergy.io/usdt-trc20-transfer-failed).

MIT licence.
