// Pixel-art hearing room, drawn on a 208 x 64 grid and scaled up with hard edges.
// Every shape fills whole pixels; outlines and three-tone shading are computed per part,
// so the room, the bench and the developer share one pixel language. Colours mix design tokens only.
import { palette } from './world.js';

const W = 208, H = 64;
const OY = 6; // headroom above the authored 58-row scene so the hat never touches the frame

export function mountStage(canvas, court) {
  const { T } = palette();
  const mix = (a, b, t) => T[a].map((c, i) => Math.round(c + (T[b][i] - c) * t));
  const ink = T.ink;
  const C = {
    wall: T.canopy, slat: mix('canopy', 'ink', 0.3), wains: mix('laterite', 'ink', 0.62), inset: mix('laterite', 'ink', 0.78),
    hat: [mix('survey', 'paper', 0.45), T.survey, mix('survey', 'laterite', 0.45)],
    skin: [mix('paper', 'laterite', 0.3), mix('paper', 'laterite', 0.44), mix('paper', 'laterite', 0.6)],
    hair: [mix('laterite', 'ink', 0.5), mix('laterite', 'ink', 0.6), mix('laterite', 'ink', 0.7)],
    shirt: [T.paper, T.label, mix('label', 'rule', 0.55)],
    vest: [mix('survey', 'paper', 0.3), T.survey, mix('survey', 'laterite', 0.4)],
    tie: [mix('laterite', 'paper', 0.2), T.laterite, mix('laterite', 'ink', 0.4)],
    wood: [mix('laterite', 'paper', 0.12), mix('laterite', 'ink', 0.2), mix('laterite', 'ink', 0.45)],
    leather: [mix('laterite', 'ink', 0.15), mix('laterite', 'ink', 0.38), mix('laterite', 'ink', 0.58)],
    brass: [mix('survey', 'paper', 0.35), mix('survey', 'laterite', 0.25), mix('survey', 'laterite', 0.5)],
    paper: [T.paper, T.paper, T.label], label: T.label, mouth: mix('laterite', 'ink', 0.35),
  };

  const ctx = canvas.getContext('2d');
  canvas.width = W; canvas.height = H;
  const img = ctx.createImageData(W, H);
  let part, col;

  const set = (x, y, p, rgb) => {
    y += OY;
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    part[y * W + x] = p;
    col.set(rgb, (y * W + x) * 3);
  };
  // Three tones by position in the shape's box: light top-left, dark on the right.
  const tone = (tones, x, y, b) => {
    const u = (x - b[0]) / Math.max(1, b[2] - b[0]), v = (y - b[1]) / Math.max(1, b[3] - b[1]);
    return u > 0.7 ? tones[2] : u < 0.32 && v < 0.4 ? tones[0] : tones[1];
  };
  const fill = (test, b, p, tones) => {
    for (let y = Math.floor(b[1]); y <= Math.ceil(b[3]); y++) for (let x = Math.floor(b[0]); x <= Math.ceil(b[2]); x++) {
      if (test(x + 0.5, y + 0.5)) set(x, y, p, Array.isArray(tones[0]) ? tone(tones, x, y, b) : tones);
    }
  };
  const rect = (x0, y0, x1, y1, p, tones) => fill(() => true, [x0, y0, x1, y1], p, tones);
  const ellipse = (cx, cy, rx, ry, p, tones, keep = () => true) =>
    fill((x, y) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 && keep(x, y), [cx - rx, cy - ry, cx + rx, cy + ry], p, tones);
  const poly = (pts, p, tones) => {
    const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
    fill((x, y) => {
      let c = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
      }
      return c;
    }, [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], p, tones);
  };
  const dot = (pts, rgb) => pts.forEach(([x, y]) => set(Math.round(x), Math.round(y), -1, rgb));
  const recolour = (x0, y0, x1, y1, rgb, only) => {
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (only.includes(part[(y + OY) * W + x])) col.set(rgb, ((y + OY) * W + x) * 3);
  };

  // One-pixel ink outlines: around every part's silhouette, and between touching parts.
  function outline() {
    const out = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const p = part[y * W + x];
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => (x + dx < 0 || y + dy < 0 || x + dx >= W || y + dy >= H ? 0 : part[(y + dy) * W + x + dx]));
      if (p === 0 && nb.some((q) => q > 0)) out.push(y * W + x);
      else if (p > 0 && (nb[0] > 0 && nb[0] !== p || nb[2] > 0 && nb[2] !== p)) out.push(y * W + x);
    }
    for (const i of out) { part[i] = -1; col.set(ink, i * 3); }
  }

  function room() {
    for (let y = -OY; y < H - OY; y++) for (let x = 0; x < W; x++) set(x, y, 0, y >= 46 ? C.wains : x % 16 === 0 ? C.slat : C.wall);
    for (let x = 0; x < W; x++) set(x, 45, 0, ink);
    for (const x0 of [4, 36, 68, 100, 186]) for (let x = x0; x <= x0 + 26 && x < W; x++) { set(x, 49, 0, C.inset); set(x, 55, 0, C.inset); }
    for (const x0 of [4, 36, 68, 100, 186]) for (let y = 49; y <= 55; y++) { set(x0, y, 0, C.inset); if (x0 + 26 < W) set(x0 + 26, y, 0, C.inset); }
  }

  function bench() {
    [[24, 36, 15], [46, 60, 11], [70, 82, 15]].forEach(([x0, x1, top], i) => {
      ellipse((x0 + x1) / 2, top + 4, (x1 - x0) / 2 + 0.5, 4.5, 10 + i, C.leather);
      rect(x0, top + 4, x1, 29, 10 + i, C.leather);
    });
    outline();
    [[30, 21], [53, 17], [76, 21]].forEach(([x, y]) => dot([[x - 3, y], [x + 3, y], [x, y + 3], [x - 3, y + 6], [x + 3, y + 6]], C.leather[2]));
    rect(12, 28, 96, 30, 20, C.wood);
    rect(14, 31, 94, 44, 21, C.wood);
    rect(47, 35, 61, 39, 22, C.brass);
    rect(84, 26, 91, 27, 23, C.wood);
    rect(85, 21, 92, 24, 24, C.wood);
    outline();
    for (let y = 33; y <= 43; y++) { set(36, y, -1, C.wood[2]); set(72, y, -1, C.wood[2]); }
  }

  function developer(pose, bob) {
    // The figure is authored at 1x and drawn 1.2x larger, anchored at the bottom centre.
    const S = 1.2, hit = pose === 'hit', dx = hit ? 2 : 0, dy = bob;
    const X = (x) => 150 + (x - 150) * S + dx, Y = (y) => 62 + (y - 62) * S + dy;
    const ellipse0 = ellipse;
    const ellipse1 = (cx, cy, rx, ry, p, t, keep) => ellipse0(cx, cy, rx * S, ry * S, p, t, keep);
    poly([[X(127), 58], [X(129), Y(47)], [X(135), Y(41)], [X(144), Y(38)], [X(156), Y(38)], [X(165), Y(41)], [X(171), Y(47)], [X(173), 58]], 30, C.shirt);
    poly([[X(130), 58], [X(132), Y(47)], [X(137), Y(42)], [X(144), Y(39)], [X(147), Y(41)], [X(147), 58]], 31, C.vest);
    poly([[X(170), 58], [X(168), Y(47)], [X(163), Y(42)], [X(156), Y(39)], [X(153), Y(41)], [X(153), 58]], 32, C.vest);
    poly([[X(148), Y(40)], [X(152), Y(40)], [X(152.5), Y(42)], [X(151.5), Y(53)], [X(150), Y(55)], [X(148.5), Y(53)], [X(147.5), Y(42)]], 33, C.tie);
    rect(X(146), Y(35), X(154), Y(39), 34, C.skin);
    ellipse1(X(150), Y(27), 9, 10, 35, C.skin);
    ellipse1(X(140.5), Y(27.5), 2, 3, 35, C.skin[1]);
    ellipse1(X(159.5), Y(27.5), 2, 3, 35, C.skin[2]);
    ellipse1(X(150), Y(21), 10.5, 10, 37, C.hat, (x, y) => y < Y(20));
    rect(X(137), Y(19), X(163), Y(21), 38, C.hat);
    rect(112, 49, 188, 51, 40, C.wood);
    poly([[115, 52], [185, 52], [182, 58], [118, 58]], 41, C.wood);
    rect(143, 53, 157, 56, 42, C.brass);
    if (pose === 'point') {
      poly([[X(136), Y(41)], [X(112), Y(35)], [X(111), Y(39)], [X(135), Y(46)]], 43, C.shirt);
      rect(X(108), Y(34), X(111), Y(39), 44, C.paper);
      ellipse1(X(105), Y(36.5), 3, 2.6, 45, C.skin);
      rect(X(98), Y(35), X(103), Y(36), 45, C.skin);
    } else ellipse1(X(133), 49, 3.2, 2.2, 46, C.skin);
    ellipse1(X(167), 49, 3.2, 2.2, 47, C.skin);
    outline();
    for (let y = 41; y <= 48; y++) dot([[121 + Math.round((48 - y) * 0.35), y]], ink);
    dot([[122, 39], [123, 39], [124, 39], [125, 39], [122, 40], [123, 40], [124, 40], [125, 40]], ink);

    // Details that ride on top of the outlines.
    for (const yy of [Y(48), Y(48) + 1]) { recolour(Math.round(X(131)), Math.round(yy), Math.round(X(146)), Math.round(yy), T.paper, [31]); recolour(Math.round(X(154)), Math.round(yy), Math.round(X(169)), Math.round(yy), T.paper, [32]); }
    for (let y = Math.round(Y(12)); y <= Math.round(Y(19)); y++) dot([[X(150), y]], C.hat[2]);
    for (let y = Math.round(Y(21)) + 1; y <= Math.round(Y(25)); y++) dot([[X(142), y], [X(143), y], [X(157), y], [X(158), y]], C.hair[1]);
    dot([[X(144), Y(14)], [X(145), Y(13)], [X(146), Y(13)]], C.hat[0]);
    dot([[X(147), Y(39)], [X(153), Y(39)]], T.paper);
    dot([[X(159), Y(43)], [X(159), Y(44)]], T.laterite);
    dot([[X(150), Y(29)], [X(151), Y(30)]], C.skin[2]);
    const face = {
      idle: { brows: [[143, 24], [144, 23.6], [145, 23.6], [146, 24], [154, 24], [155, 23.6], [156, 23.6], [157, 24]], eyes: [[145, 26], [145, 27], [146, 26], [146, 27], [154, 26], [154, 27], [155, 26], [155, 27]], mouth: [[147, 31], [148, 32], [149, 32], [150, 32], [151, 32], [152, 32], [153, 31]] },
      point: { brows: [[143, 22.8], [144, 23.2], [145, 23.6], [146, 24.4], [154, 24.4], [155, 23.6], [156, 23.2], [157, 22.8]], eyes: [[145, 26], [145, 27], [146, 26], [146, 27], [154, 26], [154, 27], [155, 26], [155, 27]], mouth: [[148, 32], [149, 32], [150, 32], [151, 32], [152, 32]] },
      smug: { brows: [[144, 23], [145, 24], [146, 24], [154, 24], [155, 24], [156, 23]], eyes: [[144, 27], [145, 27], [146, 27], [154, 27], [155, 27], [156, 27]], mouth: [[149, 32], [150, 32], [151, 32], [152, 32], [153, 31]] },
      hit: { brows: [[144, 25], [145, 24], [146, 24], [154, 24], [155, 24], [156, 25]], eyes: [[144, 26], [146, 26], [145, 27], [144, 28], [146, 28], [154, 26], [156, 26], [155, 27], [154, 28], [156, 28]], mouth: [[149, 31], [150, 31], [151, 31], [149, 32], [150, 32], [151, 32], [149, 33], [150, 33], [151, 33]] },
    }[pose] || null;
    const f = face || {};
    const blinkEyes = blink && (pose === 'idle' || pose === 'point') ? [[145, 27], [146, 27], [154, 27], [155, 27]] : null;
    dot((f.brows || []).map(([x, y]) => [X(x), Y(y)]), ink);
    dot((blinkEyes || f.eyes || []).map(([x, y]) => [X(x), Y(y)]), ink);
    dot((f.mouth || []).map(([x, y]) => [X(x), Y(y)]), pose === 'hit' ? ink : C.mouth);
    if (hit) { dot([[X(162), Y(19)], [X(161), Y(20)], [X(163), Y(20)], [X(161), Y(21)], [X(163), Y(21)], [X(162), Y(22)]], ink); dot([[X(162), Y(20)], [X(162), Y(21)]], C.label); }
  }

  let blink = false, bob = 0;
  function render() {
    part = new Int16Array(W * H);
    col = new Uint8ClampedArray(W * H * 3);
    room();
    bench();
    developer(court.dataset.pose || 'idle', bob);
    for (let i = 0; i < W * H; i++) { img.data[i * 4] = col[i * 3]; img.data[i * 4 + 1] = col[i * 3 + 1]; img.data[i * 4 + 2] = col[i * 3 + 2]; img.data[i * 4 + 3] = 255; }
    ctx.putImageData(img, 0, 0);
  }

  new MutationObserver(render).observe(court, { attributes: true, attributeFilter: ['data-pose'] });
  render();

  // Two-frame idle: a one-pixel breath and an occasional blink, paused while the hearing is hidden.
  const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches || court.closest('[hidden]');
  setInterval(() => { if (still()) return; bob = bob ? 0 : 1; render(); }, 800);
  setInterval(() => { if (still()) return; blink = true; render(); setTimeout(() => { blink = false; render(); }, 140); }, 3700);
}
