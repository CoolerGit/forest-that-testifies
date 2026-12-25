// Small-area planar geometry around Shah Alam (lat ~3.13). Accurate to well under 1 m at this scale.
const M_PER_DEG_LAT = 110574;
const M_PER_DEG_LON = 111320 * Math.cos((3.13 * Math.PI) / 180);

export function toMetres([lon, lat], [lon0, lat0]) {
  return [(lon - lon0) * M_PER_DEG_LON, (lat - lat0) * M_PER_DEG_LAT];
}

function distToSegment(p, a, b) {
  const [px, py] = toMetres(p, a);
  const [bx, by] = toMetres(b, a);
  const len2 = bx * bx + by * by;
  const t = len2 ? Math.max(0, Math.min(1, (px * bx + py * by) / len2)) : 0;
  return Math.hypot(px - t * bx, py - t * by);
}

// Metres from a [lon, lat] point to a polyline of [lon, lat] points.
export function distToLine(p, line) {
  let best = Infinity;
  for (let i = 1; i < line.length; i++) best = Math.min(best, distToSegment(p, line[i - 1], line[i]));
  return best;
}

// Ray cast against a list of [[lon,lat],[lon,lat]] edges (works for unordered OSM outer ways).
export function insideEdges([x, y], edges) {
  let c = false;
  for (const [[x1, y1], [x2, y2]] of edges) {
    if (y1 > y !== y2 > y && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) c = !c;
  }
  return c;
}
