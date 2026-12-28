# tron-error-explainer: что означает ошибка TRON и что делать

[English](README.md) | [简体中文](README.zh-CN.md) | Русский

`REVERT opcode executed`. `SIGERROR`. `DUP_TRANSACTION_ERROR`. `436f6e74726163742076616c6964617465206572726f72`. Вызов контракта или отправка транзакции не удались, и больше узел TRON ничего не сказал.

Передайте библиотеке то, что получили: ответ узла, исключение, сообщение в hex или обычный текст. Она скажет:

- что это значит и какая причина обычно за этим стоит; если в данных есть причина revert, она будет расшифрована
- **может ли транзакция всё-таки попасть в блок**, чтобы вы не заплатили дважды
- что делать дальше: отправить те же байты ещё раз, сначала проверить статус, подождать или что-то исправить

Если перевод USDT упал с `OUT_OF_ENERGY`, сначала сравните два числа. В декабре 2026 года он тратит 64 285 энергии, если у получателя есть USDT, и 130 285, если нет. Кошелёк без энергии сжигает за это 6,4285 или 13,0285 TRX, плюс до 0,345 TRX за bandwidth (трафик сети). `fee_limit` должен покрывать всю энергию, даже если она арендована. Свой перевод можно проверить на публичном узле командой `npx tron-usdt-fee АДРЕС_ПОЛУЧАТЕЛЯ`.

Библиотека работает без сети и с любым клиентом: TronWeb, tronpy, обычный HTTP. Зависимостей нет, API-ключ не нужен. Есть версии для JavaScript, TypeScript и Python и команда для терминала.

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

Вывод на английском. Здесь сказано: этот узел уже видел такую транзакцию, но это не доказывает, что он её принял. Сначала проверьте её статус.

## Установка

```sh
# Node.js 20 или новее, ESM и CommonJS, типы внутри
npm install tron-error-explainer

# Python 3.9 или новее
pip install tron-error-explainer
```

## Узнать причину за «REVERT opcode executed»

TronWeb выбрасывает только этот текст, а данные с причиной теряет. Поэтому спросите узел сами и передайте весь ответ. Пример работает как есть: он запрашивает у SunSwap цену за 0 TRX, и вызов падает. Это чтение, ничего не подписывается и не отправляется.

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

В ответе узла на этот вызов стоит `"result": {"result": true}`, хотя вызов не удался. Библиотека смотрит и на сообщение.

Для уже отправленной транзакции передайте ответ `wallet/gettransactioninfobyid`. Для собственной ошибки контракта, например `675cae38`, передайте ABI: `explainTronError(reply, { abi })`. Если ABI получен через `wallet/getcontract`, это поле `abi.entrys`.

## Решить, что делать после отправки

```js
const reply = await tronWeb.trx.sendRawTransaction(signed)
const { code, reason, nextStep } = explainTronError(reply)

switch (nextStep) {
  case 'resend_same_bytes':
    break // отправить ту же подписанную транзакцию: txID тот же, дважды она не оплатится
  case 'wait_and_retry':
    break // то же самое, но позже
  case 'check_status_first':
    break // сначала найти signed.txID через gettransactioninfobyid
  case 'fix_request':
    break // сначала что-то исправить: прочитайте code и reason
}
```

Принятая отправка тоже даёт `check_status_first`: принята ещё не значит подтверждена.

`mayHaveLanded` говорит только **об этом одном ответе**. Если вы уже отправляли транзакцию раньше или на другой узел, сначала найдите её txID. Совета «сразу собрать новую транзакцию» нет ни в одном `nextStep`, потому что так и платят дважды. Собирайте новую, только когда срок старой истёк, а её txID по-прежнему неизвестен сети.

## Почему перевод USDT падает с revert

Контракт USDT в сети TRON не сообщает причину. Эта функция её находит: выполняет перевод как чтение, а затем читает состояние, которое проверяет контракт. Это единственная функция, которой нужна сеть, и обращается она только к указанному вами узлу.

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

`cause` принимает значения:

- `balance_too_low`: у отправителя мало USDT
- `sender_blacklisted`: адрес отправителя в чёрном списке контракта
- `token_paused`: переводы токена приостановлены
- `allowance_too_low`: не хватает разрешения (для `transferFrom` передайте `spender`)
- `not_found`: причина не найдена

