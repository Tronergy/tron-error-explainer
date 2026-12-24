#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { explainTronError } from './explain.js'

const USAGE = `Usage: tron-error-explainer [--json] '<JSON, hex or text>'
       some-command | tron-error-explainer [--json]`

const args = process.argv.slice(2)
const json = args.includes('--json')
const words = args.filter((arg) => arg !== '--json')

if (words.includes('--help') || words.includes('-h')) {
  console.log(USAGE)
} else {
  const input = words.length ? words.join(' ') : process.stdin.isTTY ? '' : readFileSync(0, 'utf8')
  if (input.trim() === '') {
    console.error(USAGE)
    process.exitCode = 2
  } else {
    const result = explainTronError(input)
    console.log(
      json
        ? JSON.stringify(result, null, 2)
        : [
            result.code + (result.reason ? `: ${result.reason}` : ''),
            '',
            result.meaning,
            result.cause,
            '',
            `May have landed  ${result.mayHaveLanded} (this reply only, not earlier attempts or other nodes)`,
            `Next step        ${result.nextStep}`,
            `Source           ${result.source}`,
          ].join('\n'),
    )
  }
}
