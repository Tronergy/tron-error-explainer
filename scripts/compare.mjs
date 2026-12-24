// Gives the same random inputs to the JavaScript and the Python version and compares the answers.
// Usage: node scripts/compare.mjs [seed]. PYTHON names the interpreter that has the package installed.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fc from 'fast-check'
import { decodeRevert, explainTronError } from 'tron-error-explainer'
import vectors from '../test/vectors.json' with { type: 'json' }
import errors from '../errors.json' with { type: 'json' }

const seed = Number(process.argv[2] ?? Date.now() % 1_000_000)
console.log(`seed ${seed}`)

const known = vectors.explain.map((vector) => vector.input)
const strings = (value) =>
  typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(strings) : []
const pieces = [...new Set([...known.flatMap(strings), ...errors.rows.map((row) => row.code)])].filter((text) => text.length < 2000)
const hexText = fc.uint8Array({ maxLength: 100 }).map((bytes) => Buffer.from(bytes).toString('hex'))
const revertData = fc.tuple(fc.constantFrom('08c379a0', '4e487b71', '675cae38', ''), hexText).map((parts) => parts.join(''))
const text = fc.oneof(
  fc.constantFrom(...pieces),
  fc.constantFrom(...pieces).map((piece) => Buffer.from(piece).toString('hex')),
  fc.tuple(fc.constantFrom(...pieces), fc.nat(200)).map(([piece, end]) => piece.slice(0, end)),
  fc.tuple(fc.string(), fc.constantFrom(...pieces), fc.string()).map((parts) => parts.join(' ')),
  fc.string({ unit: 'binary' }).map((value) => value.toWellFormed()),
  revertData,
)
const keys = ['result', 'code', 'message', 'receipt', 'ret', 'contractRet', 'constant_result', 'contractResult', 'resMessage', 'blockNumber', 'Error', 'error', 'data', 'response', 'status', 'statusCode', 'transaction', 'current_weight', 'cause']
const { node } = fc.letrec((tie) => ({
  node: fc.oneof(
    { depthSize: 'small' },
    text,
    fc.boolean(),
    fc.integer({ min: -5, max: 600 }),
    fc.constantFrom(null, 429, 503),
    fc.array(tie('node'), { maxLength: 2 }),
    fc.dictionary(fc.constantFrom(...keys), tie('node'), { maxKeys: 5 }),
  ),
}))

const inputs = [...known, ...fc.sample(node, { seed, numRuns: 20_000 }), ...fc.sample(fc.dictionary(fc.constantFrom(...keys), node, { minKeys: 1 }), { seed, numRuns: 20_000 })]
const script = `
import json, sys
from tron_error_explainer import decode_revert, explain_tron_error
for value in json.load(sys.stdin):
    print(json.dumps([explain_tron_error(value).to_dict(), decode_revert(value).to_dict()]))
`
const run = spawnSync(process.env.PYTHON ?? 'python3', ['-c', script], { input: JSON.stringify(inputs), encoding: 'utf8', maxBuffer: 2 ** 30 })
assert.equal(run.status, 0, run.stderr)
const answers = run.stdout.trimEnd().split('\n').map((line) => JSON.parse(line))
assert.equal(answers.length, inputs.length)
const codes = new Set()
inputs.forEach((input, index) => {
  const mine = [explainTronError(input), decodeRevert(input)]
  codes.add(mine[0].code)
  assert.deepEqual(answers[index], mine, JSON.stringify(input))
})
console.log(`${inputs.length} inputs, ${codes.size} different codes, same answers`)
