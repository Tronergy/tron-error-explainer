import { selectorOf } from './keccak.js'
import { table } from './table.generated.js'
import type { AbiItem, AbiParam, DecodedRevert, DecodedValue, ExplainOptions } from './types.js'

const ERROR_STRING = '08c379a0'
const PANIC = '4e487b71'
const MAX_VALUES = 10_000
const MAX_DEPTH = 16
const MAX_TEXT_BYTES = 1_000_000

const isSpace = (letter: string | undefined): boolean => letter === ' ' || letter === '\t' || letter === '\r' || letter === '\n'

/** A loop and not a regular expression, which takes quadratic time on long runs of spaces. */
export function trim(text: string): string {
  let start = 0
  let end = text.length
  while (start < end && isSpace(text[start])) start++
  while (end > start && isSpace(text[end - 1])) end--
  return text.slice(start, end)
}

/** Lower-case hex without 0x, or undefined if the text is not whole bytes of hex. */
export function normalizeHex(text: string): string | undefined {
  const hex = trim(text).replace(/^0x/i, '')
  return hex.length % 2 === 0 && /^[0-9a-fA-F]*$/.test(hex) ? hex.toLowerCase() : undefined
}

export function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2)
  for (let index = 0; index < bytes.length; index++) bytes[index] = parseInt(hex.slice(index * 2, index * 2 + 2), 16)
  return bytes
}

interface Type {
  base: string
  /** Array sizes from the inside out, -1 for a dynamic size. */
  sizes: number[]
  components: Type[]
}

function parseType(param: AbiParam, depth = 0): Type {
  const parts = /^(tuple|address|bool|string|bytes(?:[1-9]|[12][0-9]|3[0-2])?|u?int(?:[0-9]{1,3})?)((?:\[[0-9]{0,9}\])*)$/.exec(param.type)
  if (!parts || depth > MAX_DEPTH) throw new Error('unsupported type')
  const base = (parts[1] ?? '').replace(/^(u?int)$/, '$1256')
  const sizes = [...(parts[2] ?? '').matchAll(/\[([0-9]*)\]/g)].map((size) => (size[1] ? Number(size[1]) : -1))
  if (sizes.length > MAX_DEPTH) throw new Error('unsupported type')
  const components = base === 'tuple' ? (param.components ?? []).map((component) => parseType(component, depth + 1)) : []
  return { base, sizes, components }
}

function typeName(type: Type): string {
  const base = type.base === 'tuple' ? `(${type.components.map(typeName).join(',')})` : type.base
  return base + type.sizes.map((size) => (size < 0 ? '[]' : `[${size}]`)).join('')
}

function isDynamic(type: Type): boolean {
  if (type.sizes.includes(-1)) return true
  return type.base === 'string' || type.base === 'bytes' || type.components.some(isDynamic)
}

function headSize(type: Type): number {
  if (isDynamic(type)) return 32
  const base = type.base === 'tuple' ? type.components.reduce((sum, component) => sum + headSize(component), 0) : 32
  return type.sizes.reduce((size, count) => size * count, base)
}

class Reader {
  private values = 0
  private textBytes = 0
  constructor(private readonly hex: string) {}

  private slice(offset: number, length: number): string {
    if (offset + length > this.hex.length / 2) throw new Error('data is cut')
    return this.hex.slice(offset * 2, (offset + length) * 2)
  }

  private word(offset: number): bigint {
    return BigInt(`0x${this.slice(offset, 32)}`)
  }

  private size(offset: number): number {
    const value = this.word(offset)
    if (value > BigInt(this.hex.length / 2)) throw new Error('data is cut')
    return Number(value)
  }

  sequence(types: readonly Type[], start: number): DecodedValue[] {
    let head = start
    return types.map((type) => {
      const value = isDynamic(type) ? this.value(type, start + this.size(head)) : this.value(type, head)
      head += headSize(type)
      return value
    })
  }

