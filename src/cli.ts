#!/usr/bin/env node
import { readFileSync } from 'node:fs'
import { explainTronError } from './explain.js'

const USAGE = `Usage: tron-error-explainer [--json] '<JSON, hex or text>'
       some-command | tron-error-explainer [--json]`

/** A contract chooses its reason. Control characters in it could forge lines or drive the terminal. */
const printable = (text: string): string =>
  text.replace(/[\u0000-\u001f\u007f-\u009f\u2028-\u202e\u2066-\u2069]/g, (letter) => `\\u${letter.charCodeAt(0).toString(16).padStart(4, '0')}`)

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
            result.code + (result.reason ? `: ${printable(result.reason)}` : ''),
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
