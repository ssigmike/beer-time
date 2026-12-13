// Random number sources for the Beer Time engine.
// Every source exposes below(n): an unbiased integer in [0, n), n <= 2^31.

const TWO32 = 4294967296;

function belowFrom(next) {
  return (n) => {
    if (!(n > 0)) throw new RangeError(`below(${n})`);
    const limit = TWO32 - (TWO32 % n); // rejection sampling removes modulo bias
    let x;
    do x = next(); while (x >= limit);
    return x % n;
  };
}

// Production RNG: the platform CSPRNG (Web Crypto in browsers, globalThis.crypto in Node 19+).
export function cryptoRng(cryptoObj = globalThis.crypto) {
  if (!cryptoObj?.getRandomValues) throw new Error('No crypto.getRandomValues available');
  const buf = new Uint32Array(1024);
  let i = buf.length;
  const next = () => {
    if (i >= buf.length) { cryptoObj.getRandomValues(buf); i = 0; }
    return buf[i++];
  };
  return { kind: 'crypto', next, below: belowFrom(next) };
}

// Fast deterministic RNG for tests and simulations only (xoshiro128**). Never use for real play.
export function seededRng(seed = 1) {
  let s = seed >>> 0;
  const sm = () => {
    s = (s + 0x9e3779b9) >>> 0;
    let z = s;
    z = Math.imul(z ^ (z >>> 16), 0x85ebca6b) >>> 0;
    z = Math.imul(z ^ (z >>> 13), 0xc2b2ae35) >>> 0;
    return (z ^ (z >>> 16)) >>> 0;
  };
  let a = sm(), b = sm(), c = sm(), d = sm();
  const rotl = (x, k) => (x << k) | (x >>> (32 - k));
  const next = () => {
    const r = Math.imul(rotl(Math.imul(b, 5), 7), 9) >>> 0;
    const t = b << 9;
    c ^= a; d ^= b; b ^= c; a ^= d; c ^= t; d = rotl(d, 11);
    return r;
  };
  return { kind: 'seeded', next, below: belowFrom(next) };
}