  private value(type: Type, offset: number): DecodedValue {
    if (++this.values > MAX_VALUES) throw new Error('too many values')
    const count = type.sizes.at(-1)
    if (count !== undefined) {
      const element = { ...type, sizes: type.sizes.slice(0, -1) }
      const length = count < 0 ? this.size(offset) : count
      const start = count < 0 ? offset + 32 : offset
      if (length > MAX_VALUES || start + length * headSize(element) > this.hex.length / 2) throw new Error('data is cut')
      return this.sequence(new Array<Type>(length).fill(element), start)
    }
    if (type.base === 'tuple') return this.sequence(type.components, offset)
    if (type.base === 'string' || type.base === 'bytes') {
      const length = this.size(offset)
      this.textBytes += length
      if (this.textBytes > MAX_TEXT_BYTES) throw new Error('too much text')
      const content = this.slice(offset + 32, length)
      return type.base === 'bytes' ? `0x${content}` : new TextDecoder('utf-8', { ignoreBOM: true }).decode(hexToBytes(content))
    }
    if (type.base === 'address') return `41${this.slice(offset, 32).slice(24)}`
    if (type.base.startsWith('bytes')) return `0x${this.slice(offset, 32).slice(0, Number(type.base.slice(5)) * 2)}`
    const word = this.word(offset)
    if (type.base === 'bool') {
      if (word > 1n) throw new Error('not a bool')
      return word === 1n
    }
    return (type.base.startsWith('int') ? BigInt.asIntN(256, word) : word).toString()
  }
}

const STRING: Type = { base: 'string', sizes: [], components: [] }

function format(value: DecodedValue): string {
  return Array.isArray(value) ? `[${value.map(format).join(', ')}]` : String(value)
}

function findError(abi: readonly AbiItem[], selector: string): { name: string; types: Type[] } | undefined {
  for (const item of abi) {
    try {
      if (typeof item.type !== 'string' || item.type.toLowerCase() !== 'error' || typeof item.name !== 'string') continue
      const types = (item.inputs ?? []).map((input) => parseType(input))
      if (selectorOf(`${item.name}(${types.map(typeName).join(',')})`) === selector) return { name: item.name, types }
    } catch {
      continue
    }
  }
  return undefined
}

/** Decodes the data that a contract returned with a revert. Never throws. */
export function decodeRevert(hex: string, options: ExplainOptions = {}): DecodedRevert {
  const data = typeof hex === 'string' ? normalizeHex(hex) : undefined
  if (data === undefined) return { kind: 'unknown' }
  if (data === '') return { kind: 'empty' }
  if (data.length < 8) return { kind: 'unknown' }
  const selector = data.slice(0, 8)
  const body = data.slice(8)
  if (selector === ERROR_STRING) {
    try {
      return { kind: 'error_string', reason: String(new Reader(body).sequence([STRING], 0)[0]), selector }
    } catch {
      return { kind: 'unknown', selector }
    }
  }
  if (selector === PANIC) {
    if (body.length < 64) return { kind: 'unknown', selector }
    const code = BigInt(`0x${body.slice(0, 64)}`)
    const text = Object.hasOwn(table.panics, code.toString()) ? table.panics[code.toString()] : undefined
    const name = `Panic(0x${code.toString(16).padStart(2, '0')})`
    return { kind: 'panic', reason: text ? `${name}: ${text}` : name, selector, args: [code.toString()] }
  }
  if (body.length % 64 !== 0) return { kind: 'unknown', selector }
  const known = Array.isArray(options?.abi) ? findError(options.abi, selector) : undefined
  if (!known) return { kind: 'custom', selector }
  try {
    const args = new Reader(body).sequence(known.types, 0)
    return { kind: 'custom', reason: `${known.name}(${args.map(format).join(', ')})`, selector, args }
  } catch {
    return { kind: 'custom', reason: `${known.name}(${known.types.map(typeName).join(',')})`, selector }
  }
}
