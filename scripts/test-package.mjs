// Packs the npm package and the Python wheel, installs both into empty projects and uses them there.
// PYTHON names the interpreter to use. With LIVE=1 it also runs the complete examples of the README (read-only calls).
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const temp = mkdtempSync(join(tmpdir(), 'tron-error-explainer-'))
const run = (command, args, cwd) => execFileSync(command, args, { cwd, encoding: 'utf8' })
const readme = readFileSync(join(root, 'README.md'), 'utf8')
const example = (name) => new RegExp(`<!-- example: ${name} -->\\n\`\`\`\\w+\\n([\\s\\S]*?)\`\`\`\\n\\n\`\`\`text\\n([\\s\\S]*?)\`\`\``).exec(readme).slice(1)
const REPLY = '{"code":"SERVER_BUSY","message":"53657276657220627573792e"}'

try {
  const app = join(temp, 'app')
  mkdirSync(app)
  const [packed] = JSON.parse(run('npm', ['pack', '--json', '--pack-destination', temp], root))
  const files = packed.files.map((file) => file.path)
  assert.ok(files.every((path) => path.startsWith('dist/') || ['README.md', 'README.zh-CN.md', 'README.ru.md', 'LICENSE', 'CHANGELOG.md', 'package.json'].includes(path)), files.join('\n'))
  writeFileSync(join(app, 'package.json'), '{ "private": true }')
  run('npm', ['install', '--no-audit', '--no-fund', join(temp, packed.filename)], app)
  assert.deepEqual(readdirSync(join(app, 'node_modules')).filter((name) => !name.startsWith('.')), ['tron-error-explainer'])

  const use = `
    if (explainTronError(${REPLY}).nextStep !== 'resend_same_bytes') throw new Error('wrong answer')
    if (typeof explainUsdtRevert !== 'function') throw new Error('no usdt')
  `
  writeFileSync(join(app, 'a.mjs'), `import { explainTronError } from 'tron-error-explainer'\nimport { explainUsdtRevert } from 'tron-error-explainer/usdt'\n${use}`)
  writeFileSync(join(app, 'a.cjs'), `const { explainTronError } = require('tron-error-explainer')\nconst { explainUsdtRevert } = require('tron-error-explainer/usdt')\n${use}`)
  run(process.execPath, ['a.mjs'], app)
  run(process.execPath, ['a.cjs'], app)
  assert.match(run('npx', ['--no-install', 'tron-error-explainer', REPLY], app), /^SERVER_BUSY: Server busy\./)

  const types = `const step: NextStep = explainTronError('x', { abi: [{ type: 'error', name: 'A', inputs: [] }] }).nextStep\nexport const cause: Promise<string> = explainUsdtRevert({ node: step, from: '', to: '', amount: 1n }).then((r) => r.cause)\n`
  for (const name of ['types.mts', 'types.cts']) {
    writeFileSync(join(app, name), `import { explainTronError, type NextStep } from 'tron-error-explainer'\nimport { explainUsdtRevert } from 'tron-error-explainer/usdt'\n${types}`)
  }
  const tsc = join(root, 'node_modules', 'typescript', 'bin', 'tsc')
  run(process.execPath, [tsc, '--noEmit', '--strict', '--target', 'es2022', '--module', 'nodenext', '--types', '', 'types.mts', 'types.cts'], app)
  if (process.env.LIVE) {
    const [code, output] = example('js')
    writeFileSync(join(app, 'example.mjs'), code)
    assert.equal(run(process.execPath, ['example.mjs'], app), output)
  }
  console.log(`npm package works: ${packed.filename}, ${packed.size} bytes, ${files.length} files`)

  const python = process.env.PYTHON ?? 'python3'
  run(python, ['-m', 'pip', 'wheel', '--quiet', '--no-deps', '--wheel-dir', temp, join(root, 'python')], temp)
  const wheel = readdirSync(temp).find((name) => name.endsWith('.whl'))
  run(python, ['-m', 'venv', 'venv'], temp)
  const inVenv = (name) => join(temp, 'venv', process.platform === 'win32' ? 'Scripts' : 'bin', name)
  run(inVenv('python'), ['-m', 'pip', 'install', '--quiet', '--no-index', join(temp, wheel)], temp)
  assert.match(run(inVenv('python'), ['-m', 'tron_error_explainer', REPLY], temp), /^SERVER_BUSY: Server busy\./)
  assert.equal(JSON.parse(run(inVenv('tron-error-explainer'), ['--json', REPLY], temp)).nextStep, 'resend_same_bytes')
  if (process.env.LIVE) {
    const [code, output] = example('python')
    writeFileSync(join(temp, 'example.py'), code)
    assert.equal(run(inVenv('python'), ['example.py'], temp), output)
  }
  console.log(`Python wheel works: ${wheel}`)
} finally {
  rmSync(temp, { recursive: true, force: true })
}
