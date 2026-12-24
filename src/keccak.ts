const MASK = (1n << 64n) - 1n
const RATE = 136

const rotate = (value: bigint, bits: number): bigint => ((value << BigInt(bits)) | (value >> BigInt(64 - bits))) & MASK

function permute(state: bigint[]): void {
  const at = (x: number, y: number): bigint => state[(x % 5) + 5 * (y % 5)] ?? 0n
  let register = 1
  for (let round = 0; round < 24; round++) {
    const columns = [0, 1, 2, 3, 4].map((x) => at(x, 0) ^ at(x, 1) ^ at(x, 2) ^ at(x, 3) ^ at(x, 4))
    for (let index = 0; index < 25; index++) {
      const x = index % 5
      state[index] = at(x, Math.floor(index / 5)) ^ (columns[(x + 4) % 5] ?? 0n) ^ rotate(columns[(x + 1) % 5] ?? 0n, 1)
    }
    let x = 1
    let y = 0
    let current = at(x, y)
    for (let step = 0; step < 24; step++) {
      ;[x, y] = [y, (2 * x + 3 * y) % 5]
      const next = at(x, y)
      state[x + 5 * y] = rotate(current, (((step + 1) * (step + 2)) / 2) % 64)
      current = next
    }
    for (let row = 0; row < 5; row++) {
      const line = [0, 1, 2, 3, 4].map((column) => at(column, row))
      for (let column = 0; column < 5; column++) {
        state[column + 5 * row] =
          (line[column] ?? 0n) ^ (~(line[(column + 1) % 5] ?? 0n) & MASK & (line[(column + 2) % 5] ?? 0n))
      }
    }
    for (let bit = 0; bit < 7; bit++) {
      register = ((register << 1) ^ ((register >> 7) * 0x71)) % 256
      if (register & 2) state[0] = (state[0] ?? 0n) ^ (1n << BigInt((1 << bit) - 1))
    }
  }
}

/** First 4 bytes of the Keccak-256 hash of an ASCII signature such as `transfer(address,uint256)`. */
export function selectorOf(signature: string): string {
  const input = new TextEncoder().encode(signature)
  const padded = new Uint8Array((Math.floor(input.length / RATE) + 1) * RATE)
  padded.set(input)
  padded[input.length] = (padded[input.length] ?? 0) ^ 0x01
  padded[padded.length - 1] = (padded[padded.length - 1] ?? 0) ^ 0x80
  const state = new Array<bigint>(25).fill(0n)
  for (let block = 0; block < padded.length; block += RATE) {
    for (let index = 0; index < RATE; index++) {
      const lane = Math.floor(index / 8)
      state[lane] = (state[lane] ?? 0n) ^ (BigInt(padded[block + index] ?? 0) << BigInt(8 * (index % 8)))
    }
    permute(state)
  }
  return [0, 1, 2, 3].map((index) => (((state[0] ?? 0n) >> BigInt(8 * index)) & 0xffn).toString(16).padStart(2, '0')).join('')
}
