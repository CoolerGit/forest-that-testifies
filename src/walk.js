// Walk scene: move through the forest, find marked plants, examine them, build a case file.
import { buildWorld, palette, TileCache, minimapBase, CORRIDOR_HALF } from './world.js';
import { openCard, renderCaseFile } from './card.js';
import { coach, coached } from './coach.js';

const SPEED = 115; // metres per second: a game pace, under 9 s to cross a kilometre
const RUN = 1.6;
const NEAR = 12; // metres at which a plant can be examined
const CASE_MAX = 6;
const MINI = 208;
const SPRITE = 1.7; // player and plant markers drawn larger than life so they read at a glance
const KEYS = { w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] };
const $ = (id) => document.getElementById(id);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarse = matchMedia('(pointer: coarse)').matches;

export function startWalk(evidence, { onHearing }) {
  const world = buildWorld(evidence);
  const pal = palette();
  const canvas = $('world');
  const ctx = canvas.getContext('2d');
  const mini = $('minimap');
  const mctx = mini.getContext('2d');
  let W, H, dpr, Z, tiles, mbase;

  function resize() {
    W = innerWidth; H = innerHeight; dpr = Math.min(devicePixelRatio || 1, 1.5); // ponytail: 1.5 keeps weak laptops at 60 fps; raise if text looks soft
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    Z = Math.max(1.8, Math.min(3.6, Math.min(W, H) / 300));
    tiles = new TileCache(world, pal, Z, dpr);
    mini.width = mini.height = MINI * dpr;
    mbase = minimapBase(world, pal, MINI, dpr);
  }
  addEventListener('resize', resize);
  resize();

  const cards = [];
  const examined = new Set();
  const player = { x: world.spawn[0], y: world.spawn[1], vx: 0, vy: 0, face: 0, step: 0, target: null, pending: null };
  const cam = { x: player.x, y: player.y };
  const keys = new Set();
  const puffs = [];
  let playing = false, paused = false, cardOpen = false, near = null, t = 0, last = performance.now(), moved = false;

  // Soft light through the canopy, drawn once and stamped around the screen.
  const light = document.createElement('canvas');
  light.width = light.height = 256;
  const lg = light.getContext('2d'), grad = lg.createRadialGradient(128, 128, 0, 128, 128, 128);
  grad.addColorStop(0, pal.tok('paper', 1));
  grad.addColorStop(1, pal.tok('paper', 0));
  lg.fillStyle = grad;
  lg.fillRect(0, 0, 256, 256);

  const toWorld = (sx, sy) => [cam.x + (sx - W / 2) / Z, cam.y + (sy - H / 2) / Z];
  const inCase = (p) => cards.includes(p);

  function examine(p) {
    if (cardOpen) return;
    cardOpen = true;
    keys.clear();
    player.target = player.pending = null;
    examined.add(p.gbifId);
    openCard(p, {
      inCase: inCase(p),
      full: cards.length >= CASE_MAX,
      onAdd: () => {
        cards.push(p);
        syncCase();
        const box = $('coach');
        box.dataset.at = 'case';
        setTimeout(() => coach('case', box, { title: 'Build your case', step: '4 of 4', text: 'Your case file holds 6 cards. Collect at least 3, then press Go to the hearing. Open the Field guide any time to check the rules.' }), 500);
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
    const hit = world.plants.find((p) => Math.hypot(p.x - wx, p.y - wy) < 3.2 * SPRITE + 14 / Z);
    if (hit && Math.hypot(hit.x - player.x, hit.y - player.y) < NEAR) return examine(hit);
    player.target = hit ? [hit.x, hit.y] : [wx, wy];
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
      if (Math.floor(player.step / 4.5) !== before && !reduced()) puffs.push({ x: player.x, y: player.y, life: 1 });
    }
    for (const p of puffs) p.life -= dt * 1.6;
    while (puffs.length && puffs[0].life <= 0) puffs.shift();

    let best = null, bd = NEAR;
    for (const p of world.plants) {
      const d = Math.hypot(p.x - player.x, p.y - player.y);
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
    const px = 1 / Z / SPRITE;
    const still = reduced();
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.scale(SPRITE, SPRITE);
    if (state === 'fresh' && !still) {
      const f = (t * 0.9 + p.phase) % 1;
      ctx.beginPath(); ctx.arc(0, 0, 3.4 + f * 7, 0, 7);
      ctx.lineWidth = 2 * px; ctx.strokeStyle = pal.tok('paper', 0.7 * (1 - f)); ctx.stroke();
    }
    const s = isNear ? 1.25 + (still ? 0 : Math.sin(t * 6) * 0.05) : 1;
    ctx.scale(s, s);
    ctx.beginPath(); ctx.arc(0.8, 0.9, 3.2, 0, 7); ctx.fillStyle = pal.shadow; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, 7);
    ctx.fillStyle = state === 'kept' ? pal.tok('fern') : state === 'seen' ? pal.tok('rule') : pal.tok('label');
    ctx.fill(); ctx.lineWidth = 2 * px; ctx.strokeStyle = pal.tok('ink'); ctx.stroke();
    ctx.rotate(still ? 0 : Math.sin(t * 1.6 + p.phase) * 0.15);
    ctx.beginPath();
    ctx.moveTo(0, 2); ctx.quadraticCurveTo(1.6, 0, 0, -2); ctx.quadraticCurveTo(-1.6, 0, 0, 2);
    ctx.fillStyle = pal.tok('canopy'); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, 1.6); ctx.lineTo(0, -1.4);
    ctx.lineWidth = 0.9 * px; ctx.strokeStyle = pal.tok('label'); ctx.stroke();
    ctx.restore();
  }

  function drawPlayer() {
    const px = 1 / Z / SPRITE / 1.25;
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

  function drawPrompt() {
    if (!near || cardOpen || !playing || paused) return;
    const sx = (near.x - cam.x) * Z + W / 2, sy = (near.y - cam.y) * Z + H / 2 - 3.2 * SPRITE * Z * 1.25 - 14;
    const label = coarse ? 'Tap to examine' : 'Examine';
    ctx.font = '600 15px Chillax, sans-serif';
    const key = coarse ? 0 : 26;
    const w = ctx.measureText(label).width + 24 + key, h = 32, x = Math.round(sx - w / 2), y = Math.round(sy - h);
    ctx.fillStyle = pal.tok('ink'); ctx.beginPath(); ctx.roundRect(x + 3, y + 3, w, h, 10); ctx.fill();
    ctx.fillStyle = pal.tok('label'); ctx.beginPath(); ctx.roundRect(x, y, w, h, 10); ctx.fill();
    ctx.lineWidth = 2; ctx.strokeStyle = pal.tok('ink'); ctx.stroke();
    if (key) {
      ctx.fillStyle = pal.tok('ink'); ctx.beginPath(); ctx.roundRect(x + 8, y + 6, 20, 20, 5); ctx.fill();
      ctx.fillStyle = pal.tok('paper'); ctx.textAlign = 'center'; ctx.fillText('E', x + 18, y + 21);
    }
    ctx.fillStyle = pal.tok('ink'); ctx.textAlign = 'left'; ctx.fillText(label, x + 12 + key, y + 21);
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
    ctx.setTransform(dpr * Z, 0, 0, dpr * Z, Math.round(dpr * (W / 2 - cam.x * Z)), Math.round(dpr * (H / 2 - cam.y * Z)));
    tiles.draw(ctx, range);

    for (const p of puffs) {
      ctx.beginPath(); ctx.arc(p.x, p.y, 0.6 + (1 - p.life) * 1.2, 0, 7);
      ctx.fillStyle = pal.tok('label', 0.35 * p.life); ctx.fill();
    }
    for (const p of world.plants) {
      if (Math.abs(p.x - cam.x) < hw + 12 && Math.abs(p.y - cam.y) < hh + 12) drawPlant(p);
    }
    drawPlayer();

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (let i = 0; i < 5; i++) {
      const span = W + 600, drift = reduced() ? 0 : t * (6 + i);
      const x = ((((i * 613 - cam.x * Z * 1.15 + drift) % span) + span) % span) - 300;
      const y = ((((i * 389 - cam.y * Z * 1.15) % (H + 600)) + H + 600) % (H + 600)) - 300;
      ctx.globalAlpha = 0.07 + 0.03 * Math.sin(t * 0.7 + i);
      ctx.drawImage(light, x - 220, y - 220, 440, 440);
    }
    ctx.globalAlpha = 1;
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
      await coach('goal', box, { title: 'Your goal', step: '1 of 4', button: 'Next', text: 'A road is being built through this forest, and the developer says nothing here is worth saving. Collect real plant records as evidence, then use them to beat his three claims at the hearing.' });
      box.dataset.at = 'map';
      await coach('move', box, { title: 'Find the plants', step: '2 of 4', text: coarse
        ? 'Tap anywhere to walk. Every light marker is a real plant record, placed where someone recorded it. Tap one to examine it.'
        : 'Walk with WASD or the arrow keys, and hold Shift to run. Every light marker, here and on the minimap, is a real plant record. Walk up to one and press E.' });
      canvas.focus();
      canvas.focus();
    },
  };
}
