import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import * as esm from 'tron-error-explainer'
import { selectorOf } from '../dist/esm/keccak.js'

const read = (name) => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'))
const vectors = read('vectors.json')
const rows = new Map(read('../errors.json').rows.map((row) => [row.id, row]))
const cjs = createRequire(import.meta.url)('tron-error-explainer')

function expectedExplanation({ row: id, reason, mayHaveLanded, nextStep }) {
  const { code, meaning, cause, source } = rows.get(id)
  return { code, ...(reason ? { reason } : {}), meaning, cause, mayHaveLanded, nextStep, source }
}

for (const [format, { explainTronError, decodeRevert }] of Object.entries({ esm, cjs })) {
  for (const { name, input, abi, expected } of vectors.explain) {
    test(`${format} ${name}`, () => {
      const options = abi ? { abi } : undefined
      assert.deepEqual(explainTronError(input, options), expectedExplanation(expected))
      if (typeof input === 'object' && input !== null) {
        assert.deepEqual(explainTronError(JSON.stringify(input), options), expectedExplanation(expected), 'as JSON text')
      }
    })
  }
  for (const { name, input, abi, expected } of vectors.decode) {
    test(`${format} decode ${name}`, () => assert.deepEqual(decodeRevert(input, abi ? { abi } : undefined), expected))
  }
}

test('selectors match ethers', () => {
  for (const [signature, selector] of Object.entries(vectors.selectors)) assert.equal(selectorOf(signature), selector)
})
