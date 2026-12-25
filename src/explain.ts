import { decodeRevert, hexToBytes, normalizeHex, trim } from './revert.js'
import { table } from './table.generated.js'
import type { AbiItem, DecodedRevert, Explanation, ExplainOptions, Row } from './types.js'

/** Where the input comes from: a block, a read-only call, a stored transaction without proof of a block, or loose text. */
type Context = 'block' | 'simulation' | 'stored' | 'text'
type Item = Record<string, unknown>

const MAX_DEPTH = 6
/** The JSON-RPC API of a node and tronpy put the decoded Error(string) behind this text. */
const REASON_PREFIX = 'REVERT opcode executed: '
const rowsById = new Map(table.rows.map((row) => [row.id, row]))
const group = (name: string): Row[] => table.rows.filter((row) => row.group === name)
const vmRows = group('vm')
const broadcastRows = group('broadcast')
const textRows = [...vmRows, ...group('http'), ...broadcastRows, ...group('wallet')]
const distinctiveCodes = new Set(table.rows.filter((row) => row.distinctive).map((row) => row.code))
const UNKNOWN_ROW = rowsById.get('other.UNKNOWN') as Row

const baseRow = (groupName: string, code: unknown): Row | undefined =>
  typeof code !== 'string' ? undefined : rowsById.get(code === 'REVERT' ? `${groupName}.REVERT.no_data` : `${groupName}.${code}`)

const isItem = (value: unknown): value is Item => typeof value === 'object' && value !== null && !Array.isArray(value)

function get(item: unknown, key: string): unknown {
  try {
    return isItem(item) ? (item[key] ?? undefined) : undefined
  } catch {
    return undefined
  }
}

const first = (value: unknown): unknown => (Array.isArray(value) ? value[0] : undefined)

function readableText(hex: string): string | undefined {
  if (hex === '') return undefined
  try {
    const text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(hexToBytes(hex))
    return /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(text) ? undefined : trim(text)
  } catch {
    return undefined
  }
}

/** Nodes return messages as plain text or as hex of the text, depending on `visible`. */
function readMessage(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const text = trim(value)
  const hex = normalizeHex(text)
  return (hex === undefined ? undefined : readableText(hex)) || text || undefined
}

function findText(rows: readonly Row[], text: string): Row | undefined {
  return rows.find((row) =>
    row.match?.some((match) => {
      if (match.exact !== undefined) return text === match.exact
      let from = 0
      return (match.contains ?? []).every((part) => {
        const index = text.indexOf(part, from)
        from = index + part.length
        return index >= 0
      })
    }),
  )
}

function finish(row: Row, context: Context, reason?: string): Explanation {
  let { mayHaveLanded, nextStep } = row
  if (row.group !== 'other') {
    if (context === 'block') mayHaveLanded = 'yes'
    if (context === 'block' && row.id === 'vm.UNKNOWN') nextStep = 'fix_request'
    if (context === 'simulation') mayHaveLanded = 'no'
    if (context === 'simulation' && nextStep === 'check_status_first') nextStep = 'fix_request'
    if (context === 'stored') [mayHaveLanded, nextStep] = ['possible', 'check_status_first']
  }
  return {
    code: row.code,
    ...(reason ? { reason } : {}),
    meaning: row.meaning,
    cause: row.cause,
    mayHaveLanded,
    nextStep,
    source: row.source,
  }
}

const unknown = (reason?: string): Explanation => finish(UNKNOWN_ROW, 'text', reason)

class Explainer {
  constructor(private readonly abi: readonly AbiItem[] | undefined) {}

  private decode(hex: string): DecodedRevert {
    return decodeRevert(hex, this.abi ? { abi: this.abi } : {})
  }

  private revert(data: unknown, context: Context): Explanation {
    if (typeof data !== 'string') return finish(rowsById.get('vm.REVERT.no_data') as Row, context)
    const decoded = this.decode(data)
    const reason = decoded.reason ?? (decoded.kind === 'custom' ? `custom error ${decoded.selector}` : undefined)
    return finish(rowsById.get(`vm.REVERT.${decoded.kind}`) as Row, context, reason)
  }

  private vm(row: Row, data: unknown, context: Context, reason?: string): Explanation {
    if (row.code !== 'REVERT') return finish(row, context, reason)
    const text = reason?.split(REASON_PREFIX, 2)[1]
    if (typeof data !== 'string' && text) return finish(rowsById.get('vm.REVERT.error_string') as Row, context, text)
    return this.revert(data, context)
  }

