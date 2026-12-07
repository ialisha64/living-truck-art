/**
 * Deterministic seeded randomness.
 * The same seed always produces the same design, so every artwork can be
 * reproduced exactly from its seed + settings.
 */

/** FNV-1a 32-bit hash of a string. */
export function hashString(str) {
  let h = 2166136261 >>> 0
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

/** Mulberry32: small, fast, well-distributed PRNG. Returns floats in [0, 1). */
function mulberry32(a) {
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Create a seeded random source.
 * `fork(label)` derives an independent stream so that, for example, changing
 * the feather count never reshuffles the petals.
 */
export function createRng(seed) {
  const key = String(seed)
  const next = mulberry32(hashString(key))
  const rng = {
    next,
    range: (a, b) => a + (b - a) * next(),
    int: (a, b) => Math.floor(a + (b - a + 1) * next()),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    chance: (p) => next() < p,
    /** Centered jitter in [-amount, amount]. */
    jitter: (amount) => (next() * 2 - 1) * amount,
    fork: (label) => createRng(`${key}::${label}`),
  }
  return rng
}

const SEED_CHARS = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'

/** A short, human-friendly seed such as "LTA-7KQ3P9". */
export function newSeed() {
  const bytes = new Uint32Array(6)
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes)
  else for (let i = 0; i < 6; i++) bytes[i] = Math.floor(Math.random() * 2 ** 32)
  let s = ''
  for (const b of bytes) s += SEED_CHARS[b % SEED_CHARS.length]
  return `LTA-${s}`
}
