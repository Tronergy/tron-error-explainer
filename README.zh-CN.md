# tron-error-explainer：这个 TRON 报错是什么意思，接下来怎么办？

[English](README.md) | 简体中文 | [Русский](README.ru.md)

`REVERT opcode executed`、`SIGERROR`、`DUP_TRANSACTION_ERROR`、`436f6e74726163742076616c6964617465206572726f72`。合约调用或广播失败时，TRON 节点往往只给出这些。

把你拿到的内容（节点响应、异常、十六进制消息或纯文本）交给这个库，它会告诉你：

- 报错的含义和常见原因；如果数据里有 revert 原因，会一并解码
- **这笔交易是否仍可能上链**，避免重复付款
- 下一步该做什么：重新发送同一份签名数据、先查状态、等待，还是先修正问题

USDT 转账遇到 `OUT_OF_ENERGY` 时，先比较两个数字。2026 年 12 月，接收地址已有 USDT 时需要 64,285 能量，没有 USDT 时需要 130,285 能量。没有能量的钱包会为此燃烧 6.4285 或 13.0285 TRX，带宽最多再燃烧 0.345 TRX。`fee_limit` 必须覆盖全部能量，即使能量是租来的也一样。可以用 `npx tron-usdt-fee 接收地址` 在公共节点上检查你的这笔转账。

本库可离线使用，适用于任何客户端（TronWeb、tronpy、直接 HTTP 请求）。没有依赖，不需要 API 密钥。支持 JavaScript、TypeScript 和 Python，也可以当命令行工具使用。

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

工具的输出是英文。上面这段的意思是：这个节点收到过同一笔交易，但这不能证明它接受了交易，所以要先查状态。

## 安装

```sh
# Node.js 20 或更新版本，支持 ESM 和 CommonJS，自带类型
npm install tron-error-explainer

# Python 3.9 或更新版本
pip install tron-error-explainer
```

## 找出 “REVERT opcode executed” 背后的原因

TronWeb 只抛出这句话，包含原因的数据被丢掉了。所以要自己请求节点，再把完整响应传进来。下面的例子可以直接运行：

```js
import { explainTronError } from 'tron-error-explainer'

// 向 SunSwap 询问 0 TRX 的价格，这个调用会 revert。只读调用，不签名，也不发送。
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

这个调用明明失败了，节点的响应里却写着 `"result": {"result": true}`。所以本库还会检查 `message`。

已经发出的交易，请传入 `wallet/gettransactioninfobyid` 的响应。遇到 `675cae38` 这样的自定义错误，传入合约 ABI 就能得到错误名和参数：`explainTronError(reply, { abi })`。使用 `wallet/getcontract` 返回的 ABI 时，传 `abi.entrys`。

## 广播之后该怎么做

```js
const reply = await tronWeb.trx.sendRawTransaction(signed)
const { code, reason, nextStep } = explainTronError(reply)

switch (nextStep) {
  case 'resend_same_bytes':
    break // 重新发送同一笔已签名的交易：txID 不变，所以不会付两次
  case 'wait_and_retry':
    break // 同上，但要等一会儿
  case 'check_status_first':
    break // 先用 gettransactioninfobyid 查 signed.txID，再做别的
  case 'fix_request':
    break // 必须先修正问题：看 code 和 reason
}
```

广播被接受时也会得到 `check_status_first`，因为“已接受”不等于“已确认”。

`mayHaveLanded` 只针对**这一次响应**。如果之前发送过同一笔交易，或者发给过别的节点，不管这次响应怎么说，都要先查 txID。任何 `nextStep` 都不会让你“马上构造一笔新交易”，因为重复付款就是这样发生的。只有旧交易已经过期，而且它的 txID 仍然查不到，才可以构造新交易。

## 我的 USDT 转账为什么 revert？

TRON 上的 USDT 合约 revert 时不给任何原因。下面这个函数会把原因找出来：先用只读调用模拟转账，再读取合约所检查的状态。只有这个函数会访问网络，而且只访问你传入的节点。

```js
import { explainUsdtRevert } from 'tron-error-explainer/usdt'

