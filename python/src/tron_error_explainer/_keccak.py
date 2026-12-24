from __future__ import annotations

_MASK = (1 << 64) - 1
_RATE = 136


def _rotate(value: int, bits: int) -> int:
    return ((value << bits) | (value >> (64 - bits))) & _MASK


def _permute(state: list[int]) -> None:
    register = 1
    for _ in range(24):
        columns = [state[x] ^ state[x + 5] ^ state[x + 10] ^ state[x + 15] ^ state[x + 20] for x in range(5)]
        for index in range(25):
            state[index] ^= columns[(index + 4) % 5] ^ _rotate(columns[(index + 1) % 5], 1)
        x, y = 1, 0
        current = state[1]
        for step in range(24):
            x, y = y, (2 * x + 3 * y) % 5
            position = x + 5 * y
            current, state[position] = state[position], _rotate(current, ((step + 1) * (step + 2) // 2) % 64)
        for row in range(0, 25, 5):
            line = state[row : row + 5]
            for column in range(5):
                state[row + column] = line[column] ^ (~line[(column + 1) % 5] & _MASK & line[(column + 2) % 5])
        for bit in range(7):
            register = ((register << 1) ^ ((register >> 7) * 0x71)) % 256
            if register & 2:
                state[0] ^= 1 << ((1 << bit) - 1)


def selector_of(signature: str) -> str:
    """First 4 bytes of the Keccak-256 hash of a signature such as ``transfer(address,uint256)``."""
    data = signature.encode("utf-8", "replace")
    padded = bytearray(data + bytes(_RATE - len(data) % _RATE))
    padded[len(data)] ^= 0x01
    padded[-1] ^= 0x80
    state = [0] * 25
    for block in range(0, len(padded), _RATE):
        for lane in range(_RATE // 8):
            start = block + lane * 8
            state[lane] ^= int.from_bytes(padded[start : start + 8], "little")
        _permute(state)
    return state[0].to_bytes(8, "little")[:4].hex()
