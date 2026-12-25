import assert from 'node:assert/strict'
import test from 'node:test'
import fc from 'fast-check'
import { decodeRevert, explainTronError } from 'tron-error-explainer'
import { selectorOf } from '../dist/esm/keccak.js'

const LANDED = ['no', 'possible', 'yes']
const STEPS = ['resend_same_bytes', 'check_status_first', 'fix_request', 'wait_and_retry', 'none']
const KINDS = ['error_string', 'panic', 'custom', 'empty', 'unknown']

function assertValid(result) {
  for (const key of ['code', 'meaning', 'cause', 'source']) assert.ok(typeof result[key] === 'string' && result[key], key)
  assert.ok(LANDED.includes(result.mayHaveLanded))
  assert.ok(STEPS.includes(result.nextStep))
  assert.ok(!('reason' in result) || (typeof result.reason === 'string' && result.reason))
  if (result.code === 'UNKNOWN' && result.meaning.startsWith('This input')) {
    assert.deepEqual([result.mayHaveLanded, result.nextStep], ['possible', 'check_status_first'])
  }
}

test('Error objects', () => {
  const thrown = new Error('REVERT opcode executed')
  assert.match(explainTronError(thrown).cause, /wallet\/triggerconstantcontract/)
  assert.equal(explainTronError(new Error('Call failed', { cause: thrown })).code, 'REVERT')
  const axios = Object.assign(new Error('Request failed with status code 429'), { code: 'ERR_BAD_REQUEST', response: { status: 429, data: '' } })
  assert.equal(explainTronError(axios).code, 'HTTP_429')
  const timeout = explainTronError(Object.assign(new Error('timeout of 30000ms exceeded'), { code: 'ECONNABORTED' }))
  assert.deepEqual([timeout.code, timeout.mayHaveLanded, timeout.nextStep], ['UNKNOWN', 'possible', 'check_status_first'])
})

test('fetch Response and bytes', () => {
  assert.equal(explainTronError(new Response('', { status: 403 })).code, 'HTTP_403')
  assert.equal(explainTronError(new TextEncoder().encode('Tapos check error.')).code, 'TAPOS_ERROR')
  assert.equal(explainTronError(Uint8Array.of(0x67, 0x5c, 0xae, 0x38)).reason, 'custom error 675cae38')
})

test('block numbers as bigint or text', () => {
  for (const blockNumber of [1n, '1']) {
    assert.equal(explainTronError({ blockNumber, receipt: { result: 'OUT_OF_TIME' } }).mayHaveLanded, 'yes')
  }
})

test('hostile objects do not throw', () => {
  const { proxy, revoke } = Proxy.revocable({}, {})
  revoke()
  const getter = { get code() { throw new Error('no') }, get message() { throw new Error('no') } }
  const loop = {}
  loop.error = loop
  for (const input of [proxy, getter, loop, () => {}, Symbol('x'), Object.create(null), { __proto__: null, result: { code: 'constructor' } }]) {
    assertValid(explainTronError(input))
    assert.equal(explainTronError(input).code, 'UNKNOWN')
  }
  assertValid(explainTronError('['.repeat(100_000)))
  for (const abi of [null, 5, [null], [{ type: 'error', name: 'A', inputs: 5 }], [{ type: 'error', name: 'A', inputs: [{ type: 'uint256[' }] }]]) {
    assertValid(explainTronError('0x675cae38', { abi }))
  }
})