const { cause, details } = await explainUsdtRevert({
  node: 'https://tron-rpc.publicnode.com',
  from: 'TNUC9Qb1rRpS5CbWLmNMxXBjyFoydXjWFR',
  to: 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t',
  amount: '99999999999999999', // 最小单位，1 USDT 等于 1000000
})
console.log(cause) // balance_too_low
```

| `cause` | 含义 |
| --- | --- |
| `balance_too_low` | 发送地址的 USDT 余额不足 |
| `sender_blacklisted` | 发送地址在 USDT 合约的黑名单里 |
| `token_paused` | USDT 合约已暂停转账 |
| `allowance_too_low` | 授权额度不足（查 `transferFrom` 时要传 `spender`） |
| `not_found` | 没有找到原因 |

它按合约的检查顺序，返回第一个没有通过的条件。`details` 是节点返回的数据。需要 API 密钥时用 `headers` 传入。

## Python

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

`explain_tron_error` 也接受异常对象，例如 tronpy 和 requests 抛出的异常。命令行用法是 `python -m tron_error_explainer '<JSON、十六进制或文本>'`。

如果在 Mac 上运行 `explain_usdt_revert` 时出现 `CERTIFICATE_VERIFY_FAILED`，说明你的 Python 还没有根证书。如果 Python 来自 python.org，请打开“应用程序”里的 Python 文件夹，运行 `Install Certificates.command`。

## 报错速查

| 报错 | 含义 | 可能已上链 | 下一步 |
| --- | --- | --- | --- |
| `SIGERROR` | 签名对这笔交易无效，节点拒绝 | `no` | `fix_request` |
| `CONTRACT_VALIDATE_ERROR` | 按链上当前状态，这笔交易无效，节点拒绝 | `no` | `fix_request` |
| `CONTRACT_EXE_ERROR` | 节点检查交易时无法执行合约，没有接受 | `no` | `fix_request` |
| `BANDWITH_ERROR` | 发送地址付不起这笔交易的带宽，节点拒绝 | `no` | `fix_request` |
| `DUP_TRANSACTION_ERROR` | 这个节点见过同一笔交易。既不代表成功，也不代表失败 | `possible` | `check_status_first` |
| `TAPOS_ERROR` | 交易引用的区块在这个节点上不存在，节点拒绝 | `no` | `check_status_first` |
| `TOO_BIG_TRANSACTION_ERROR` | 交易超过网络允许的大小，节点拒绝 | `no` | `fix_request` |
| `TRANSACTION_EXPIRATION_ERROR` | 交易的过期时间不符合要求，节点拒绝 | `no` | `check_status_first` |
| `SERVER_BUSY`，“Server busy.” | 节点排队的交易太多，没有处理这一笔 | `no` | `resend_same_bytes` |
| `SERVER_BUSY`，“Transaction was rejected locally.” | 节点没有接收，也没有转发 | `no` | `resend_same_bytes` |
| `NO_CONNECTION` | 节点没有连接任何对等节点，没有接收 | `no` | `resend_same_bytes` |
| `NOT_ENOUGH_EFFECTIVE_CONNECTION`，“Effective connection:...” | 节点的对等节点太少，没有接收 | `no` | `resend_same_bytes` |
| `NOT_ENOUGH_EFFECTIVE_CONNECTION`，“P2P broadcast failed.” | 节点接收了，但当时没能转发给任何对等节点 | `possible` | `check_status_first` |
| `BLOCK_UNSOLIDIFIED` | 未固化的区块太多，节点暂时不接收交易 | `no` | `wait_and_retry` |
| `OTHER_ERROR` | 节点出现意外错误，从响应看不出处理到哪一步 | `possible` | `check_status_first` |
| `OUT_OF_ENERGY` | 调用需要的能量超过允许使用的数量 | `yes`，但执行失败 | `fix_request` |
| `REVERT` | 合约中止了调用，并给出原因 | `yes`，但执行失败 | `fix_request` |

这些是网络本身的错误码，拼写与节点一致（`BANDWITH_ERROR` 确实少一个 D）。本库还能识别这些错误码附带的消息、全部虚拟机错误、`wallet/getsignweight` 的结果，以及 HTTP 401、403、429 和 503。

钱包和区块浏览器常用自己的说法，例如 TronLink 的 `The account is out of Energy, or the contract's fee limit has been exceeded.`，或区块浏览器的 `FAILED - OUT OF ENERGY`。从 0.2.0 版起（PyPI 已提供；2026 年 12 月 28 日 npm 上仍是 0.1.0 版），本库能识别其中一部分英文和俄文提示，**目前不识别中文提示**。完整列表见[英文版](README.md#the-errors-in-short)，每一条的源码链接见 [errors.json](errors.json)。

