// Season 3 "PAINT RACE" simulation — deterministic, runs in node (require) and in the browser (<script>).
// Rule: a tile you touch becomes your colour (you can steal tiles). When no empty tile is left, the colour
// with the most tiles wins. Equal balls, no abilities, no knockouts.
(function (root) {
  const W = 540, H = 960, CX = 270, CY = 548;
  const DT = 1 / 60, SUB = 4;
  const CFG = { side: 18, apothem: 214, spd: 285, br: 10, paint: 15, home: 0.86, turn: 3.2, tmax: 40 };

  function rng(seed) { let a = (seed * 2654435761) | 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // ---- arena shapes as signed distance functions (negative = inside), centred at (CX,CY) ----
  const SHAPES = {
    hex(x, y, r) { // flat top/bottom hexagon, r = apothem
      let px = Math.abs(x), py = Math.abs(y); const kx = -0.866025404, ky = 0.5, kz = 0.577350269;
      const d = 2 * Math.min(kx * py + ky * px, 0); // rotated so flat edges are top/bottom
      let qx = py - d * kx, qy = px - d * ky;
      const cl = Math.max(-kz * r, Math.min(kz * r, qx)); qx -= cl; qy -= r;
      return Math.hypot(qx, qy) * Math.sign(qy);
    },
    circle(x, y, r) { return Math.hypot(x, y) - r * 1.06; },
    roundsq(x, y, r) { const k = r * 0.93, c = 60, qx = Math.abs(x) - (k - c), qy = Math.abs(y) - (k - c); return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - c; },
  };

  function buildCells(shape, side, r) {
    const h = side * Math.sqrt(3) / 2, cells = [], f = SHAPES[shape];
    const rows = Math.ceil(2 * r * 1.3 / h) + 2, cols = Math.ceil(2 * r * 1.3 / (side / 2)) + 4;
    for (let j = -rows / 2 | 0; j <= rows / 2; j++) for (let k = -cols / 2 | 0; k <= cols / 2; k++) {
      const up = ((k + j) & 1) === 0, xl = k * side / 2 - side / 2, yt = j * h - h / 2, yb = yt + h;
      const cx = xl + side / 2, cy = up ? yb - h / 3 : yt + h / 3;
      if (f(cx, cy, r) > -3) continue;
      const v = up ? [[xl, yb], [xl + side, yb], [xl + side / 2, yt]] : [[xl, yt], [xl + side, yt], [xl + side / 2, yb]];
      cells.push({ x: cx + CX, y: cy + CY, v: v.map(([a, b]) => [a + CX, b + CY]) });
    }
    return cells;
  }

  const COLN = 3;
  function createSim(seed, opt = {}) {
    const o = Object.assign({}, CFG, opt), shape = o.shape || 'hex', R = rng(seed);
    const f = SHAPES[shape], sdf = (x, y) => f(x - CX, y - CY, o.apothem);
    const cells = buildCells(shape, o.side, o.apothem), N = cells.length;
    const own = new Int8Array(N).fill(-1), count = new Array(COLN).fill(0);
    const G = 24, grid = new Map(); // spatial hash
    cells.forEach((c, i) => { const key = ((c.x / G) | 0) * 1000 + ((c.y / G) | 0); if (!grid.has(key)) grid.set(key, []); grid.get(key).push(i); });
    const balls = [];
    for (let c = 0; c < COLN; c++) { // start near the centre, pointing outward, evenly spaced + jitter
      const a = -Math.PI / 2 + c * 2 * Math.PI / COLN + (R() - 0.5) * 0.9, d = 40 + R() * 30, va = a + (R() - 0.5) * 1.6;
      balls.push({ c, x: CX + Math.cos(a) * d, y: CY + Math.sin(a) * d, vx: Math.cos(va) * o.spd, vy: Math.sin(va) * o.spd });
    }
    const s = { seed, o, sdf, cells, N, own, count, balls, t: 0, filled: 0, events: [], leader: -1, leadLog: [], done: false, winner: null, winT: null, R, grid, G, flash: new Float32Array(N) };
    for (const b of balls) paint(s, b);
    s.events.length = 0;
    return s;
  }

  function paint(s, b) {
    const { G, grid, cells, own, count, o } = s, gx = (b.x / G) | 0, gy = (b.y / G) | 0, r2 = o.paint * o.paint;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
      const L = grid.get((gx + dx) * 1000 + gy + dy); if (!L) continue;
      for (const i of L) { const c = cells[i], ex = c.x - b.x, ey = c.y - b.y; if (ex * ex + ey * ey > r2) continue;
        const prev = own[i]; if (prev === b.c) continue;
        if (prev === -1) s.filled++; else { count[prev]--; s.events.push({ type: 'steal', c: b.c, from: prev, i }); }
        own[i] = b.c; count[b.c]++; s.flash[i] = 1; s.events.push({ type: 'paint', c: b.c, i, fresh: prev === -1 }); }
    }
  }

  function nearestEmpty(s, b) {
    let best = -1, bd = 1e18; const { cells, own } = s;
    for (let i = 0; i < s.N; i++) if (own[i] === -1) { const dx = cells[i].x - b.x, dy = cells[i].y - b.y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = i; } }
    return best;
  }

  function step(s) {
    if (s.done) return;
    const o = s.o, h = DT / SUB;
    const homing = s.filled / s.N >= o.home;
    for (let k = 0; k < SUB; k++) {
      for (const b of s.balls) {
        if (homing && k === 0) { const i = nearestEmpty(s, b); if (i >= 0) {
          const ta = Math.atan2(s.cells[i].y - b.y, s.cells[i].x - b.x), va = Math.atan2(b.vy, b.vx);
          let da = ta - va; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
          const na = va + Math.max(-o.turn * DT, Math.min(o.turn * DT, da)); b.vx = Math.cos(na) * o.spd; b.vy = Math.sin(na) * o.spd; } }
        b.x += b.vx * h; b.y += b.vy * h;
        const d = s.sdf(b.x, b.y);
        if (d > -o.br) { const e = 0.5, nx = (s.sdf(b.x + e, b.y) - s.sdf(b.x - e, b.y)), ny = (s.sdf(b.x, b.y + e) - s.sdf(b.x, b.y - e)), nl = Math.hypot(nx, ny) || 1;
          const ux = nx / nl, uy = ny / nl; b.x -= ux * (d + o.br); b.y -= uy * (d + o.br);
          const dot = b.vx * ux + b.vy * uy;
          if (dot > 0) { b.vx -= 2 * dot * ux; b.vy -= 2 * dot * uy; const j = (s.R() - 0.5) * 0.35, ca = Math.cos(j), sa = Math.sin(j);
            const vx = b.vx * ca - b.vy * sa; b.vy = b.vx * sa + b.vy * ca; b.vx = vx; s.events.push({ type: 'wall', c: b.c }); } }
      }
      for (let i = 0; i < s.balls.length; i++) for (let j = i + 1; j < s.balls.length; j++) {
        const a = s.balls[i], b = s.balls[j], dx = b.x - a.x, dy = b.y - a.y, dd = Math.hypot(dx, dy), m = 2 * o.br;
        if (dd < m && dd > 0) { const ux = dx / dd, uy = dy / dd, ov = (m - dd) / 2; a.x -= ux * ov; a.y -= uy * ov; b.x += ux * ov; b.y += uy * ov;
          const va = a.vx * ux + a.vy * uy, vb = b.vx * ux + b.vy * uy; if (va - vb > 0) { a.vx += (vb - va) * ux; a.vy += (vb - va) * uy; b.vx += (va - vb) * ux; b.vy += (va - vb) * uy; s.events.push({ type: 'bump', c: a.c, d: b.c }); } }
      }
      for (const b of s.balls) { const sp = Math.hypot(b.vx, b.vy) || 1; b.vx *= o.spd / sp; b.vy *= o.spd / sp; paint(s, b); }
    }
    if (o.event && !s.wiped && s.t >= o.event) { // H7: one zone is wiped back to empty
      s.wiped = true; let bx = 0, by = 0, tries = 0; do { const a = s.R() * 2 * Math.PI, d = s.R() * o.apothem * 0.55; bx = CX + Math.cos(a) * d; by = CY + Math.sin(a) * d; tries++; } while (s.sdf(bx, by) > -100 && tries < 50);
      const rr = (o.wipeR || 100) ** 2; let n = 0;
      for (let i = 0; i < s.N; i++) { const c = s.cells[i], dx = c.x - bx, dy = c.y - by; if (dx * dx + dy * dy <= rr && s.own[i] >= 0) { s.count[s.own[i]]--; s.own[i] = -1; s.filled--; s.flash[i] = 1; n++; } }
      s.wipe = { x: bx, y: by, r: Math.sqrt(rr), t: s.t, n }; s.events.push({ type: 'wipe', n });
    }
    s.t += DT;
    for (let i = 0; i < s.N; i++) if (s.flash[i] > 0) s.flash[i] = Math.max(0, s.flash[i] - DT / 0.18);
    const mx = Math.max(...s.count), L = s.count.indexOf(mx);   // hysteresis: a new leader must be ahead by >= 1% of the arena
    if (L !== s.leader && (s.leader === -1 || mx - s.count[s.leader] >= Math.ceil(0.01 * s.N))) { if (s.leader !== -1) s.events.push({ type: 'lead', c: L }); s.leadLog.push([+s.t.toFixed(2), L, +(s.filled / s.N).toFixed(3)]); s.leader = L; }
    if (s.filled >= s.N || s.t >= o.tmax) { s.done = true; s.winT = s.t; const m2 = Math.max(...s.count); s.winner = s.filled >= s.N && s.count.filter(x => x === m2).length === 1 ? s.count.indexOf(m2) : null; s.events.push({ type: 'end', c: s.winner }); }
  }

  const pct = (s, c) => 100 * s.count[c] / s.N;
  function evaluate(seed, opt) { // grade a seed without rendering
    const s = createSim(seed, opt); const shares = [];
    while (!s.done) { step(s); s.events.length = 0; if (Math.round(s.t * 60) % 30 === 0) shares.push([+s.t.toFixed(1), +(100 * s.filled / s.N).toFixed(1), ...s.count.map(x => +(100 * x / s.N).toFixed(1))]); }
    const late = s.leadLog.filter(l => l[2] >= 0.8 && l !== s.leadLog[0]).length;
    const at = f => { let L = null; for (const l of s.leadLog) if (l[2] <= f) L = l[1]; return L; };
    const flip80 = at(0.8) !== s.winner, flip90 = at(0.9) !== s.winner;
    const fin = s.count.map(x => 100 * x / s.N).sort((a, b) => b - a);
    return { sd: seed, w: s.winner, T: +s.winT.toFixed(2), changes: s.leadLog.length - 1, late, flip80, flip90, margin: +(fin[0] - fin[1]).toFixed(1), N: s.N, leadLog: s.leadLog, shares };
  }

  const api = { W, H, CX, CY, DT, CFG, SHAPES, createSim, step, pct, evaluate, rng };
  if (typeof module !== 'undefined') module.exports = api; else root.S3 = api;
})(this);
