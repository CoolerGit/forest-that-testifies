// The walkable map: real OSM and GBIF geometry projected to metres, drawn as cached tiles.
import { insideEdges } from './geo.js';

const M_LAT = 110574;
const M_LON = 111320 * Math.cos((3.13 * Math.PI) / 180);
export const TILE = 128; // metres per cached tile
export const CORRIDOR_HALF = 17; // half-width of the cleared strip around the road, metres
const ROAD_HALF = 4.5;
const CELL = 8; // tree placement grid, metres

const bboxOf = (pts, pad = 0) => {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const [x, y] of pts) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); }
  return [a - pad, b - pad, c + pad, d + pad];
};
const hits = (bb, x0, y0, x1, y1) => bb[0] < x1 && bb[2] > x0 && bb[1] < y1 && bb[3] > y0;

export function lineDist(px, py, pts) {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    const t = len2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2)) : 0;
    best = Math.min(best, Math.hypot(px - ax - t * dx, py - ay - t * dy));
  }
  return best;
}

const ringEdges = (pts) => pts.slice(1).map((p, i) => [pts[i], p]);

// Points every `step` metres along a polyline, with the unit normal of their segment.
function walkAlong(pts, step) {
  const out = [];
  let carry = 0;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
    const len = Math.hypot(bx - ax, by - ay);
    const nx = -(by - ay) / len, ny = (bx - ax) / len;
    for (let s = carry; s < len; s += step) out.push({ x: ax + ((bx - ax) * s) / len, y: ay + ((by - ay) * s) / len, nx, ny });
    carry = (step - ((len - carry) % step)) % step;
  }
  return out;
}

export function buildWorld(ev) {
  const lons = ev.plants.map((p) => p.lon), lats = ev.plants.map((p) => p.lat);
  const lon0 = (Math.min(...lons) + Math.max(...lons)) / 2;
  const lat0 = (Math.min(...lats) + Math.max(...lats)) / 2;
  const P = ([lon, lat]) => [(lon - lon0) * M_LON, -(lat - lat0) * M_LAT];

  const plants = ev.plants.map((p, i) => {
    const [x, y] = P([p.lon, p.lat]);
    return { ...p, x, y, phase: i * 1.7, gallery: ev.gallery?.[p.species] || [] };
  });
  const pb = bboxOf(plants.map((p) => [p.x, p.y]), 220);
  const bounds = { x0: pb[0], y0: pb[1], x1: pb[2], y1: pb[3] };
  const lines = (arr, key) =>
    arr.map((o) => ({ name: o.name, pts: o[key].map(P) }))
      .map((o) => ({ ...o, bb: bboxOf(o.pts) }))
      .filter((o) => hits(o.bb, pb[0] - 150, pb[1] - 150, pb[2] + 150, pb[3] + 150));

  const water = lines(ev.water, 'ring').map((w) => ({ ...w, edges: ringEdges(w.pts) }));
  const road = ev.corridor.line.map(P);
  const edges = ev.forest.edges.map(([a, b]) => [P(a), P(b)]);
  const inside = (x, y) => insideEdges([x, y], edges);
  const offset = (d) => walkAlong(road, 3).map((s) => [s.x + s.nx * d, s.y + s.ny * d]);

  // Start beside the middle of the road, on the forest side.
  const along = walkAlong(road, 2);
  const mid = along[Math.floor(along.length / 2)];
  const side = inside(mid.x + mid.nx * 40, mid.y + mid.ny * 40) ? 1 : -1;

  return {
    plants, bounds, edges, inside, road, water,
    trails: lines(ev.trails, 'line'),
    streams: lines(ev.streams, 'line'),
    roadBB: bboxOf(road, CORRIDOR_HALF + 6),
    tape: [offset(CORRIDOR_HALF), offset(-CORRIDOR_HALF)],
    ruts: [offset(9), offset(-9)],
    stakes: walkAlong(road, 24).flatMap((s) => [1, -1].map((k) => [s.x + s.nx * CORRIDOR_HALF * k, s.y + s.ny * CORRIDOR_HALF * k])),
    spawn: [mid.x + mid.nx * 30 * side, mid.y + mid.ny * 30 * side],
    roadDist: (x, y) => lineDist(x, y, road),
    project: P,
  };
}

// Colours come from the design tokens in style.css; the world only mixes them.
export function palette() {
  const cs = getComputedStyle(document.documentElement);
  const T = {};
  for (const n of ['ink', 'canopy', 'fern', 'laterite', 'survey', 'label', 'paper', 'rule']) {
    const h = cs.getPropertyValue(`--${n}`).trim();
    T[n] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  }
  const mix = (a, b, t, al = 1) => `rgba(${T[a].map((c, i) => Math.round(c + (T[b][i] - c) * t)).join(',')},${al})`;
  const tok = (n, al = 1) => mix(n, n, 0, al);
  return {
    T, mix, tok,
    rgb: (a, b, t) => T[a].map((c, i) => Math.round(c + (T[b][i] - c) * t)),
    ground: mix('canopy', 'ink', 0.45),
    speckle: mix('canopy', 'fern', 0.4, 0.35),
    water: mix('ink', 'canopy', 0.45),
    waterEdge: tok('label', 0.35),
    earth: mix('laterite', 'ink', 0.3),
    trail: mix('laterite', 'canopy', 0.35),
    trailHi: mix('laterite', 'label', 0.3, 0.55),
    shadow: tok('ink', 0.42),
  };
}

