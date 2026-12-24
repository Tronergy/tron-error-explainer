export type MayHaveLanded = 'no' | 'possible' | 'yes'

export type NextStep =
  /** Send the same signed transaction again. The txID stays the same, so it cannot be paid twice. */
  | 'resend_same_bytes'
  /** Look up the txID with wallet/gettransactioninfobyid before you do anything else. */
  | 'check_status_first'
  /** Build, sign and send a new transaction. */
  | 'rebuild'
  /** Something in the request, the account or the contract must change first. */
  | 'fix_request'
  | 'wait_and_retry'
  | 'none'

export interface Explanation {
  /** The code as TRON spells it (also BANDWITH_ERROR), HTTP_429 and similar, or UNKNOWN. */
  code: string
  /** The decoded message or revert reason, if the input holds one. */
  reason?: string
  meaning: string
  cause: string
  /** About this one reply only. An earlier attempt or another node may have accepted the same bytes. */
  mayHaveLanded: MayHaveLanded
  nextStep: NextStep
  /** Link to the java-tron source or to the docs page behind this explanation. */
  source: string
}

export interface AbiParam {
  name?: string
  type: string
  components?: readonly AbiParam[]
}

export interface AbiItem {
  type?: string
  name?: string
  inputs?: readonly AbiParam[]
}

export interface ExplainOptions {
  /** ABI of the contract, to name custom errors. For the ABI from wallet/getcontract pass `abi.entrys`. */
  abi?: readonly AbiItem[]
}

/**
 * Integers are decimal strings, addresses are TRON hex (41...), bytes are 0x hex, tuples and arrays are arrays.
 */
export type DecodedValue = string | boolean | DecodedValue[]

export interface DecodedRevert {
  kind: 'error_string' | 'panic' | 'custom' | 'empty' | 'unknown'
  reason?: string
  selector?: string
  args?: DecodedValue[]
}

export interface Match {
  exact?: string
  contains?: string[]
}

export interface Row {
  id: string
  group: string
  code: string
  match?: Match[]
  distinctive?: boolean
  meaning: string
  cause: string
  mayHaveLanded: MayHaveLanded
  nextStep: NextStep
  source: string
}

export interface Table {
  javaTronCommit: string
  rows: Row[]
  panics: Record<string, string>
}
