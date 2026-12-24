import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import test from 'node:test'
import { explainUsdtRevert } from 'tron-error-explainer/usdt'

const cases = JSON.parse(readFileSync(new URL('usdt-calls.json', import.meta.url), 'utf8'))
const FROM = 'TNUC9Qb1rRpS5CbWLmNMxXBjyFoydXjWFR'

/** Answers like a node, and closes when the work is done. */
async function withNode(answer, work) {
  const seen = []
  const server = createServer((request, response) => {
    let body = ''
    request.on('data', (chunk) => (body += chunk)).on('end', () => {
      seen.push({ path: request.url, headers: request.headers, body: JSON.parse(body) })
      const { status = 200, text, headers } = answer(JSON.parse(body), seen.length - 1)
      response.writeHead(status, headers).end(text)
    })
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  try {
    return await work(`http://127.0.0.1:${server.address().port}`, seen)
  } finally {
    server.close()
  }
}

for (const { name, origin, transfer, expected, calls } of cases) {
  test(`${origin}: ${name}`, async () => {
    const replay = (body, index) => {
      assert.deepEqual(body, calls[index]?.request)
      return { status: calls[index].status ?? 200, text: JSON.stringify(calls[index].response) }
    }
    await withNode(replay, async (node, seen) => {
      assert.deepEqual(await explainUsdtRevert({ node: `${node}/`, ...transfer }), expected)
      assert.equal(seen.length, calls.length)
      assert.ok(seen.every((request) => request.path === '/wallet/triggerconstantcontract'))
    })
  })
}

test('sends the extra headers', async () => {
  await withNode(() => ({ text: JSON.stringify(cases[3].calls[0].response) }), async (node, seen) => {
    await explainUsdtRevert({ node, from: FROM, to: FROM, amount: 1n, headers: { 'TRON-PRO-API-KEY': 'test' } })
    assert.equal(seen[0].headers['tron-pro-api-key'], 'test')
  })
})

test('a node that gives no answer is an error, not a cause', async () => {
  const transfer = { from: FROM, to: FROM, amount: 1 }
  const answers = [
    [{ status: 429, text: '{"Error":"request credit rate exceeded"}' }, /HTTP 429, HTTP_429/],
    [{ text: '<html>' }, /HTTP 200, UNKNOWN/],
    [{ text: '{}' }, /UNKNOWN/],
    [{ text: '{"result":{"result":true},"constant_result":[""]}' }, /SUCCESS/],
    [{ text: '{"result":{"code":"CONTRACT_VALIDATE_ERROR","message":"Smart contract is not exist."}}' }, /Smart contract is not exist/],
  ]
  for (const [answer, message] of answers) {
    await withNode(() => answer, (node) => assert.rejects(explainUsdtRevert({ node, ...transfer }), message))
  }
  const [simulation] = cases[0].calls
  const failLater = (_, index) => (index === 0 ? { text: JSON.stringify(simulation.response) } : { status: 503, text: '' })
  await withNode(failLater, (node) => assert.rejects(explainUsdtRevert({ node, ...transfer }), /paused\(\).*503/))
})

test('wrong arguments are refused before any call', async () => {
  const good = { node: 'http://127.0.0.1:1', from: FROM, to: FROM, amount: '1' }
  for (const wrong of [{ from: 'TNUC9Qb1rRpS5CbWLmNMxXBjyFoydXjWFr' }, { to: '0x00' }, { spender: '' }, { amount: '1.5' }, { amount: -1 }, { amount: 2 ** 60 }, { amount: '' }, { amount: 1n << 256n }]) {
    await assert.rejects(explainUsdtRevert({ ...good, ...wrong }), TypeError)
  }
})

test('does not follow a redirect, so the headers stay with the node', async () => {
  const transfer = { from: FROM, to: FROM, amount: 1, headers: { 'TRON-PRO-API-KEY': 'test' } }
  await withNode(() => ({ text: '{}' }), async (other, seenByOther) => {
    for (const status of [302, 307]) {
      await withNode(() => ({ status, text: '', headers: { location: other } }), (node) =>
        assert.rejects(explainUsdtRevert({ node, ...transfer }), new RegExp(`HTTP ${status}`)),
      )
    }
    assert.equal(seenByOther.length, 0)
  })
})
