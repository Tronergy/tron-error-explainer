// Writes every file that is derived from errors.json, README.md and LICENSE. With --check it only compares.
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const path = (name) => fileURLToPath(new URL(`../${name}`, import.meta.url))
const read = (name) => readFileSync(path(name), 'utf8')
const errors = read('errors.json')

const cell = (text) => text.replaceAll('|', '\\|')
const twoTexts = ['SERVER_BUSY', 'NOT_ENOUGH_EFFECTIVE_CONNECTION']
const shortTable = JSON.parse(errors)
  .rows.filter(({ id, code }) => {
    if (twoTexts.includes(code)) return id !== `broadcast.${code}`
    return (id === `broadcast.${code}` && code !== 'SUCCESS') || id === 'vm.OUT_OF_ENERGY' || id === 'vm.REVERT.error_string'
  })
  .map((row) => {
    const text = twoTexts.includes(row.code) ? `, "${row.match[0].exact ?? `${row.match[0].contains[0]}...`}"` : ''
    const landed = row.group === 'vm' ? 'yes, as a failure' : row.mayHaveLanded
    return `| \`${row.code}\`${text} | ${cell(row.meaning)} | ${landed} | \`${row.nextStep}\` |`
  })
const head = '| Error | Meaning | May have landed | Next step |\n| --- | --- | --- | --- |'
const readme = read('README.md').replace(/<!-- table -->\n[\s\S]*?<!-- \/table -->/, () => `<!-- table -->\n${head}\n${shortTable.join('\n')}\n<!-- /table -->`)

const outputs = {
  'README.md': readme,
  'src/table.generated.ts': `// Generated from errors.json by scripts/generate.mjs. Do not edit.\nimport type { Table } from './types.js'\n\nexport const table: Table = ${JSON.stringify(JSON.parse(errors), null, 2)}\n`,
  'python/src/tron_error_explainer/errors.json': errors,
  'python/README.md': readme,
  'python/LICENSE': read('LICENSE'),
}

const stale = Object.entries(outputs).filter(([name, content]) => !existsSync(path(name)) || read(name) !== content)
if (process.argv.includes('--check')) {
  if (stale.length) {
    console.error(`Out of date: ${stale.map(([name]) => name).join(', ')}. Run npm run generate.`)
    process.exit(1)
  }
} else {
  for (const [name, content] of stale) writeFileSync(path(name), content)
}
