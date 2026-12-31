// Rice physics. No drawing in here, so it also runs in Node (art-source/ricebake.mjs settles the starting piles with it).
// Every grain is a stiff rod with round ends (two joined points and a radius). Rods push each other apart, rub, pile up and go to sleep.
// Only grains you can see are simulated. The rice underneath is one solid "core" whose top the grains lie on.
export const R = 7.6, DEEP = 8.6, CR = 2.2, CH = 6.1, cupR = y => 2.95 + .35 * Math.max(0, Math.min(1, y / CH));
export const inner = y => y <= 0 ? R - CR : y < CR ? R - CR + Math.sqrt(CR * CR - (CR - y) ** 2) : R;
export const RAW = { r: .089, l: .50 }, COOKED = { r: .135, l: .62 }; // l is the distance between the two round ends
const G3 = 981, MARGIN = .07, SLEEPY = 2.2, REST = 14, PRESS = .3, CALM = [.25, .9]; /* seconds after the last push: from when the pile calms down, and when it is fully at rest */ // PRESS: a grain that lies on others is pressed down more softly, which keeps piles from squashing into each other

export class Grains {
  constructor(n, box) { // box: [x0,y0,z0,x1,y1,z1], the room the neighbour search covers
    this.n = n; this.P = new Float32Array(n * 6); this.Q = new Float32Array(n * 6); this.U = new Float32Array(n * 6); this.on = new Uint8Array(n); this.quiet = new Uint8Array(n); this.r = new Float32Array(n).fill(RAW.r); this.l = new Float32Array(n).fill(RAW.l); this.size = new Float32Array(n); this.tag = new Uint8Array(n);
    let s = 91; for (let i = 0; i < n; i++) { s = s * 16807 % 2147483647; this.size[i] = .88 + .2 * (s / 2147483647); this.l[i] *= this.size[i]; }
    this.box = box; this.pairs = new Int32Array(n * 36); this.np = 0; this.stale = true; this.at = new Float32Array(n * 6); this.next = new Int32Array(n); this.M = new Float32Array(n * 3); this.g = [0, -G3, 0]; this.mu = .5; this.damp = .4; this.still = new Float32Array(n); /* seconds since something last pushed each grain */ this.idle = 0; /* and since anything pushed any of them */ this.top = 220; /* no grain goes faster than this, cm a second */ this.g0 = [0, 0, 0]; this.free = Array.from({ length: n }, (_, i) => n - 1 - i); this.awake = 0; this.most = 4; this.fuss = .15; /* share of grains that may move far before the neighbour lists are made again */ this.hit = new Uint8Array(n); this.head = new Int32Array(1);
  }
  push() { this.still.fill(0); this.idle = 0; } // something is moving the whole pile: let it move freely
  grow(r, l) { if (r !== this.gr || l !== this.gl) { this.gr = r; this.gl = l; this.push(); } for (let i = 0; i < this.n; i++) { this.r[i] = r * (.94 + .06 * this.size[i]); this.l[i] = l * this.size[i]; } this.stale = true; }
  put(i, ax, ay, az, bx, by, bz, vx = 0, vy = 0, vz = 0) { const P = this.P, k = i * 6; P[k] = ax; P[k + 1] = ay; P[k + 2] = az; P[k + 3] = bx; P[k + 4] = by; P[k + 5] = bz; this.Q.set(P.subarray(k, k + 6), k); const U = this.U; U[k] = U[k + 3] = vx; U[k + 1] = U[k + 4] = vy; U[k + 2] = U[k + 5] = vz; if (!this.on[i]) this.on[i] = 1; this.quiet[i] = 0; this.tag[i] = 0; this.stale = true; this.still[i] = this.idle = 0; }
  add(...a) { const i = this.free.pop(); if (i === undefined) return -1; this.put(i, ...a); return i; }
  drop(i) { if (this.on[i]) { this.on[i] = 0; this.free.push(i); this.stale = true; } }
  clear() { this.on.fill(0); this.free = Array.from({ length: this.n }, (_, i) => this.n - 1 - i); this.np = 0; this.stale = true; }
  wake(x, z, r) { this.idle = 0; const P = this.P, q = r * r; for (let i = 0, k = 0; i < this.n; i++, k += 6) if (((P[k] + P[k + 3]) / 2 - x) ** 2 + ((P[k + 2] + P[k + 5]) / 2 - z) ** 2 < q) { this.quiet[i] = 0; this.still[i] = 0; } }
  wakeAll() { this.quiet.fill(0); this.push(); }
  neighbours() {
    const { n, P, on, box, next, l, r, quiet, at } = this; let big = 0; for (let i = 0; i < n; i++) if (on[i]) { const e = l[i] + 2 * r[i]; if (e > big) big = e; } const c = big + MARGIN, nx = Math.ceil((box[3] - box[0]) / c) + 2, ny = Math.ceil((box[4] - box[1]) / c) + 2, nz = Math.ceil((box[5] - box[2]) / c) + 2, tot = nx * ny * nz; if (this.head.length < tot) this.head = new Int32Array(tot); const H = this.head; H.fill(-1);
    const cell = (v, lo, m) => { const k = 1 + Math.floor((v - lo) / c); return k < 1 ? 1 : k > m - 2 ? m - 2 : k; }; at.set(this.Q); this.age = 0; const M = this.M; for (let i = 0, k = 0, m = 0; i < n; i++, k += 6, m += 3) { M[m] = (P[k] + P[k + 3]) / 2; M[m + 1] = (P[k + 1] + P[k + 4]) / 2; M[m + 2] = (P[k + 2] + P[k + 5]) / 2; } let np = 0; const pairs = this.pairs, cap = pairs.length - 2, R2 = c * c;
    for (let round = 0; round < 2; round++) for (let i = 0, k = 0; i < n; i++, k += 6) { if (!on[i] || (quiet[i] >= REST) !== (round === 1)) continue; const mx = M[i * 3], my = M[i * 3 + 1], mz = M[i * 3 + 2], X = cell(mx, box[0], nx), Y = cell(my, box[1], ny), Z = cell(mz, box[2], nz), hx = (P[k + 3] - P[k]), hy = P[k + 4] - P[k + 1], hz = P[k + 5] - P[k + 2], hh = hx * hx + hy * hy + hz * hz || 1;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (let d = -1; d <= 1; d++) for (let j = H[(X + a) + nx * ((Y + b) + ny * (Z + d))]; j >= 0; j = next[j]) {
        const J = j * 3, ex = M[J] - mx, ey = M[J + 1] - my, ez = M[J + 2] - mz, d2 = ex * ex + ey * ey + ez * ez; if (d2 > R2) continue; const m = j * 6; const u = ex * hx + ey * hy + ez * hz, reach = l[j] / 2 + r[i] + r[j] + MARGIN; if (d2 - u * u / hh > reach * reach) continue; const jx = P[m + 3] - P[m], jy = P[m + 4] - P[m + 1], jz = P[m + 5] - P[m + 2], uj = ex * jx + ey * jy + ez * jz, rj = l[i] / 2 + r[i] + r[j] + MARGIN; if (d2 - uj * uj / (jx * jx + jy * jy + jz * jz || 1) > rj * rj) continue;
        const t = r[i] + r[j] + MARGIN; if (np < cap && this.gap2(k, m) < t * t) { pairs[np++] = i; pairs[np++] = j; } }
      const h = X + nx * (Y + ny * Z); if (!round) { next[i] = H[h]; H[h] = i; } } // sleeping grains only look for moving ones
    this.np = np; this.stale = false; this.builds = (this.builds || 0) + 1;
  }
  gap2(a, b) { // squared distance between two rods
    const P = this.P; const ux = P[a + 3] - P[a], uy = P[a + 4] - P[a + 1], uz = P[a + 5] - P[a + 2], vx = P[b + 3] - P[b], vy = P[b + 4] - P[b + 1], vz = P[b + 5] - P[b + 2], wx = P[a] - P[b], wy = P[a + 1] - P[b + 1], wz = P[a + 2] - P[b + 2], A = ux * ux + uy * uy + uz * uz, E = vx * vx + vy * vy + vz * vz, F = vx * wx + vy * wy + vz * wz, C = ux * wx + uy * wy + uz * wz, B = ux * vx + uy * vy + uz * vz, D = A * E - B * B;
    let s = D > 1e-9 ? (B * F - C * E) / D : .5; s = s < 0 ? 0 : s > 1 ? 1 : s; let t = (B * s + F) / (E || 1); if (t < 0) { t = 0; s = -C / (A || 1); s = s < 0 ? 0 : s > 1 ? 1 : s; } else if (t > 1) { t = 1; s = (B - C) / (A || 1); s = s < 0 ? 0 : s > 1 ? 1 : s; }
    const nX = wx + ux * s - vx * t, nY = wy + uy * s - vy * t, nZ = wz + uz * s - vz * t; return nX * nX + nY * nY + nZ * nZ;
  }
  touchAll(mu, h) { const slip = (7 * h) ** 2;
    const { P, Q, r, pairs, np, quiet, hit, still } = this;
    for (let p = 0; p < np; p += 2) { const i = pairs[p], j = pairs[p + 1], qi = quiet[i] >= REST, qj = quiet[j] >= REST; if (qi && qj) continue; const a = i * 6, b = j * 6; const ux = P[a + 3] - P[a], uy = P[a + 4] - P[a + 1], uz = P[a + 5] - P[a + 2], vx = P[b + 3] - P[b], vy = P[b + 4] - P[b + 1], vz = P[b + 5] - P[b + 2], wx = P[a] - P[b], wy = P[a + 1] - P[b + 1], wz = P[a + 2] - P[b + 2], A = ux * ux + uy * uy + uz * uz, E = vx * vx + vy * vy + vz * vz, F = vx * wx + vy * wy + vz * wz, C = ux * wx + uy * wy + uz * wz, B = ux * vx + uy * vy + uz * vz, D = A * E - B * B;
    let sA = D > 1e-9 ? (B * F - C * E) / D : .5; sA = sA < 0 ? 0 : sA > 1 ? 1 : sA; let tB = (B * sA + F) / (E || 1); if (tB < 0) { tB = 0; sA = -C / (A || 1); sA = sA < 0 ? 0 : sA > 1 ? 1 : sA; } else if (tB > 1) { tB = 1; sA = (B - C) / (A || 1); sA = sA < 0 ? 0 : sA > 1 ? 1 : sA; } const nX = wx + ux * sA - vx * tB, nY = wy + uy * sA - vy * tB, nZ = wz + uz * sA - vz * tB; const d2 = nX * nX + nY * nY + nZ * nZ, t = r[i] + r[j]; if (d2 >= t * t) continue; hit[i] = hit[j] = 3; const d = Math.sqrt(d2) || 1e-5; let nx = nX / d, ny = nY / d, nz = nZ / d; if (d < .35 * t) { nx *= .3; nz *= .3; ny = P[a + 1] + P[a + 4] - P[b + 1] - P[b + 4] + (i > j ? .06 : -.06) > 0 ? 1 : -1; const e = 1 / Math.sqrt(nx * nx + 1 + nz * nz); nx *= e; ny *= e; nz *= e; } /* rods that crossed: the upper one goes up */ const s = sA, q = tB, pen = Math.min(.06, t - d);
      const wi = qi ? 0 : 1, wj = qj ? 0 : 1, s1 = 1 - s, q1 = 1 - q, W = wi * (s * s + s1 * s1) + wj * (q * q + q1 * q1), L = pen / W; let px = nx * L, py = ny * L, pz = nz * L;
      // rubbing: undo part of the sideways slip since the start of the step
      const dx = (P[a] - Q[a]) * s1 + (P[a + 3] - Q[a + 3]) * s - (P[b] - Q[b]) * q1 - (P[b + 3] - Q[b + 3]) * q, dy = (P[a + 1] - Q[a + 1]) * s1 + (P[a + 4] - Q[a + 4]) * s - (P[b + 1] - Q[b + 1]) * q1 - (P[b + 4] - Q[b + 4]) * q, dz = (P[a + 2] - Q[a + 2]) * s1 + (P[a + 5] - Q[a + 5]) * s - (P[b + 2] - Q[b + 2]) * q1 - (P[b + 5] - Q[b + 5]) * q, dn = dx * nx + dy * ny + dz * nz, tx = dx - dn * nx, ty = dy - dn * ny, tz = dz - dn * nz, tl = Math.sqrt(tx * tx + ty * ty + tz * tz);
      if (dx * dx + dy * dy + dz * dz > slip) { const t = Math.min(still[i], still[j]) + .04; if (still[i] > t) still[i] = t; if (still[j] > t) still[j] = t; } /* a real shove passes on, a tremble does not */
      if (tl > 1e-7) { const f = Math.min(1, mu * pen / tl) / W; px -= tx * f; py -= ty * f; pz -= tz * f; }
      if (wi) { P[a] += px * s1; P[a + 1] += py * s1; P[a + 2] += pz * s1; P[a + 3] += px * s; P[a + 4] += py * s; P[a + 5] += pz * s; } else if (pen > .012 && dx * dx + dy * dy + dz * dz > slip) quiet[i] = 0; if (wj) { P[b] -= px * q1; P[b + 1] -= py * q1; P[b + 2] -= pz * q1; P[b + 3] -= px * q; P[b + 4] -= py * q; P[b + 5] -= pz * q; } else if (pen > .012 && dx * dx + dy * dy + dz * dz > slip) quiet[j] = 0; }
  }
  stiff() { const { n, P, on, quiet, l } = this; for (let i = 0, k = 0; i < n; i++, k += 6) { if (!on[i] || quiet[i] >= REST) continue; const x = P[k + 3] - P[k], y = P[k + 4] - P[k + 1], z = P[k + 5] - P[k + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-5, f = (d - l[i]) / d / 2; P[k] += x * f; P[k + 1] += y * f; P[k + 2] += z * f; P[k + 3] -= x * f; P[k + 4] -= y * f; P[k + 5] -= z * f; } }
  // world: { point(P,Q,k,r,h), rod(sim,i,h)?, flow(x,y,z,out)? }
  step(dt, world, iters = 2) {
    const { n, P, Q, U, on, quiet, r, g, at } = this, parts = Math.max(1, Math.min(this.most, Math.ceil(dt / .0088))), h = Math.min(this.most > 1 ? .011 : .0167, dt / parts); let awake = 0; { const o = this.g0; if ((o[0] - g[0]) ** 2 + (o[1] - g[1]) ** 2 + (o[2] - g[2]) ** 2 > 4) { this.push(); o[0] = g[0]; o[1] = g[1]; o[2] = g[2]; } }
    for (let c = 0; c < parts; c++) {
      const keep = Math.exp(-this.damp * h), flow = world.flow; let far = 0, swept = 0; this.idle += h; const still = this.still, idle = this.idle, G2 = Math.hypot(g[0], g[1], g[2]) || 1, lift = G2 * h * .5;
      for (let i = 0, k = 0; i < n; i++, k += 6) { if (!on[i] || quiet[i] >= REST) { continue; } let gx = g[0], gy = g[1], gz = g[2], fx = 0, fy = 0, fz = 0, w = 0; if (this.hit[i]) { this.hit[i]--; gx *= PRESS; gy *= PRESS; gz *= PRESS; } if (flow && flow((P[k] + P[k + 3]) / 2, (P[k + 1] + P[k + 4]) / 2, (P[k + 2] + P[k + 5]) / 2, FL)) { gx *= .33; gy *= .33; gz *= .33; w = 1 - Math.exp(-FL[3] * h); if (FL[0] * FL[0] + FL[1] * FL[1] + FL[2] * FL[2] > 16) { still[i] = 0; swept++; } fx = FL[0]; fy = FL[1]; fz = FL[2]; }
        for (let e = k; e < k + 6; e += 3) { let vx = (U[e] + gx * h) * keep, vy = (U[e + 1] + gy * h) * keep, vz = (U[e + 2] + gz * h) * keep; if (w) { vx += (fx - vx) * w; vy += (fy - vy) * w; vz += (fz - vz) * w; } Q[e] = P[e]; Q[e + 1] = P[e + 1]; Q[e + 2] = P[e + 2]; P[e] += vx * h; P[e + 1] += vy * h; P[e + 2] += vz * h; const m = (Q[e] - at[e]) ** 2 + (Q[e + 1] - at[e + 1]) ** 2 + (Q[e + 2] - at[e + 2]) ** 2; if (m > MARGIN * MARGIN * .4) far++; } }
      if (this.stale || far > n * this.fuss || (far && ++this.age > 2)) this.neighbours();
      for (let it = 0; it < iters; it++) { this.touchAll(this.mu, h); this.stiff(); for (let i = 0, k = 0; i < n; i++, k += 6) { if (!on[i] || quiet[i] >= REST) continue; world.point(P, Q, k, r[i], h); world.point(P, Q, k + 3, r[i], h); if (world.rod) world.rod(this, i, h); } }
      this.stiff(); awake = 0;
      for (let i = 0, k = 0; i < n; i++, k += 6) { if (!on[i] || quiet[i] >= REST) continue; awake++; let m = 0; still[i] += h; const rest = still[i] > idle ? still[i] : idle;
        if (rest > CALM[0]) { const s0 = Math.min(1, (rest - CALM[0]) / (CALM[1] - CALM[0])), calm = 1 - .85 * s0 * s0, full = s0 >= 1; /* nothing has pushed the pile for a moment: whatever something holds up glides to a stop where it is, only grains still in the air go on falling */ const vx = (P[k] + P[k + 3] - Q[k] - Q[k + 3]) / 2 / h, vy = (P[k + 1] + P[k + 4] - Q[k + 1] - Q[k + 4]) / 2 / h, vz = (P[k + 2] + P[k + 5] - Q[k + 2] - Q[k + 5]) / 2 / h, gain = ((vx - (U[k] + U[k + 3]) / 2) * g[0] + (vy - (U[k + 1] + U[k + 4]) / 2) * g[1] + (vz - (U[k + 2] + U[k + 5]) / 2) * g[2]) / G2; if ((this.hit[i] || gain < lift) && vx * vx + vy * vy + vz * vz < 900) { if (full) { P.set(Q.subarray(k, k + 6), k); U.fill(0, k, k + 6); quiet[i] = 250; continue; } for (let e = k; e < k + 6; e++) P[e] = Q[e] + (P[e] - Q[e]) * calm; } }
        for (let e = k; e < k + 6; e += 3) { let x = (P[e] - Q[e]) / h, y = (P[e + 1] - Q[e + 1]) / h, z = (P[e + 2] - Q[e + 2]) / h; const v = x * x + y * y + z * z; if (v > this.top * this.top) { const f = this.top / Math.sqrt(v); x *= f; y *= f; z *= f; if (this.top < 220) { P[e] = Q[e] + x * h; P[e + 1] = Q[e + 1] + y * h; P[e + 2] = Q[e + 2] + z * h; } } U[e] = x; U[e + 1] = y; U[e + 2] = z; if (v > m) m = v; } if (m < SLEEPY * SLEEPY) { if (quiet[i] < 250) quiet[i]++; if (quiet[i] >= REST) U.fill(0, k, k + 6); else if (m < .3) for (let e = k; e < k + 6; e++) U[e] *= .5; } else if (m < 36 && quiet[i] > 0) quiet[i]--; else quiet[i] = 0; }
      if (swept > 30) this.idle = Math.min(this.idle, CALM[0]);
    }
    return this.awake = awake;
  }
  overlap() { const h = this.quiet.slice(); this.quiet.fill(0); this.neighbours(); let worst = 0, sum = 0, c = 0; for (let p = 0; p < this.np; p += 2) { const i = this.pairs[p], j = this.pairs[p + 1], t = this.r[i] + this.r[j], d = Math.sqrt(this.gap2(i * 6, j * 6)); if (d < t) { c++; sum += (t - d) / t; worst = Math.max(worst, (t - d) / t); } } this.quiet = h; this.stale = true; return { touching: c, mean: +(sum / (c || 1)).toFixed(3), worst: +worst.toFixed(3) }; }
}
const FL = [0, 0, 0, 0];

// push a point out along a normal, then rub it against the surface (which may itself be moving at v)
export function rub(P, Q, k, nx, ny, nz, pen, mu, vx = 0, vy = 0, vz = 0) {
  if (pen > .25) pen = .25; P[k] += nx * pen; P[k + 1] += ny * pen; P[k + 2] += nz * pen; const dx = P[k] - Q[k] - vx, dy = P[k + 1] - Q[k + 1] - vy, dz = P[k + 2] - Q[k + 2] - vz, dn = dx * nx + dy * ny + dz * nz, tx = dx - dn * nx, ty = dy - dn * ny, tz = dz - dn * nz, t = Math.sqrt(tx * tx + ty * ty + tz * tz); if (t < 1e-7) return; const f = Math.min(1, mu * pen / t); P[k] -= tx * f; P[k + 1] -= ty * f; P[k + 2] -= tz * f;
}
// inside of the pot: floor, rounded corner, wall
export function potWall(P, Q, k, r, mu) {
  const x = P[k], y = P[k + 1], z = P[k + 2], q = Math.sqrt(x * x + z * z); if (y > DEEP + r) return; if (y < CR && q > R - CR) { const a = q - (R - CR), b = y - CR, d = Math.sqrt(a * a + b * b), lim = CR - r; if (d > lim) { const n = a / d / (q || 1); rub(P, Q, k, -n * x, -b / d, -n * z, d - lim, mu); } return; }
  if (y < r) rub(P, Q, k, 0, 1, 0, r - y, mu); if (q > R - r && y > DEEP - .25) { rub(P, Q, k, 0, 1, 0, DEEP + .1 + r - y, .25); return; } if (q > R - r && q < R + 1.2) rub(P, Q, k, -x / q, 0, -z / q, q - R + r, mu);
}
export function coreTop(P, Q, k, r, top, mu, gx = 0, gz = 0) { const y = P[k + 1]; if (y < top + r) { const n = 1 / Math.sqrt(1 + gx * gx + gz * gz); rub(P, Q, k, -gx * n, n, -gz * n, (top + r - y) * n, mu); } }
// The measuring cup. In the cup's own space: heaped core inside, clear wall, rim, handle, and the saucer it stands on.
export class CupWorld {
  constructor() { this.reset(); this.stick = null; this.plate = true; this.h = 0; }
  reset() { this.lo = 9; this.hi = -9; this.level = CH - .42; this.rad = 1; this.on = true; }
  heap(x, z) { if (x > this.lo && x < this.hi) return 0; return 1.22 * Math.max(0, 1 - (x * x + z * z) / 9.6) ** .9; } // what the chopstick passed over is cut flat
  point = (P, Q, k, r, h) => {
    const x = P[k], z = P[k + 2], q = Math.sqrt(x * x + z * z) || 1e-5, y = P[k + 1];
    if (y < CH + r) { const w = cupR(y); if (q < w + .1) { // inside
      if (q > w - .05 - r && y < CH) rub(P, Q, k, -x / q, 0, -z / q, q - w + .05 + r, .35); if (y < r + .02) rub(P, Q, k, 0, 1, 0, r + .02 - y, .5); if (this.plate && y > CH - r && x > this.lo + .3 && x < this.hi - .3) rub(P, Q, k, 0, -1, 0, Math.min(.03, y - CH + r), .1);
      if (this.on) { const c = (cupR(Math.max(0, y)) - .42) * this.rad, top = this.level + this.heap(x, z), up = top + r - y, side = c + r - q; if (up > 0 && side > 0 && c > .2) { if (up < side || side > .3) rub(P, Q, k, 0, 1, 0, up, .8); else rub(P, Q, k, x / q, 0, z / q, side, .3); } } }
    else if (q < w + .38 + r) { if (y > CH - .12 && this.plate && x > this.lo && x < this.hi) { rub(P, Q, k, x / q * .8, .6, z / q * .8, Math.min(.06, w + .5 + r - q), 0); } else if (y > CH - .12) rub(P, Q, k, x / q * .5, .87, z / q * .5, Math.min(.1, CH + .1 + r - y), .1); else if (this.plate) rub(P, Q, k, x / q, 0, z / q, w + .3 + r - q > 0 ? w + .3 + r - q : 0, .2); }
    if (this.plate && x > 3.3 && x < 7.3 && z > -.75 && z < .75 && y > CH - .3 && y < CH + .1 + r) rub(P, Q, k, 0, 1, 0, CH + .1 + r - y, .4); }
    else if (this.on && q < 3) { const t = this.level + this.heap(x, z) + r - y; if (t > 0) rub(P, Q, k, 0, 1, 0, t, .8); }
    if (this.plate && P[k + 1] < 1.6) { const f = (q < 4 ? .5 : q < 8.5 ? .5 + .85 * Math.max(0, (q - 4.6) / 3.9) ** 1.8 : -.5) + r - P[k + 1]; if (f > 0) rub(P, Q, k, 0, 1, 0, f, .6); }
  };
  rod = (sim, i, h) => { const s = this.stick; if (s) capsule(sim, i, s.x, CH + .1 + s.r, -9, s.x, CH + .1 + s.r, 9, s.r, s.vx * h, 0, 0, .35); };
}
// push grain i out of a thick moving stick from a to b
export function capsule(sim, i, ax, ay, az, bx, by, bz, rad, vx, vy, vz, mu) {
  const P = sim.P, Q = sim.Q, k = i * 6, t = sim.r[i] + rad, ux = bx - ax, uy = by - ay, uz = bz - az, L = ux * ux + uy * uy + uz * uz; for (let e = k; e < k + 6; e += 3) { let s = ((P[e] - ax) * ux + (P[e + 1] - ay) * uy + (P[e + 2] - az) * uz) / L; s = s < 0 ? 0 : s > 1 ? 1 : s; const x = P[e] - ax - ux * s, y = P[e + 1] - ay - uy * s, z = P[e + 2] - az - uz * s, d = Math.sqrt(x * x + y * y + z * z) || 1e-5; if (d < t) { if (vx * vx + vy * vy + vz * vz > 1e-6) { sim.quiet[i] = 0; sim.still[i] = sim.idle = 0; } rub(P, Q, e, x / d, y / d, z / d, t - d, mu, vx, vy, vz); } }
}
// push grain i out of a flat moving blade. o centre, u wide direction, n thin direction, v along the blade; half sizes a, b, c
export function blade(sim, i, B, h) {
  const P = sim.P, Q = sim.Q, k = i * 6, r = sim.r[i]; for (let e = k; e < k + 6; e += 3) { const x = P[e] - B.o[0], y = P[e + 1] - B.o[1], z = P[e + 2] - B.o[2], v = x * B.v[0] + y * B.v[1] + z * B.v[2]; if (v < -r || v > B.c) continue; const u = x * B.u[0] + y * B.u[1] + z * B.u[2], a = B.a * (v < 1.2 ? .75 + .2 * v : 1) + r; if (u > a || u < -a) continue; const w = x * B.n[0] + y * B.n[1] + z * B.n[2], b = B.b + r; if (w > b || w < -b) continue; if (B.vel[0] ** 2 + B.vel[1] ** 2 + B.vel[2] ** 2 > .5) { sim.quiet[i] = 0; sim.still[i] = sim.idle = 0; } const s = w > 0 ? 1 : -1; rub(P, Q, e, B.n[0] * s, B.n[1] * s, B.n[2] * s, b - Math.abs(w), .3, B.vel[0] * h, B.vel[1] * h, B.vel[2] * h); }
}
const BOWL = [[0, 1], [2, 1.05], [4.4, 1.6], [5.9, 3.1], [6.9, 5.1], [7.42, 6.6], [7.55, 7.1]];
export const lumps = (x, z) => Math.sin(x * 1.3 + 1.3) * Math.cos(z * 1.15 - .4) * .5 + Math.sin(x * 2.1 - z * 1.7) * .32 + Math.sin(x * 3.4 + z * 2.9 + 2) * .18;
export class BowlWorld { constructor(q) { this.h = 3.5 - 1.9 * Math.max(0, q) - .7 * Math.max(0, -q); this.l = .55 - .4 * Math.max(0, q); } top(x, z) { const u = Math.min(1, Math.hypot(x, z) / 6.7); return 5.75 + this.h * (.62 * Math.sqrt(1 - u * u * .98) + .38 * (1 - u)) - .35 + lumps(x, z) * this.l * (1 - u * u); }
  point = (P, Q, k, r) => { const x = P[k], z = P[k + 2], q = Math.hypot(x, z) || 1e-5, y = P[k + 1]; for (let i = 1; i < 7; i++) { const a = BOWL[i - 1], b = BOWL[i]; if (y < b[1] || i === 6) { if (y > 7.2) break; const w = a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]), n = Math.hypot(b[1] - a[1], b[0] - a[0]), nx = (b[1] - a[1]) / n, ny = (b[0] - a[0]) / n, pen = (q - w) * nx + r; if (pen > 0) rub(P, Q, k, -x / q * nx, ny, -z / q * nx, pen, .6); break; } } const t = this.top(x, z), e = .2; coreTop(P, Q, k, r, t, .95, (this.top(x + e, z) - t) / e, (this.top(x, z + e) - t) / e); }; }
