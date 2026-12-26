// Walk scene: move through the forest, find marked plants, examine them, build a case file.
import { buildWorld, palette, TileCache, minimapBase, CORRIDOR_HALF } from './world.js';
import { openCard, renderCaseFile } from './card.js';
import { coach, coached } from './coach.js';
import { sfx } from './sound.js';

const SPEED = 115; // metres per second: a game pace, under 9 s to cross a kilometre
const RUN = 1.6;
const NEAR = 12; // metres at which a plant can be examined
const CASE_MAX = 6;
const MINI = 208;
const SPRITE = 1.7;
const ART = 3; // screen pixels per art pixel: the world renders small and scales up with hard edges // player and plant markers drawn larger than life so they read at a glance
const KEYS = { w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] };
const $ = (id) => document.getElementById(id);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;

export function startWalk(evidence, { onHearing }) {
  const world = buildWorld(evidence);
  const pal = palette();
  const canvas = $('world');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const mini = $('minimap');
  const mctx = mini.getContext('2d');
  let W, H, Z, Zl, cw, ch, tiles, mbase;
  const dpr = 0.5; // minimap drawn at half resolution and scaled up, to match the pixel world

  function resize() {
    W = innerWidth; H = innerHeight;
    cw = Math.ceil(W / ART); ch = Math.ceil(H / ART);
    canvas.width = cw; canvas.height = ch;
    Z = Math.max(1.8, Math.min(3.6, Math.min(W, H) / 300));
    Zl = Z / ART;
    tiles = new TileCache(world, pal, Zl, 1);
    mini.width = mini.height = MINI * dpr;
    mbase = minimapBase(world, pal, MINI, dpr);
  }
  addEventListener('resize', resize);
  resize();

  // Records at (nearly) the same spot fan out around it, so markers never stack.
  const placed = [];
  for (const p of world.plants) {
    let k = 0;
    p.sx = p.x; p.sy = p.y;
    while (placed.some((q) => Math.hypot(q.sx - p.sx, q.sy - p.sy) < 7)) {
      k++;
      p.sx = p.x + Math.cos(k * 2.4) * 6 * Math.sqrt(k);
      p.sy = p.y + Math.sin(k * 2.4) * 6 * Math.sqrt(k);
    }
    placed.push(p);
  }

  const cards = [];
  const examined = new Set();
  const player = { x: world.spawn[0], y: world.spawn[1], vx: 0, vy: 0, face: 0, step: 0, target: null, pending: null };
  const cam = { x: player.x, y: player.y };
  const keys = new Set();
  const puffs = [];
  let playing = false, paused = false, cardOpen = false, near = null, t = 0, last = performance.now(), moved = false;

  const toWorld = (sx, sy) => [cam.x + (sx - W / 2) / Z, cam.y + (sy - H / 2) / Z];

  // Snap every pixel of the frame to a fixed palette mixed from the design tokens. This removes
  // anti-aliasing, so edges stay crisp like hand-placed pixel art. Results are cached per colour.
  const PALETTE = [
    ...[0, 0.12, 0.24, 0.36, 0.48, 0.6, 0.72].map((t) => pal.rgb('canopy', 'fern', t)),
    pal.rgb('canopy', 'ink', 0.45), pal.rgb('canopy', 'ink', 0.7), pal.rgb('ink', 'ink', 0),
    pal.rgb('laterite', 'laterite', 0), pal.rgb('laterite', 'ink', 0.3), pal.rgb('laterite', 'canopy', 0.35), pal.rgb('laterite', 'label', 0.3),
    pal.rgb('ink', 'canopy', 0.45), pal.rgb('survey', 'survey', 0), pal.rgb('survey', 'laterite', 0.4),
    pal.rgb('label', 'label', 0), pal.rgb('paper', 'paper', 0), pal.rgb('rule', 'rule', 0), pal.rgb('fern', 'fern', 0),
  ];
  const snapCache = new Map();
  function nearest(r, g, b) {
    let best = 0, bd = Infinity;
    PALETTE.forEach(([pr, pg, pb], i) => { const d = (r - pr) ** 2 + (g - pg) ** 2 + (b - pb) ** 2; if (d < bd) { bd = d; best = i; } });
    return PALETTE[best];
  }
  function snap() {
    const img = ctx.getImageData(0, 0, cw, ch), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const key = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
      let c = snapCache.get(key);
      if (!c) { c = nearest(d[i], d[i + 1], d[i + 2]); snapCache.set(key, c); }
      d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2];
    }
    ctx.putImageData(img, 0, 0);
  }
  const inCase = (p) => cards.includes(p);

  function examine(p) {
    if (cardOpen) return;
    cardOpen = true;
    keys.clear();
    player.target = player.pending = null;
    examined.add(p.gbifId);
    sfx.open();
    openCard(p, {
      inCase: inCase(p),
      full: cards.length >= CASE_MAX,
      onAdd: () => {
        cards.push(p);
        syncCase();
        sfx.keep();
        const box = $('coach');
        box.dataset.at = 'case';
        setTimeout(() => coach('case', box, { title: 'Build your case', step: '4 of 4', text: 'Collect at least 3 cards, then press Go to the hearing. Your case file holds 6.' }), 500);
      },
      onRemove: () => { cards.splice(cards.indexOf(p), 1); syncCase(); },
      onClose: () => { cardOpen = false; canvas.focus(); },
    });
  }

  function syncCase() {
    renderCaseFile(cards, CASE_MAX, examine);
    const btn = $('toHearing');
    btn.disabled = cards.length < 3;
    btn.textContent = cards.length < 3 ? `Collect ${3 - cards.length} more to start the hearing` : 'Go to the hearing';
  }
  $('toHearing').onclick = () => onHearing([...cards]);
  syncCase();

  addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (!playing || paused || cardOpen || document.querySelector('dialog[open]')) return;
    if (KEYS[k] || k === 'shift') {
      keys.add(k);
      player.target = player.pending = null;
      if (k.startsWith('arrow')) e.preventDefault();
    }
    const onWorld = document.activeElement === document.body || document.activeElement === canvas;
    if ((k === 'e' || ((k === ' ' || k === 'enter') && onWorld)) && near) { e.preventDefault(); examine(near); }
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointerdown', (e) => {
    if (!playing || paused || cardOpen) return;
    const [wx, wy] = toWorld(e.clientX, e.clientY);
    const hit = world.plants.find((p) => Math.hypot(p.sx - wx, p.sy - wy) < 3.2 * SPRITE + 14 / Z);
    if (hit && Math.hypot(hit.sx - player.x, hit.sy - player.y) < NEAR) return examine(hit);
    player.target = hit ? [hit.sx, hit.sy] : [wx, wy];
    player.pending = hit || null;
  });

  function update(dt) {
    let dx = 0, dy = 0;
    for (const k of keys) if (KEYS[k]) { dx += KEYS[k][0]; dy += KEYS[k][1]; }
    if (player.target && !dx && !dy) {
      const tx = player.target[0] - player.x, ty = player.target[1] - player.y, d = Math.hypot(tx, ty);
      const stop = player.pending ? NEAR * 0.6 : 1.5;
      if (d < stop) {
        const p = player.pending;
        player.target = player.pending = null;
        if (p) examine(p);
      } else { dx = tx / d; dy = ty / d; }
    }
    const len = Math.hypot(dx, dy) || 1;
    const speed = SPEED * (keys.has('shift') ? RUN : 1);
    const ease = Math.min(1, dt * 10);
    player.vx += ((dx / len) * speed - player.vx) * ease;
    player.vy += ((dy / len) * speed - player.vy) * ease;
    if (!playing || paused || cardOpen) { player.vx = player.vy = 0; }
    const b = world.bounds;
    player.x = Math.max(b.x0, Math.min(b.x1, player.x + player.vx * dt));
    player.y = Math.max(b.y0, Math.min(b.y1, player.y + player.vy * dt));

    const v = Math.hypot(player.vx, player.vy);
    if (v > 5) {
      if (!moved) { moved = true; $('hint').classList.add('gone'); }
      const want = Math.atan2(player.vy, player.vx);
      let da = want - player.face;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      player.face += da * Math.min(1, dt * 14);
      const before = Math.floor(player.step / 4.5);
      player.step += v * dt;
      if (Math.floor(player.step / 4.5) !== before) { sfx.step(); if (!reduced()) puffs.push({ x: player.x, y: player.y, life: 1 }); }
    }
    for (const p of puffs) p.life -= dt * 1.6;
    while (puffs.length && puffs[0].life <= 0) puffs.shift();

    let best = null, bd = NEAR;
    for (const p of world.plants) {
      const d = Math.hypot(p.sx - player.x, p.sy - player.y);
      if (d < bd) { bd = d; best = p; }
    }
    if (best !== near) {
      near = best;
      $('live').textContent = near ? `A marked plant is beside you. ${coarse ? 'Tap it' : 'Press E'} to examine it.` : '';
    }

    if (playing) {
      const look = 0.35;
      const k = Math.min(1, dt * 4);
      cam.x += (player.x + player.vx * look - cam.x) * k;
      cam.y += (player.y + player.vy * look - cam.y) * k;
    } else {
      // Title screen: drift slowly along the road.
      const r = world.road, i = Math.floor(((Math.sin(t * 0.05) + 1) / 2) * (r.length - 1));
      cam.x += (r[i][0] - cam.x) * dt * 0.3;
      cam.y += (r[i][1] - cam.y) * dt * 0.3;
    }
  }

  function drawPlant(p) {
    const state = inCase(p) ? 'kept' : p.discredited || examined.has(p.gbifId) ? 'seen' : 'fresh';
    const isNear = p === near;
    const px = 1 / Zl / SPRITE;
    const still = reduced();
    const bob = state === 'fresh' && !still && Math.sin(t * 3 + p.phase) > 0 ? -1 / Zl : 0; // one art pixel, two frames
    ctx.save();
    ctx.translate(p.sx, p.sy + bob);
    ctx.scale(SPRITE, SPRITE);
    const s = isNear ? 1.25 : 1;
    ctx.scale(s, s);
    ctx.beginPath(); ctx.arc(0.8, 0.9, 3.2, 0, 7); ctx.fillStyle = pal.shadow; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, 7);
    ctx.fillStyle = state === 'kept' ? pal.tok('fern') : state === 'seen' ? pal.tok('rule') : pal.tok('label');
    ctx.fill(); ctx.lineWidth = 2 * px; ctx.strokeStyle = pal.tok('ink'); ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, 2); ctx.quadraticCurveTo(1.6, 0, 0, -2); ctx.quadraticCurveTo(-1.6, 0, 0, 2);
    ctx.fillStyle = pal.tok('canopy'); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, 1.6); ctx.lineTo(0, -1.4);
    ctx.lineWidth = 0.9 * px; ctx.strokeStyle = pal.tok('label'); ctx.stroke();
    ctx.restore();
  }

  function drawPlayer() {
    const px = 1 / Zl / SPRITE / 1.25;
    const moving = Math.hypot(player.vx, player.vy) > 5 && !reduced();
    const bob = moving ? Math.sin(player.step * 1.4) * 0.12 : 0;
    ctx.save();
    ctx.translate(player.x, player.y);
    ctx.scale(SPRITE * 1.25, SPRITE * 1.25);
    ctx.beginPath(); ctx.ellipse(1, 1.2, 3.4, 3.1, 0, 0, 7); ctx.fillStyle = pal.shadow; ctx.fill();
    ctx.rotate(player.face);
    ctx.beginPath(); ctx.roundRect(-4.4, -1.7, 2.6, 3.4, 0.8);
    ctx.fillStyle = pal.tok('laterite'); ctx.fill(); ctx.lineWidth = 1.6 * px; ctx.strokeStyle = pal.tok('ink'); ctx.stroke();
    ctx.scale(1 + bob * 0.3, 1 - bob * 0.3);
    ctx.beginPath(); ctx.arc(0, 0, 3, 0, 7);
    ctx.fillStyle = pal.tok('paper'); ctx.fill(); ctx.lineWidth = 2 * px; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 1.75, 0, 7);
    ctx.fillStyle = pal.tok('label'); ctx.fill(); ctx.lineWidth = 0.5; ctx.strokeStyle = pal.tok('laterite'); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, 0, 1.75 + 0.25, -0.6, 0.6); ctx.lineWidth = 1.2 * px; ctx.strokeStyle = pal.tok('ink'); ctx.stroke();
    ctx.restore();
  }

  // The examine prompt is a DOM label so its text stays sharp over the pixel world.
  const promptEl = $('prompt');
  promptEl.innerHTML = coarse ? 'Tap to examine' : '<kbd>E</kbd> Examine';
  function drawPrompt() {
    const show = near && !cardOpen && playing && !paused;
    promptEl.hidden = !show;
    if (!show) return;
    const sx = (near.sx - cam.x) * Z + W / 2, sy = (near.sy - cam.y) * Z + H / 2 - 3.2 * SPRITE * Z * 1.25 - 10;
    promptEl.style.transform = `translate(${Math.round(sx)}px, ${Math.round(sy)}px) translate(-50%, -100%)`;
  }

  function drawMinimap() {
    mctx.setTransform(1, 0, 0, 1, 0, 0);
    mctx.drawImage(mbase.canvas, 0, 0);
    mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (const p of world.plants) {
      const [x, y] = mbase.to(p.x, p.y);
      mctx.fillStyle = inCase(p) ? pal.tok('fern') : examined.has(p.gbifId) ? pal.tok('rule') : pal.tok('label');
      mctx.fillRect(x - 3, y - 3, 6, 6);
      mctx.lineWidth = 1; mctx.strokeStyle = pal.tok('ink'); mctx.strokeRect(x - 3, y - 3, 6, 6);
    }
    const [x, y] = mbase.to(player.x, player.y);
    mctx.beginPath(); mctx.arc(x, y, 5, 0, 7);
    mctx.fillStyle = pal.tok('paper'); mctx.fill(); mctx.lineWidth = 2; mctx.strokeStyle = pal.tok('ink'); mctx.stroke();
  }

  let hudAt = 0;
  function hud() {
    const d = world.roadDist(player.x, player.y);
    $('roadDist').textContent = d < CORRIDOR_HALF ? 'You are standing in the road corridor' : `Road ${Math.round(d - CORRIDOR_HALF)} m away`;
    $('where').textContent = world.inside(player.x, player.y) ? 'Inside the forest boundary' : 'Outside the forest boundary';
    drawMinimap();
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    t += dt;
    update(dt);

    const hw = W / 2 / Z, hh = H / 2 / Z;
    const range = tiles.range(cam.x - hw, cam.y - hh, cam.x + hw, cam.y + hh);
    tiles.ensure(range, 3);
    ctx.setTransform(Zl, 0, 0, Zl, Math.round(cw / 2 - cam.x * Zl), Math.round(ch / 2 - cam.y * Zl));
    tiles.draw(ctx, range);

    for (const p of puffs) {
      ctx.beginPath(); ctx.arc(p.x, p.y, 0.6 + (1 - p.life) * 1.2, 0, 7);
      ctx.fillStyle = pal.tok('label', 0.35 * p.life); ctx.fill();
    }
    for (const p of world.plants) {
      if (Math.abs(p.sx - cam.x) < hw + 12 && Math.abs(p.sy - cam.y) < hh + 12) drawPlant(p);
    }
    drawPlayer();

    snap();
    drawPrompt();

    if (now - hudAt > 120) { hudAt = now; hud(); }
    requestAnimationFrame(frame);
  }

  if (import.meta.env.DEV) window.__walk = { world, player, cam, examine }; // test hook, stripped from builds

  // Draw the first screen of tiles before the title card fades.
  tiles.ensure(tiles.range(cam.x - W / 2 / Z, cam.y - H / 2 / Z, cam.x + W / 2 / Z, cam.y + H / 2 / Z), 80);
  requestAnimationFrame(frame);

  $('hint').textContent = coarse
    ? 'Tap anywhere to walk. Tap a marked plant to examine it.'
    : 'Walk with WASD or the arrow keys. Hold Shift to run. Press E beside a marked plant.';

  return {
    cards,
    pause() { paused = true; keys.clear(); player.target = player.pending = null; },
    resume() { paused = false; syncCase(); canvas.focus(); },
    async play() {
      playing = true;
      if (coached('move')) return;
      $('hint').classList.add('gone');
      const box = $('coach');
      box.dataset.at = 'top';
      await coach('goal', box, { title: 'Your goal', step: '1 of 4', button: 'Next', text: 'A road is being built through this forest. Collect plant records as evidence, then beat the developer\'s three claims at the hearing.' });
      box.dataset.at = 'map';
      await coach('move', box, { title: 'Find the plants', step: '2 of 4', text: coarse
        ? 'Tap to walk. Each light marker is a real plant record. Tap one to examine it.'
        : 'WASD or arrow keys to walk, Shift to run. Each light marker is a real plant record. Walk up to one and press E.' });
      canvas.focus();
      canvas.focus();
    },
  };
}
