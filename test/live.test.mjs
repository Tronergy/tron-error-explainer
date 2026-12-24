// Read-only calls to a public node. Off by default: run with LIVE=1, and TRON_NODE for another node.
import assert from 'node:assert/strict'
import { setTimeout as sleep } from 'node:timers/promises'
import test from 'node:test'
import { explainTronError } from 'tron-error-explainer'
import { explainUsdtRevert } from 'tron-error-explainer/usdt'

const node = process.env.TRON_NODE ?? 'https://tron-rpc.publicnode.com'
const options = { skip: process.env.LIVE ? false : 'set LIVE=1 to run' }
const HOLDER = 'TNUC9Qb1rRpS5CbWLmNMxXBjyFoydXjWFR'
const USDT = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t'
const post = async (path, body) => {
  await sleep(600)
  const response = await fetch(node + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  return response.json()
}

test('live: custom error of a real transaction', options, async () => {
  const value = 'ea1d8eb17a7cd48202f21b7336f2eb80f9f6337fe826977eeaa4975531639aa8'
  const result = explainTronError(await post('/wallet/gettransactioninfobyid', { value }))
  assert.deepEqual([result.code, result.reason, result.mayHaveLanded], ['REVERT', 'custom error 675cae38', 'yes'])
})

test('live: SunSwap revert reason', options, async () => {
  const word = (value) => value.padStart(64, '0')
  const parameter = [word('0'), word('40'), word('2'), word('891cdb91d149f23b1a45d9c5ca78a88d0cb44c18'), word('a614f803b6fd780986a42c78ec9c7f77e6ded13c')].join('')
  const result = explainTronError(
    await post('/wallet/triggerconstantcontract', {
      owner_address: HOLDER,
      contract_address: 'TKzxdSv2FZKQrEqkKVgp5DcwEXBEKMg2Ax',
      function_selector: 'getAmountsOut(uint256,address[])',
      parameter,
      visible: true,
    }),
  )
  assert.deepEqual([result.reason, result.mayHaveLanded], ['UniswapV2Library: INSUFFICIENT_INPUT_AMOUNT', 'no'])
})

test('live: USDT balance too low', options, async () => {
  await sleep(600)
  const result = await explainUsdtRevert({ node, from: HOLDER, to: USDT, amount: '99999999999999999' })
  assert.equal(result.cause, 'balance_too_low')
})
