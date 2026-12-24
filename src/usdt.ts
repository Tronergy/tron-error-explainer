import { explainTronError } from './explain.js'

const USDT = 'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t'
const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
const TIMEOUT_MS = 15_000

export interface UsdtTransfer {
  /** URL of a TRON full node, for example https://api.trongrid.io. The only place this function talks to. */
  node: string
  /** Address that holds the USDT. */
  from: string
  to: string
  /** In the smallest unit: 1 USDT is 1000000. */
  amount: string | number | bigint
  /** Address that calls transferFrom. Leave it out for a plain transfer. */
  spender?: string
  /** Extra HTTP headers, for example { 'TRON-PRO-API-KEY': '...' }. */
  headers?: Record<string, string>
}

export interface UsdtRevert {
  cause: 'balance_too_low' | 'sender_blacklisted' | 'token_paused' | 'allowance_too_low' | 'not_found'
  /** What the node answered. Amounts are decimal strings in the smallest unit. */
  details: {
    simulation: 'ok' | 'reverted'
    amount: string
    paused?: boolean
    blacklisted?: boolean
    toIsZeroAddress?: boolean
    balance?: string
    allowance?: string
  }
}

async function addressWord(address: string): Promise<string> {
  let hex = address
  if (/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(address)) {
    const value = [...address].reduce((sum, letter) => sum * 58n + BigInt(ALPHABET.indexOf(letter)), 0n)
    const bytes = value.toString(16).padStart(50, '0')
    hex = bytes.slice(0, 42)
    let digest = Uint8Array.from(hex.match(/../g) ?? [], (byte) => parseInt(byte, 16))
    for (let round = 0; round < 2; round++) digest = new Uint8Array(await crypto.subtle.digest('SHA-256', digest))
    const checksum = [...digest.slice(0, 4)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
    if (bytes.length !== 50 || bytes.slice(42) !== checksum) throw new TypeError(`Not a TRON address: ${address}`)
  }
  if (!/^41[0-9a-fA-F]{40}$/.test(hex)) throw new TypeError(`Not a TRON address: ${address}`)
  return hex.slice(2).toLowerCase().padStart(64, '0')
}

function parseAmount(amount: string | number | bigint): bigint {
  const valid = typeof amount === 'number' ? Number.isSafeInteger(amount) : /^[0-9]+$/.test(String(amount))
  const value = valid ? BigInt(amount) : -1n
  if (value < 0n || value >= 1n << 256n) throw new TypeError('amount must be a whole number in the smallest unit, 1 USDT is 1000000')
  return value
}

/**
 * Finds out why a USDT (TRC-20) transfer reverts on TRON mainnet, because the contract itself gives no reason.
 * Runs the transfer as a read-only call and, if it reverts, reads the state in the order in which the contract checks
 * it. Up to 5 calls to `node`, nothing is signed or sent. Throws if an argument is wrong or the node does not answer.
 */
export async function explainUsdtRevert(transfer: UsdtTransfer): Promise<UsdtRevert> {
  const { from, to, spender } = transfer
  const amount = parseAmount(transfer.amount)
  const amountWord = amount.toString(16).padStart(64, '0')
  const fromWord = await addressWord(from)
  const toWord = await addressWord(to)
  const spenderWord = spender === undefined ? undefined : await addressWord(spender)
  const url = `${transfer.node.replace(/\/+$/, '')}/wallet/triggerconstantcontract`
  const toHexAddress = (word: string): string => `41${word.slice(24)}`

  const call = async (selector: string, parameter: string, caller: string): Promise<string | 'REVERT'> => {
    const response = await fetch(url, {
      method: 'POST',
      headers: { ...transfer.headers, 'content-type': 'application/json' },
      // Do not follow: another host would get the headers, which can hold an API key.
      redirect: 'manual',
      body: JSON.stringify({
        owner_address: toHexAddress(caller),
        contract_address: toHexAddress(await addressWord(USDT)),
        function_selector: selector,
        parameter,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
    const body = await response.text()
    const explanation = explainTronError(response.ok ? body : { status: response.status, message: body })
    if (response.ok && explanation.mayHaveLanded === 'no') {
      if (explanation.code === 'REVERT') return 'REVERT'
      const value = explanation.code === 'SUCCESS' ? (JSON.parse(body) as { constant_result?: unknown[] }).constant_result?.[0] : undefined
      if (typeof value === 'string' && /^[0-9a-f]{64}$/i.test(value)) return value
    }
    const reason = explanation.reason ? `: ${explanation.reason.slice(0, 300)}` : ''
    throw new Error(`The node gave no usable answer to ${selector} (HTTP ${response.status}, ${explanation.code}${reason})`)
  }
  const read = async (selector: string, parameter = ''): Promise<bigint> => {
    const value = await call(selector, parameter, fromWord)
    if (value === 'REVERT') throw new Error(`The read-only call ${selector} reverted`)
    return BigInt(`0x${value}`)
  }

  const simulation =
    spenderWord === undefined
      ? await call('transfer(address,uint256)', toWord + amountWord, fromWord)
      : await call('transferFrom(address,address,uint256)', fromWord + toWord + amountWord, spenderWord)
  const details: UsdtRevert['details'] = { simulation: simulation === 'REVERT' ? 'reverted' : 'ok', amount: amount.toString() }
  if (simulation !== 'REVERT') return { cause: 'not_found', details }

  details.paused = (await read('paused()')) !== 0n
  if (details.paused) return { cause: 'token_paused', details }
  details.blacklisted = (await read('isBlackListed(address)', fromWord)) !== 0n
  if (details.blacklisted) return { cause: 'sender_blacklisted', details }
  details.toIsZeroAddress = /^0+$/.test(toWord)
  if (details.toIsZeroAddress) return { cause: 'not_found', details }
  const balance = await read('balanceOf(address)', fromWord)
  details.balance = balance.toString()
  if (balance < amount) return { cause: 'balance_too_low', details }
  if (spenderWord !== undefined) {
    const allowance = await read('allowance(address,address)', fromWord + spenderWord)
    details.allowance = allowance.toString()
    if (allowance < amount) return { cause: 'allowance_too_low', details }
  }
  return { cause: 'not_found', details }
}