  explain(input: unknown, depth = 0): Explanation {
    if (depth > MAX_DEPTH) return unknown()
    if (typeof input === 'string') return this.text(trim(input), depth)
    if (input instanceof Uint8Array) {
      return this.hex([...input].map((byte) => byte.toString(16).padStart(2, '0')).join(''), true, depth)
    }
    if (Array.isArray(input)) return input.length === 1 ? this.explain(input[0], depth + 1) : unknown()
    return isItem(input) ? this.item(input, depth) : unknown()
  }

  private text(text: string, depth: number): Explanation {
    if (text === '') return unknown()
    if (/^[{["]/.test(text)) {
      let parsed: unknown
      try {
        parsed = JSON.parse(text)
      } catch {
        parsed = undefined
      }
      if (parsed !== undefined) return this.explain(parsed, typeof parsed === 'string' ? depth + 1 : depth)
    }
    const hex = normalizeHex(text)
    if (hex) return this.hex(hex, /^0x/i.test(text) || /[a-f]/i.test(text), depth)
    return this.words(text)
  }

  private words(text: string, context: Context = 'text'): Explanation {
    const matched = findText(textRows, text)
    if (matched) return this.vm(matched, undefined, context, text)
    const whole = baseRow('broadcast', text) ?? baseRow('vm', text) ?? baseRow('sign_weight', text) ?? baseRow('http', text)
    if (whole) return text === 'UNKNOWN' ? unknown() : finish(whole, context)
    const codes = new Set((text.match(/[A-Za-z0-9_]+/g) ?? []).filter((word) => distinctiveCodes.has(word)))
    const [code] = codes
    const row = codes.size === 1 ? (baseRow('broadcast', code) ?? baseRow('vm', code)) : undefined
    return row ? finish(row, context, text) : unknown(text)
  }

  private hex(hex: string, clearlyHex: boolean, depth: number): Explanation {
    const decoded = this.decode(hex)
    if (decoded.kind === 'error_string' || decoded.kind === 'panic') return this.revert(hex, 'text')
    const text = readableText(hex)
    if (decoded.kind === 'custom' && (decoded.reason || (clearlyHex && !text))) return this.revert(hex, 'text')
    return text ? this.explain(text, depth + 1) : unknown(hex)
  }

  private item(item: Item, depth: number): Explanation {
    let fallback: Explanation | undefined
    const attempt = (value: unknown): Explanation | undefined => {
      if (value === undefined) return undefined
      const result = this.explain(value, depth + 1)
      if (result.code !== 'UNKNOWN') return result
      if (!fallback?.reason) fallback = result
      return undefined
    }

    const response = get(item, 'response')
    if (isItem(response)) {
      const known = attempt(get(response, 'data')) ?? this.status(response, fallback?.reason)
      if (known) return known
    }
    const direct = this.info(item) ?? this.call(item) ?? this.broadcast(item) ?? this.stored(item)
    if (direct) return direct

    const message = readMessage(get(item, 'message'))
    const data = get(item, 'data')
    if (typeof data === 'string') {
      const kind = this.decode(data).kind
      if (kind === 'error_string' || kind === 'panic' || (message && findText(vmRows, message)?.code === 'REVERT')) {
        return this.revert(data, 'text')
      }
    }
    return (
      attempt(get(item, 'Error')) ??
      attempt(get(item, 'error')) ??
      attempt(message) ??
      attempt(data) ??
      this.status(item, fallback?.reason) ??
      attempt(get(item, 'cause')) ??
      fallback ??
      unknown()
    )
  }

  private status(item: Item, reason?: string): Explanation | undefined {
    for (const key of ['status', 'statusCode', 'status_code']) {
      const value = get(item, key)
      const row = typeof value === 'number' ? baseRow('http', `HTTP_${value}`) : undefined
      if (row) return finish(row, 'text', reason)
    }
    return undefined
  }

  /** wallet/gettransactioninfobyid */
  private info(item: Item): Explanation | undefined {
    const receipt = get(item, 'receipt')
    const block = get(item, 'blockNumber')
    const inBlock =
      (typeof block === 'number' && Number.isFinite(block) && block >= 0) ||
      (typeof block === 'bigint' && block >= 0n) ||
      (typeof block === 'string' && /^[0-9]+$/.test(block))
    if (!isItem(receipt) && !(inBlock && Array.isArray(get(item, 'contractResult')))) return undefined
    const context = inBlock ? 'block' : 'stored'
    const code = get(receipt, 'result')
    const message = readMessage(get(item, 'resMessage'))
    const data = first(get(item, 'contractResult'))
    if (typeof code === 'string' && code !== 'SUCCESS' && code !== 'DEFAULT') {
      const row = baseRow('vm', code)
      return row ? this.vm(row, data, context, message) : unknown(message ? `${code}: ${message}` : code)
    }
    if (get(item, 'result') === 'FAILED') {
      const row = (message && findText(vmRows, message)) || (rowsById.get('vm.UNKNOWN') as Row)
      return this.vm(row, data, context, message)
    }
    return finish(rowsById.get('vm.SUCCESS') as Row, context)
  }

  /** wallet/triggerconstantcontract, triggersmartcontract, estimateenergy, getsignweight, getapprovedlist */
  private call(item: Item): Explanation | undefined {
    const result = get(item, 'result')
    const constant = get(item, 'constant_result')
    if (!isItem(result) && !Array.isArray(constant)) return undefined
    const code = get(result, 'code')
    const message = readMessage(get(result, 'message'))
    if (['approved_list', 'permission', 'current_weight'].some((key) => get(item, key) !== undefined)) {
      const row = baseRow('sign_weight', code)
      return row ? finish(row, 'simulation', message) : unknown(message)
    }
    if (!this.isCall(item, code, message)) return this.broadcast(result) ?? unknown()
    const data = first(constant)
    const failure = message ? findText(vmRows, message) : undefined
    if (failure) return this.vm(failure, data, 'simulation', message)
    if (typeof code === 'string' && code !== 'SUCCESS') return this.coded(code, message, 'simulation')
    if (message) {
      const row = findText(textRows, message)
      return row ? finish(row, 'simulation', message) : unknown(message)
    }
    if (get(result, 'result') !== true) return unknown()
    const ret = first(get(get(item, 'transaction'), 'ret'))
    const contractRet = get(ret, 'contractRet')
    if (typeof contractRet === 'string' && contractRet !== 'SUCCESS' && contractRet !== 'DEFAULT') {
      const row = baseRow('vm', contractRet)
      return row ? this.vm(row, data, 'simulation') : unknown(contractRet)
    }
    return get(ret, 'ret') === 'FAILED' ? unknown() : finish(rowsById.get('simulation.SUCCESS') as Row, 'simulation')
  }

  /** A reply to a broadcast can sit in a field `result` too. Only a sure sign of a read-only call may give 'no'. */
  private isCall(item: Item, code: unknown, message: string | undefined): boolean {
    const result = get(item, 'result')
    const transaction = get(item, 'transaction')
    if (get(result, 'txid') !== undefined || get(transaction, 'signature') !== undefined) return false
    return (
      isItem(transaction) ||
      ['constant_result', 'energy_used', 'energy_required'].some((key) => get(item, key) !== undefined) ||
      code === 'CONTRACT_VALIDATE_ERROR' ||
      code === 'CONTRACT_EXE_ERROR' ||
      (message?.startsWith('class ') ?? false)
    )
  }

  private coded(code: string, message: string | undefined, context: Context): Explanation {
    const base = (context === 'simulation' ? baseRow('simulation', code) : undefined) ?? baseRow('broadcast', code)
    if (!base) return unknown(message ? `${code}: ${message}` : code)
    const rows = broadcastRows.filter((row) => row.code === code)
    return finish((message && findText(rows, message)) || base, context, message)
  }

  /** wallet/broadcasttransaction */
  private broadcast(item: unknown): Explanation | undefined {
    const code = get(item, 'code')
    const result = get(item, 'result')
    const message = readMessage(get(item, 'message'))
    if (typeof code === 'string' && code !== 'SUCCESS' && (baseRow('broadcast', code) || typeof result === 'boolean')) {
      return this.coded(code, message, 'text')
    }
    if (typeof result !== 'boolean') return undefined
    if (message) return this.words(message)
    return result ? finish(rowsById.get('broadcast.SUCCESS') as Row, 'text') : undefined
  }

  /** wallet/gettransactionbyid. The node also returns transactions that still wait for a block. */
  private stored(item: Item): Explanation | undefined {
    const code = get(first(get(item, 'ret')), 'contractRet')
    if (typeof code !== 'string') return undefined
    const row = baseRow('vm', code)
    return row ? finish(row, 'stored') : unknown(code)
  }
}

/**
 * Explains a failed TRON call or broadcast. Accepts replies of a node (objects or JSON text), errors, plain text and
 * hex. Never throws and never uses the network. An input that is not in the table gives the code `UNKNOWN`.
 */
export function explainTronError(input: unknown, options: ExplainOptions = {}): Explanation {
  try {
    return new Explainer(Array.isArray(options?.abi) ? options.abi : undefined).explain(input)
  } catch {
    return unknown()
  }
}
