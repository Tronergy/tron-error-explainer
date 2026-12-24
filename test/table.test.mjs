import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (name) => readFileSync(new URL(name, import.meta.url), 'utf8')
const { javaTronCommit, rows } = JSON.parse(read('../errors.json'))
const { explain } = JSON.parse(read('vectors.json'))
const ids = new Set(rows.map((row) => row.id))

/** Values of every enum with this name, by the message that holds it, for example Return or TransactionSignWeight. */
function enumValues(file, enumName) {
  const found = {}
  let message = ''
  let values
  for (const line of read(`proto/${file}`).split('\n')) {
    message = /^message (\w+)/.exec(line)?.[1] ?? message
    if (new RegExp(`^\\s*enum ${enumName}\\s*\\{`).test(line)) values = found[message] = []
    else if (values && line.includes('}')) values = undefined
    else {
      const name = values && /^\s*(\w+)\s*=\s*\d+\s*;/.exec(line)?.[1]
      if (name) values.push(name)
    }
  }
  return found
}

test('every response_code of api.proto has a row', () => {
  const enums = enumValues('api.proto', 'response_code')
  assert.deepEqual(Object.keys(enums), ['Return', 'TransactionSignWeight', 'TransactionApprovedList'])
  assert.equal(enums.Return.length, 14)
  const missing = Object.entries(enums)
    .flatMap(([message, codes]) => codes.map((code) => `${message === 'Return' ? 'broadcast' : 'sign_weight'}.${code}`))
    .filter((id) => !ids.has(id))
  assert.deepEqual(missing, [])
})

test('every contractResult of Tron.proto has a row', () => {
  const { Transaction } = enumValues('Tron.proto', 'contractResult')
  assert.equal(Transaction.length, 16)
  assert.deepEqual(Transaction.filter((code) => !ids.has(code === 'REVERT' ? 'vm.REVERT.no_data' : `vm.${code}`)), [])
})

test('every row links to the pinned java-tron commit or to a docs page', () => {
  assert.match(javaTronCommit, /^[0-9a-f]{40}$/)
  const pinned = new RegExp(`^https://github\\.com/tronprotocol/java-tron/blob/${javaTronCommit}/[\\w/.]+#L\\d+-L\\d+$`)
  const docs = /^https:\/\/(developers\.tron\.network|docs\.soliditylang\.org)\//
  for (const { id, source } of rows) assert.ok(pinned.test(source) || docs.test(source), `${id}: ${source}`)
})

test('a hint for one message names that message', () => {
  const base = /^[a-z_]+\.[^.]+$/
  for (const row of rows.filter((row) => row.group === 'broadcast' && !base.test(row.id))) {
    const named = row.match.every((match) => (match.contains ?? [match.exact]).some((part) => row.cause.includes(part.trim())))
    assert.ok(named, row.id)
  }
})

test('advice is careful', () => {
  for (const row of rows) {
    if (row.mayHaveLanded === 'possible' && row.group === 'broadcast') assert.equal(row.nextStep, 'check_status_first', row.id)
    if (row.nextStep === 'resend_same_bytes') assert.equal(row.mayHaveLanded, 'no', row.id)
  }
})

test('every row of the table is used by a vector', () => {
  const used = new Set(explain.map((vector) => vector.expected.row))
  assert.deepEqual([...ids].filter((id) => !used.has(id)), [])
})
