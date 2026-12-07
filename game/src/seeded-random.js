// Seeded randomness: the whole archipelago derives from one mission seed,
// so charted routes and staged screenshots reproduce exactly.

export function hashSeedText(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function makeRng(seed) {
  let state = (typeof seed === 'string' ? hashSeedText(seed) : seed >>> 0) || 1;
  return {
    next() {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      state >>>= 0;
      return state / 4294967296;
    },
    range(low, high) {
      return low + this.next() * (high - low);
    },
    int(low, high) {
      return Math.floor(this.range(low, high + 1));
    },
    pick(list) {
      return list[Math.floor(this.next() * list.length)];
    },
    chance(p) {
      return this.next() < p;
    },
  };
}

export function makeValueNoise(seed) {
  const rng = makeRng(seed);
  const table = new Float32Array(512);
  for (let i = 0; i < table.length; i++) table[i] = rng.next();
  function lattice(ix, iy) {
    return table[((ix * 73 + iy * 149) & 511 + 512) & 511];
  }
  function smooth(t) {
    return t * t * (3 - 2 * t);
  }
  return {
    at(x, y) {
      const ix = Math.floor(x);
      const iy = Math.floor(y);
      const fx = smooth(x - ix);
      const fy = smooth(y - iy);
      const a = lattice(ix, iy);
      const b = lattice(ix + 1, iy);
      const c = lattice(ix, iy + 1);
      const d = lattice(ix + 1, iy + 1);
      return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
    },
    ridge(x, y, octaves) {
      let sum = 0;
      let amp = 1;
      let freq = 1;
      let norm = 0;
      for (let o = 0; o < octaves; o++) {
        sum += this.at(x * freq, y * freq) * amp;
        norm += amp;
        amp *= 0.55;
        freq *= 2.1;
      }
      return sum / norm;
    },
  };
}

export function shuffledCopy(rng, list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng.next() * (i + 1));
    const tmp = out[i];
    out[i] = out[j];
    out[j] = tmp;
  }
  return out;
}
