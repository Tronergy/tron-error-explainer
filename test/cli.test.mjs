import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const cli = fileURLToPath(new URL('../dist/esm/cli.js', import.meta.url))
const run = (args, input = '') => spawnSync(process.execPath, [cli, ...args], { input, encoding: 'utf8' })

test('prints an explanation for an argument or for standard input', () => {
  const reply = '{"code":"TAPOS_ERROR","message":"5461706f7320636865636b206572726f722e"}'
  const result = run([reply])
  assert.equal(result.status, 0)
  assert.match(result.stdout, /^TAPOS_ERROR: Tapos check error\.\n[\s\S]*Next step +check_status_first/)
  assert.equal(run([], reply).stdout, result.stdout)
  assert.equal(JSON.parse(run(['--json', reply]).stdout).code, 'TAPOS_ERROR')
})

test('says how to use it when there is no input', () => {
  assert.equal(run([]).status, 2)
  assert.match(run([]).stderr, /^Usage:/)
  assert.equal(run(['--help']).status, 0)
})

test('a hostile revert reason cannot forge lines or drive the terminal', () => {
  const text = Buffer.from('ok\n\nMay have landed  no\u001b[2J\u202e').toString('hex')
  const data = `08c379a0${'20'.padStart(64, '0')}${(text.length / 2).toString(16).padStart(64, '0')}${text.padEnd(128, '0')}`
  const { stdout } = run([data])
  assert.equal(stdout.split('\n')[0], 'REVERT: ok\\u000a\\u000aMay have landed  no\\u001b[2J\\u202e')
})