function hash(i, j, k) {
  let h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function noise(x, y) {
  const s = 70, gx = Math.floor(x / s), gy = Math.floor(y / s), fx = x / s - gx, fy = y / s - gy;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = hash(gx, gy, 9), b = hash(gx + 1, gy, 9), c = hash(gx, gy + 1, 9), d = hash(gx + 1, gy + 1, 9);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

function blob(g, x, y, r, k, ph) {
  g.beginPath();
  for (let a = 0; a <= 28; a++) {
    const t = (a / 28) * Math.PI * 2, rr = r * (1 + 0.09 * Math.sin(k * t + ph));
    a ? g.lineTo(x + Math.cos(t) * rr, y + Math.sin(t) * rr) : g.moveTo(x + rr, y);
  }
  g.closePath();
}

function stroke(g, pts, width, style, dash) {
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.lineWidth = width;
  g.strokeStyle = style;
  g.setLineDash(dash || []);
  g.stroke();
}

function trees(world, x0, y0, x1, y1, near) {
  const out = [], m = 12;
  for (let j = Math.floor((y0 - m) / CELL); j <= Math.ceil((y1 + m) / CELL); j++) {
    for (let i = Math.floor((x0 - m) / CELL); i <= Math.ceil((x1 + m) / CELL); i++) {
      const x = (i + 0.1 + 0.8 * hash(i, j, 1)) * CELL, y = (j + 0.1 + 0.8 * hash(i, j, 2)) * CELL;
      const n = noise(x, y), inF = world.inside(x, y);
      if (hash(i, j, 3) > (inF ? 0.62 + 0.35 * n : 0.3 + 0.4 * n)) continue;
      const r = inF ? 4.2 + 4.8 * hash(i, j, 4) * (0.6 + 0.6 * n) : 3.4 + 3.6 * hash(i, j, 4);
      if (near.road && world.roadDist(x, y) < CORRIDOR_HALF + r * 0.3) continue;
      if (near.trails.some((t) => lineDist(x, y, t.pts) < 1 + r * 0.55)) continue;
      if (near.streams.some((t) => lineDist(x, y, t.pts) < 1.2 + r * 0.5)) continue;
      if (near.water.some((w) => insideEdges([x, y], w.edges) || lineDist(x, y, w.pts) < r * 0.6)) continue;
      out.push({ x, y, r, k: 5 + Math.floor(hash(i, j, 5) * 4), ph: hash(i, j, 6) * 6.28, t: 0.1 + 0.36 * n + 0.16 * hash(i, j, 7) });
    }
  }
  return out.sort((a, b) => a.y - b.y || a.x - b.x);
}

function renderTile(world, pal, Z, scale, ix, iy) {
  const c = document.createElement('canvas');
  c.width = c.height = Math.ceil(TILE * scale);
  const g = c.getContext('2d');
  const x0 = ix * TILE, y0 = iy * TILE, x1 = x0 + TILE, y1 = y0 + TILE, px = 1 / Z;
  g.setTransform(scale, 0, 0, scale, -x0 * scale, -y0 * scale);
  g.lineCap = g.lineJoin = 'round';
  g.fillStyle = pal.ground;
  g.fillRect(x0, y0, TILE, TILE);

  for (let k = 0; k < 70; k++) {
    g.fillStyle = pal.speckle;
    g.beginPath();
    g.arc(x0 + hash(ix, iy, k * 3) * TILE, y0 + hash(ix, iy, k * 3 + 1) * TILE, 0.4 + hash(ix, iy, k * 3 + 2) * 0.6, 0, 7);
    g.fill();
  }

  const pad = 24, sel = (arr) => arr.filter((o) => hits(o.bb, x0 - pad, y0 - pad, x1 + pad, y1 + pad));
  const near = { trails: sel(world.trails), streams: sel(world.streams), water: sel(world.water), road: hits(world.roadBB, x0, y0, x1, y1) };

  for (const s of near.streams) { stroke(g, s.pts, 3.2 + 2 * px, pal.waterEdge); stroke(g, s.pts, 3.2, pal.water); }
  for (const w of near.water) {
    g.beginPath();
    w.pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.fillStyle = pal.water;
    g.fill();
    g.lineWidth = 1.5 * px; g.strokeStyle = pal.waterEdge; g.setLineDash([]); g.stroke();
  }
  for (const t of near.trails) stroke(g, t.pts, 3, pal.tok('ink', 0.3));
  for (const t of near.trails) stroke(g, t.pts, 2, pal.trail);
  for (const t of near.trails) stroke(g, t.pts, 0.6, pal.trailHi, [2, 3]);

  if (near.road) {
    stroke(g, world.road, CORRIDOR_HALF * 2 + 4 * px, pal.tok('ink'));
    stroke(g, world.road, CORRIDOR_HALF * 2, pal.earth);
    for (const r of world.ruts) stroke(g, r, 0.9, pal.tok('ink', 0.3), [3, 2]);
    stroke(g, world.road, ROAD_HALF * 2 + 4 * px, pal.tok('ink'));
    stroke(g, world.road, ROAD_HALF * 2, pal.tok('survey'));
  }

  g.setLineDash([]);
  for (const t of trees(world, x0, y0, x1, y1, near)) {
    blob(g, t.x + 1.4, t.y + 1.6, t.r, t.k, t.ph);
    g.fillStyle = pal.shadow; g.fill();
    blob(g, t.x, t.y, t.r, t.k, t.ph);
    g.fillStyle = pal.mix('canopy', 'fern', t.t); g.fill();
    g.lineWidth = 1.6 * px; g.strokeStyle = pal.tok('ink'); g.stroke();
    blob(g, t.x - t.r * 0.22, t.y - t.r * 0.26, t.r * 0.55, t.k, t.ph + 1);
    g.fillStyle = pal.mix('canopy', 'fern', Math.min(1, t.t + 0.24)); g.fill();
  }

  if (near.road) {
    for (const t of world.tape) stroke(g, t, 0.8, pal.tok('survey'), [3, 2]);
    g.setLineDash([]);
    for (const [x, y] of world.stakes) {
      if (x < x0 - 3 || x > x1 + 3 || y < y0 - 3 || y > y1 + 3) continue;
      g.fillStyle = pal.tok('ink'); g.fillRect(x - 0.4, y - 0.4, 2.4, 2.4);
      g.fillStyle = pal.tok('survey'); g.fillRect(x - 1, y - 1, 2, 2);
      g.lineWidth = 1.2 * px; g.strokeStyle = pal.tok('ink'); g.strokeRect(x - 1, y - 1, 2, 2);
    }
  }

  for (const [a, b] of world.edges) stroke(g, [a, b], 1.8 * px, pal.tok('label', 0.55), [5, 4]);
  return c;
}

export class TileCache {
  constructor(world, pal, Z, dpr) {
    Object.assign(this, { world, pal, Z, scale: Z * dpr, map: new Map() });
  }

  range(x0, y0, x1, y1) {
    return [Math.floor(x0 / TILE), Math.floor(y0 / TILE), Math.floor(x1 / TILE), Math.floor(y1 / TILE)];
  }

  // Render up to `budget` missing tiles, visible ones first, then a one-tile margin.
  ensure([i0, j0, i1, j1], budget) {
    for (const m of [0, 1]) {
      for (let j = j0 - m; j <= j1 + m; j++) for (let i = i0 - m; i <= i1 + m; i++) {
        const key = `${i},${j}`;
        if (this.map.has(key)) continue;
        if (budget-- <= 0) return;
        this.map.set(key, renderTile(this.world, this.pal, this.Z, this.scale, i, j));
      }
    }
  }

  draw(ctx, [i0, j0, i1, j1]) {
    const ov = 1 / this.scale; // one device pixel of overlap hides seams
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const c = this.map.get(`${i},${j}`);
      if (c) ctx.drawImage(c, i * TILE, j * TILE, TILE + ov, TILE + ov);
      else { ctx.fillStyle = this.pal.ground; ctx.fillRect(i * TILE, j * TILE, TILE, TILE); }
    }
    // ponytail: evict anything beyond a two-tile margin; an LRU would only matter on huge screens.
    for (const key of this.map.keys()) {
      const [i, j] = key.split(',').map(Number);
      if (i < i0 - 2 || i > i1 + 2 || j < j0 - 2 || j > j1 + 2) this.map.delete(key);
    }
  }
}

export function minimapBase(world, pal, size, dpr) {
  const c = document.createElement('canvas');
  c.width = c.height = size * dpr;
  const g = c.getContext('2d');
  const { x0, y0, x1, y1 } = world.bounds;
  const k = size / Math.max(x1 - x0, y1 - y0);
  const ox = (size - (x1 - x0) * k) / 2, oy = (size - (y1 - y0) * k) / 2;
  const to = (x, y) => [ox + (x - x0) * k, oy + (y - y0) * k];
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.lineCap = g.lineJoin = 'round';
  g.fillStyle = pal.ground;
  g.fillRect(0, 0, size, size);
  const line = (pts, w, s) => stroke(g, pts.map(([x, y]) => to(x, y)), w, s);
  for (const w of world.water) { g.beginPath(); w.pts.forEach((p, i) => (i ? g.lineTo(...to(...p)) : g.moveTo(...to(...p)))); g.fillStyle = pal.water; g.fill(); }
  for (const t of world.trails) line(t.pts, 1, pal.tok('laterite', 0.8));
  for (const [a, b] of world.edges) line([a, b], 1.2, pal.tok('label', 0.7));
  line(world.road, 5, pal.tok('ink'));
  line(world.road, 3, pal.tok('survey'));
  return { canvas: c, to };
}