## 接口

| JavaScript | Python |
| --- | --- |
| `explainTronError(input, { abi? })` | `explain_tron_error(value, abi=None)` |
| `decodeRevert(hex, { abi? })` | `decode_revert(hex, abi=None)` |
| `explainUsdtRevert({ node, from, to, amount, spender?, headers? })` | `explain_usdt_revert(node=, sender=, to=, amount=, spender=None, headers=None)` |

- 解释结果包含 `code`、`reason`、`meaning`、`cause`、`mayHaveLanded`（`no`、`possible`、`yes`）、`nextStep` 和 `source`。Python 使用 `may_have_landed` 和 `next_step`，`to_dict()` 返回与 JavaScript 相同的字段名。
- `decodeRevert` 返回 `kind`（`error_string`、`panic`、`custom`、`empty`、`unknown`）以及 `reason`、`selector` 和 `args`。`args` 里的整数是十进制字符串，地址是 TRON 十六进制格式（`41...`）。
- 前两个函数不会抛出异常，也不访问网络。表里没有的输入会得到 `UNKNOWN`、`possible` 和 `check_status_first`，不会猜测。
- 命令行工具从参数或标准输入读取内容，加 `--json` 输出 JSON。

## 限制

- 关于广播的结论来自 java-tron 4.8.3 的源码。其他版本，或节点前面的代理服务，响应可能不同。
- `mayHaveLanded: 'yes'` 表示节点已经在区块里看到这笔交易。最新的区块还没有最终确认。
- `UNKNOWN` 也是网络自身的一个值，这种情况会在 `meaning` 里说明。
- 单独一段十六进制可能是调用数据，不一定是错误。本库无法总是分辨。
- 一次只传一个响应。不要传入包含多次尝试的日志，否则结果只针对其中一次。
- 错误码要用名称，不能用某些 gRPC 客户端打印的数字。
- `explainUsdtRevert` 只支持主网上的 USDT。在它的几次调用之间，链上状态可能改变。

JavaScript 和 Python 版本读取同一张表，对同一份[测试文件](test/vectors.json)必须给出相同的结果。测试方法见[英文版](README.md#how-it-is-tested)。

## 相关工具

- [tron-usdt-fee](https://github.com/Tronergy/tron-usdt-fee/blob/main/README.zh-CN.md)：一笔 USDT 转账要花多少手续费，支持 Node.js、Python 和 Go
- [tron-tx-verdict](https://github.com/Tronergy/tron-tx-verdict/blob/main/README.zh-CN.md)：已发出的交易是否最终确认，能不能安全地重新付款
- [tron-mock-node](https://github.com/Tronergy/tron-mock-node)：模拟 TRON 节点，用来测试超时、交易丢失和付款失败（英文）
- [tron-permissions](https://github.com/Tronergy/tron-permissions)：读取、生成和检查多签权限（英文）

## 开发者

由 [Tronergy](https://tronergy.io/zh/) 开发，我们提供 TRON 能量租用服务。本库不是 TRON 或 Tether 的官方项目。它不依赖我们的服务，不访问我们的服务器，也不跟踪用户。

租用能量能解决你的报错吗？如果 `OUT_OF_ENERGY` 的原因是能量或 TRX 不够，可以：能量按 65,000 和 131,000 两档出售，分别对应两种 USDT 转账。如果是 `fee_limit` 太低，租用能量没有用；revert 也不是能量能解决的。参见 [USDT 转账失败后检查什么](https://tronergy.io/zh/usdt-trc20-transfer-failed)。

MIT 许可证。本页译自[英文版](README.md)，如有出入，以英文版为准。