Называется первая проверка, которая не прошла, в том порядке, в каком их делает контракт. В `details` лежит ответ узла. API-ключ передаётся через `headers`.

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

`explain_tron_error` принимает и исключения, например из tronpy и requests. Команда: `python -m tron_error_explainer '<JSON, hex или текст>'`.

Если на Mac `explain_usdt_revert` падает с `CERTIFICATE_VERIFY_FAILED`, у вашего Python ещё нет корневых сертификатов. Для Python с python.org запустите `Install Certificates.command` в его папке в «Программах».

## Ошибки TRON коротко

| Ошибка | Что значит | Могла попасть в блок | Дальше |
| --- | --- | --- | --- |
| `SIGERROR` | Подпись не подходит к этой транзакции. Узел отказал | нет | `fix_request` |
| `CONTRACT_VALIDATE_ERROR` | При нынешнем состоянии сети транзакция недействительна. Узел отказал | нет | `fix_request` |
| `CONTRACT_EXE_ERROR` | При проверке узел не смог выполнить контракт и не принял транзакцию | нет | `fix_request` |
| `BANDWITH_ERROR` | Отправителю нечем оплатить размер транзакции. Узел отказал | нет | `fix_request` |
| `DUP_TRANSACTION_ERROR` | Этот узел уже видел такую транзакцию. Это ни успех, ни неудача | возможно | `check_status_first` |
| `TAPOS_ERROR` | Опорного блока из транзакции у этого узла нет. Узел отказал | нет | `check_status_first` |
| `TOO_BIG_TRANSACTION_ERROR` | Транзакция больше, чем разрешает сеть. Узел отказал | нет | `fix_request` |
| `TRANSACTION_EXPIRATION_ERROR` | Узел отказал из-за срока действия транзакции | нет | `check_status_first` |
| `SERVER_BUSY`, «Server busy.» | У узла слишком длинная очередь, эту транзакцию он не смотрел | нет | `resend_same_bytes` |
| `SERVER_BUSY`, «Transaction was rejected locally.» | Узел не взял транзакцию и никому её не передал | нет | `resend_same_bytes` |
| `NO_CONNECTION` | Узел ни с кем не соединён и транзакцию не взял | нет | `resend_same_bytes` |
| `NOT_ENOUGH_EFFECTIVE_CONNECTION`, «Effective connection:...» | У узла мало соединений, транзакцию он не взял | нет | `resend_same_bytes` |
| `NOT_ENOUGH_EFFECTIVE_CONNECTION`, «P2P broadcast failed.» | Узел взял транзакцию, но в тот момент не смог никому передать | возможно | `check_status_first` |
| `BLOCK_UNSOLIDIFIED` | Слишком много блоков без окончательного подтверждения, узел пока не принимает транзакции | нет | `wait_and_retry` |
| `OTHER_ERROR` | Неожиданная ошибка узла. По ответу не понять, как далеко он дошёл | возможно | `check_status_first` |
| `OUT_OF_ENERGY` | Вызову понадобилось больше энергии, чем ему разрешено | да, как неудачная | `fix_request` |
| `REVERT` | Контракт остановил вызов и назвал причину | да, как неудачная | `fix_request` |

Это коды самой сети, написанные так же, как их пишет узел (в `BANDWITH_ERROR` действительно нет второй D). Библиотека знает и сообщения за ними, все ошибки виртуальной машины, ответы `wallet/getsignweight` и HTTP 401, 403, 429 и 503.

## «Недостаточно TRX» и другие сообщения кошельков

Кошельки часто пишут своими словами. Начиная с версии 0.2.0 библиотека узнаёт и эти русские тексты:

| Сообщение | Код |
| --- | --- |
| «Недостаточно TRX для покрытия комиссии за транзакцию» | `WALLET_NO_FUNDS_FOR_FEE` |
| «Недостаточно TRX для оплаты комиссии сети» | `WALLET_NO_FUNDS_FOR_FEE` |
| «Недостаточно TRX для сетевой комиссии» | `WALLET_NO_FUNDS_FOR_FEE` |
| «Недостаточно средств для оплаты комиссии блокчейна» | `WALLET_NO_FUNDS_FOR_FEE` |
| «Пропускной способности (ПС) вашего адреса недостаточно» | `BANDWITH_ERROR` |