test('hostile ABI data is refused quickly', () => {
  const word = (value) => value.toString(16).padStart(64, '0')
  const cases = [
    { type: 'uint256[]', data: word(32n) + word(2n ** 255n) },
    { type: 'uint256[0][]', data: word(32n) + word(60n) + word(0n).repeat(59) },
    { type: 'uint8[999999999]', data: word(0n) },
    { type: 'uint8[999999999][999999999]', data: word(0n) },
    // Every element points back to the start of the list.
    { type: 'uint8[][][][][][][][]', data: word(32n) + word(64n) + word(0n).repeat(64) },
    { type: 'string[]', data: word(32n) + word(2000n) + word(0n).repeat(2000) },
  ]
  const started = performance.now()
  for (const { type, data } of cases) {
    const abi = [{ type: 'error', name: 'Hostile', inputs: [{ type }] }]
    const result = decodeRevert(selectorOf(`Hostile(${type})`) + data, { abi })
    assert.equal(result.kind, 'custom')
    assert.match(result.reason, /^Hostile\(/)
  }
  assert.equal(decodeRevert('a9059cbb' + 'ff'.repeat(5_000_000)).kind, 'custom')
  assert.ok(performance.now() - started < 5000)
})

const codeLike = fc.constantFrom('SUCCESS', 'REVERT', 'SIGERROR', 'SERVER_BUSY', 'OUT_OF_ENERGY', 'UNKNOWN', 'DEFAULT', 'OTHER_ERROR', 'FAILED', '__proto__', 'constructor')
const hexText = fc.uint8Array({ maxLength: 80 }).map((bytes) => Buffer.from(bytes).toString('hex'))
const leaf = fc.oneof(codeLike, fc.string(), hexText, fc.boolean(), fc.integer(), fc.double(), fc.constant(null), fc.constant('REVERT opcode executed'))
const keys = ['result', 'code', 'message', 'receipt', 'ret', 'contractRet', 'constant_result', 'contractResult', 'resMessage', 'blockNumber', 'Error', 'error', 'data', 'response', 'status', 'transaction', 'permission', 'cause']
const reply = fc.letrec((tie) => ({
  node: fc.oneof({ depthSize: 'small' }, leaf, fc.array(tie('node'), { maxLength: 2 }), fc.dictionary(fc.constantFrom(...keys), tie('node'), { maxKeys: 5 })),
})).node

test('property: any input gives a valid explanation', () => {
  fc.assert(fc.property(fc.anything({ withBigInt: true, withDate: true, withTypedArray: true, withNullPrototype: true }), (input) => assertValid(explainTronError(input))), { numRuns: 2000 })
  fc.assert(fc.property(reply, (input) => assertValid(explainTronError(input))), { numRuns: 5000 })
  fc.assert(fc.property(fc.oneof(fc.string({ unit: 'binary' }), fc.json(), hexText), (input) => assertValid(explainTronError(input))), { numRuns: 3000 })
})

test('property: JSON text and object mean the same', () => {
  fc.assert(fc.property(fc.dictionary(fc.constantFrom(...keys), reply, { minKeys: 1 }), (input) => {
    const json = JSON.stringify(input)
    assert.deepEqual(explainTronError(json), explainTronError(JSON.parse(json)))
  }), { numRuns: 2000 })
})

test('JSON text reaches as deep as the object that it holds', () => {
  const input = { error: { Error: { cause: { Error: [['REVERT opcode executed']] } } }, message: {} }
  assert.equal(explainTronError(input).code, 'REVERT')
  assert.deepEqual(explainTronError(JSON.stringify(input)), explainTronError(input))
  let nested = 'REVERT opcode executed'
  for (let level = 0; level < 12; level++) nested = JSON.stringify(nested)
  assert.equal(explainTronError(nested).code, 'UNKNOWN')
})

test('property: only a block number proves that a transaction landed', () => {
  fc.assert(fc.property(reply, (input) => {
    if (explainTronError(input).mayHaveLanded === 'yes') assert.match(JSON.stringify(input), /"blockNumber"/)
  }), { numRuns: 5000 })
})

test('property: decodeRevert accepts any text and data', () => {
  const selectors = fc.constantFrom('', '08c379a0', '4e487b71', '675cae38')
  fc.assert(fc.property(fc.oneof(fc.string(), fc.tuple(selectors, hexText).map((parts) => parts.join(''))), (input) => {
    assert.ok(KINDS.includes(decodeRevert(input).kind))
  }), { numRuns: 5000 })
})

test('property: every Error(string) comes back whole', () => {
  fc.assert(fc.property(fc.string({ unit: 'grapheme', maxLength: 200 }), (reason) => {
    const bytes = Buffer.from(reason, 'utf8')
    const word = (value) => value.toString(16).padStart(64, '0')
    const data = `08c379a0${word(32)}${word(bytes.length)}${bytes.toString('hex')}${'00'.repeat((32 - (bytes.length % 32)) % 32)}`
    assert.equal(decodeRevert(data).reason, reason)
  }))
})

test('long runs of spaces do not take quadratic time', () => {
  const start = performance.now()
  explainTronError(`a${' '.repeat(200_000)}b`)
  assert.ok(performance.now() - start < 2000)
})
