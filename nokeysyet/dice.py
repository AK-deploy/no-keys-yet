"""Seeded dice. SHA-256 in counter mode, so a shift cannot be guessed back from what an agent sees."""

import hashlib


class Dice:
    def __init__(self, seed: str):
        self.seed = str(seed)
        self.block = 0
        self.pool: list[int] = []

    def u32(self) -> int:
        if not self.pool:
            digest = hashlib.sha256(f"{self.seed}/{self.block}".encode()).digest()
            self.block += 1
            self.pool = [int.from_bytes(digest[i : i + 4], "big") for i in range(0, 32, 4)]
        return self.pool.pop(0)

    def below(self, n: int) -> int:
        return self.u32() % n

    def between(self, low: int, high: int) -> int:
        return low + self.below(high - low + 1)

    def pick(self, items):
        return items[self.below(len(items))]

    def shuffle(self, items: list) -> list:
        out = list(items)
        for i in range(len(out) - 1, 0, -1):
            j = self.below(i + 1)
            out[i], out[j] = out[j], out[i]
        return out


def commitment(seed: str) -> str:
    """Published when a shift starts. The seed itself is shown only when it ends."""
    return hashlib.sha256(f"no-keys-yet:{seed}".encode()).hexdigest()