`WALLET_NO_FUNDS_FOR_FEE` — имя из этой библиотеки, а не код сети. Оно значит, что кошелёк остановился до отправки: USDT на месте, в сеть ничего не ушло. Отправителю не хватает TRX на комиссию или энергии и bandwidth вместо них.

Версия 0.2.0 есть в PyPI. В npm на 28 декабря 2026 года лежит 0.1.0, она этих текстов ещё не знает. Кошельки меняют формулировки, и незнакомый текст даёт `UNKNOWN`. Английские сообщения перечислены в [английской версии](README.md#the-errors-in-short), полная таблица со ссылкой на источник для каждой строки лежит в [errors.json](errors.json).

## Справка

| JavaScript | Python |
| --- | --- |
| `explainTronError(input, { abi? })` | `explain_tron_error(value, abi=None)` |
| `decodeRevert(hex, { abi? })` | `decode_revert(hex, abi=None)` |
| `explainUsdtRevert({ node, from, to, amount, spender?, headers? })` | `explain_usdt_revert(node=, sender=, to=, amount=, spender=None, headers=None)` |

- В объяснении есть поля `code`, `reason`, `meaning`, `cause`, `mayHaveLanded` (`no`, `possible`, `yes`), `nextStep` и `source`. В Python это `may_have_landed` и `next_step`, а `to_dict()` возвращает имена как в JavaScript.
- `decodeRevert` возвращает `kind` (`error_string`, `panic`, `custom`, `empty`, `unknown`), `reason`, `selector` и `args`. Целые числа в `args` записаны десятичной строкой, адреса в hex-формате TRON (`41...`).
- Первые две функции не выбрасывают исключений и не обращаются к сети. Если текста нет в таблице, ответ будет `UNKNOWN`, `possible` и `check_status_first`. Догадок нет.
- Команда читает аргумент или стандартный ввод. С ключом `--json` выводит JSON.

## Ограничения

- Сведения об отправке взяты из исходного кода java-tron 4.8.3. Другая версия или сервис перед узлом могут отвечать иначе.
- `mayHaveLanded: 'yes'` значит, что узел видит транзакцию в блоке. Последние блоки ещё не окончательны.
- Один вызов — один ответ узла. Не передавайте лог с несколькими попытками.
- Коды должны быть именами, а не числами, которые печатают некоторые клиенты gRPC.
- `explainUsdtRevert` работает только с USDT в основной сети. Между её запросами состояние может измениться.

Версии для JavaScript и Python читают одну таблицу и обязаны одинаково отвечать на один [файл тестов](test/vectors.json). Подробнее в [английской версии](README.md#how-it-is-tested).

## Другие наши инструменты

- [tron-usdt-fee](https://github.com/Tronergy/tron-usdt-fee/blob/main/README.ru.md): сколько будет стоить один перевод USDT, для Node.js, Python и Go
- [tron-tx-verdict](https://github.com/Tronergy/tron-tx-verdict/blob/main/README.ru.md): окончательна ли отправленная транзакция и можно ли платить ещё раз
- [tron-mock-node](https://github.com/Tronergy/tron-mock-node) и [tron-permissions](https://github.com/Tronergy/tron-permissions): имитация узла для тестов и права мультиподписи (на английском)

## Кто это делает

Библиотеку делает [Tronergy](https://tronergy.io/ru/), сервис аренды энергии TRON. Это не официальный проект TRON или Tether. Библиотека работает без нас, не обращается к нашим серверам и не следит за вами.

Поможет ли аренда энергии при вашей ошибке? При `OUT_OF_ENERGY` поможет, если не хватило энергии или TRX. Если слишком мал `fee_limit`, не поможет. При revert не поможет никогда. Что проверить дальше: [перевод USDT не прошёл, а TRX списали](https://tronergy.io/ru/usdt-trc20-transfer-failed).

Лицензия MIT. Если перевод расходится с [английской версией](README.md), верна английская.
