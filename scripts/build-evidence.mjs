// Builds data/evidence.json (the saved snapshot the game falls back to) and downloads usable photos.
// Usage: node scripts/build-evidence.mjs   (re-run any time; OSM is cached in data/raw/)
import { readFile, writeFile, mkdir, access } from 'node:fs/promises';
import { gradeRecord, usablePhoto } from '../src/rules.js';
import { insideEdges } from '../src/geo.js';

const SACF_RELATION = 18165254;
const ROAD_WAY = 1352630127;
const WORLD_M = 1000; // plants farther than this from the road are left out of the game world
const UA = { 'User-Agent': 'forest-that-testifies/0.1 (CrackleHacks 2026)' };
const exists = (p) => access(p).then(() => true, () => false);

async function overpass(query, cache) {
  if (await exists(cache)) return JSON.parse(await readFile(cache, 'utf8'));
  const res = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST', headers: UA, body: new URLSearchParams({ data: query }),
  });
  if (!res.ok) throw new Error(`Overpass ${res.status}`);
  const json = await res.json();
  await writeFile(cache, JSON.stringify(json));
  return json;
}

async function gbif(bounds) {
  const out = [];
  for (let offset = 0; ; offset += 300) {
    const q = new URLSearchParams({
      kingdom_key: 6, has_coordinate: true, has_geospatial_issue: false, limit: 300, offset,
      decimal_latitude: `${bounds.minlat - 0.01},${bounds.maxlat + 0.01}`,
      decimal_longitude: `${bounds.minlon - 0.01},${bounds.maxlon + 0.01}`,
    });
    const res = await fetch(`https://api.gbif.org/v1/occurrence/search?${q}`, { headers: UA });
    if (!res.ok) throw new Error(`GBIF ${res.status}`);
    const page = await res.json();
    out.push(...page.results);
    if (page.endOfRecords || offset > 3000) return out;
  }
}

await mkdir('data/raw', { recursive: true });
const rel = (await overpass(`[out:json];rel(${SACF_RELATION});out geom;`, 'data/raw/sacf_rel.json')).elements[0];
const roadEl = (await overpass(`[out:json];way(${ROAD_WAY});out tags geom;`, 'data/raw/road.json')).elements[0];
const road = roadEl.geometry.map((p) => [p.lon, p.lat]);
const boundaryEdges = rel.members
  .filter((m) => m.type === 'way' && m.role === 'outer')
  .flatMap((m) => m.geometry.slice(1).map((p, i) => [[m.geometry[i].lon, m.geometry[i].lat], [p.lon, p.lat]]));

// Trails and water around the forest, so the walkable map follows real geography.
const b = rel.bounds, pad = 0.006;
const bbox = `${b.minlat - pad},${b.minlon - pad},${b.maxlat + pad},${b.maxlon + pad}`;
const around = (await overpass(
  `[out:json];(way[highway~"^(path|footway|track)$"](${bbox});way[natural=water](${bbox});way[waterway](${bbox}););out tags geom;`,
  'data/raw/around.json',
)).elements;
const line = (w) => w.geometry.map((p) => [p.lon, p.lat]);
const trails = around.filter((w) => w.tags.highway).map((w) => ({ name: w.tags.name || null, line: line(w) }));
const water = around.filter((w) => w.tags.natural === 'water').map((w) => ({ name: w.tags.name || null, ring: line(w) }));
const streams = around.filter((w) => w.tags.waterway).map((w) => ({ name: w.tags.name || null, line: line(w) }));

const roles = (await exists('data/roles.json')) ? JSON.parse(await readFile('data/roles.json', 'utf8')) : [];
const roleOf = new Map(roles.map((r) => [r.species, r]));
const malay = (await exists('data/malay.json')) ? JSON.parse(await readFile('data/malay.json', 'utf8')) : {};

// Native status in Peninsular Malaysia (TDWG region MLY, "Malaya") from Kew's World Checklist of Vascular Plants, served by GBIF.
const WCVP = 'f382f0ce-323a-4091-bb9f-add557f3a9a2';
const wcvpCache = (await exists('data/raw/wcvp.json')) ? JSON.parse(await readFile('data/raw/wcvp.json', 'utf8')) : {};
async function malayaStatus(species) {
  if (!wcvpCache[species]) {
    const found = await (await fetch(`https://api.gbif.org/v1/species?datasetKey=${WCVP}&name=${encodeURIComponent(species)}`, { headers: UA })).json();
    const taxon = found.results.find((r) => r.taxonomicStatus === 'ACCEPTED') || found.results[0];
    if (!taxon) wcvpCache[species] = { status: 'unknown' };
    else {
      const key = taxon.taxonomicStatus === 'ACCEPTED' ? taxon.key : taxon.acceptedKey || taxon.key;
      const dist = (await (await fetch(`https://api.gbif.org/v1/species/${key}/distributions?limit=300`, { headers: UA })).json()).results;
      const mly = dist.find((d) => d.locationId === 'TDWG:MLY');
      wcvpCache[species] = { key, status: !mly || mly.establishmentMeans === 'INTRODUCED' ? 'introduced' : 'native' };
    }
  }
  return wcvpCache[species];
}

for (const r of roles) {
  const w = await malayaStatus(r.species);
  // A native plant that people also grow still counts as wild here; only introduced crops count as cultivated.
  r.status = r.malaysiaInvasive ? 'invasive' : r.cultivated && w.status === 'introduced' ? 'cultivated' : w.status;
  r.statusSource = w.key ? { title: "Kew World Checklist of Vascular Plants, distribution in Malaya", url: `https://www.gbif.org/species/${w.key}` } : null;
}
await writeFile('data/raw/wcvp.json', JSON.stringify(wcvpCache));

const records = await gbif(rel.bounds);
const plants = [];
for (const rec of records) {
  if (!rec.species) continue;
  const role = roleOf.get(rec.species);
  const g = gradeRecord(rec, road, role);
  if (g.distanceM > WORLD_M) continue;
  plants.push({
    gbifId: rec.key, speciesKey: rec.speciesKey, species: rec.species, malay: malay[rec.species] || null, family: rec.family, vernacular: rec.vernacularName || null,
    lon: rec.decimalLongitude, lat: rec.decimalLatitude, eventDate: rec.eventDate?.slice(0, 10) || null,
    basisOfRecord: rec.basisOfRecord, recordedBy: rec.recordedBy || null,
    insideForest: insideEdges([rec.decimalLongitude, rec.decimalLatitude], boundaryEdges),
    role: role?.role || null, status: role?.status || 'unknown', statusSource: role?.statusSource || null, tags: role?.tags || [],
    roleSource: role?.sourceUrl ? { title: role.source, url: role.sourceUrl, quote: role.quote } : null,
    extraSources: role?.extra || [],
    ...g,
  });
}

// Gallery: up to 5 openly licensed photos of each species from other GBIF records in Malaysia.
const galleryCache = (await exists('data/raw/gallery.json')) ? JSON.parse(await readFile('data/raw/gallery.json', 'utf8')) : {};
const sized = (url) => url.replace('/original.', '/medium.');
const gallery = {};
for (const p of plants) {
  if (gallery[p.species]) continue;
  if (!galleryCache[p.species]) {
    const q = new URLSearchParams({ taxonKey: p.speciesKey, country: 'MY', mediaType: 'StillImage', limit: 60 });
    const res = await fetch(`https://api.gbif.org/v1/occurrence/search?${q}`, { headers: UA });
    galleryCache[p.species] = res.ok ? (await res.json()).results.map((r) => ({ gbifId: r.key, photo: usablePhoto(r.media), place: r.stateProvince || null })).filter((r) => r.photo) : [];
  }
  const own = new Set(plants.filter((x) => x.species === p.species).map((x) => x.gbifId));
  gallery[p.species] = galleryCache[p.species]
    .filter((r) => !own.has(r.gbifId) && /inaturalist/.test(r.photo.url)) // iNaturalist hosts a medium size; others can be huge
    .slice(0, 5)
    .map((r) => ({ gbifId: r.gbifId, place: r.place, url: sized(r.photo.url), licence: r.photo.licence, creator: r.photo.creator }));
}
await writeFile('data/raw/gallery.json', JSON.stringify(galleryCache));

// Records without their own photo borrow the first gallery photo, saved locally and labelled as such.
for (const p of plants) {
  if (p.photo || !gallery[p.species]?.length) continue;
  const g = gallery[p.species][0];
  const file = `public/photos/sp-${g.gbifId}.jpg`;
  if (!(await exists(file))) {
    const res = await fetch(g.url, { headers: UA });
    if (!res.ok) continue;
    await writeFile(file, Buffer.from(await res.arrayBuffer()));
  }
  p.speciesPhoto = { ...g, local: `/photos/sp-${g.gbifId}.jpg` };
}

// Download each usable photo once so the game works offline.
for (const p of plants) {
  if (!p.photo) continue;
  const file = `public/photos/${p.gbifId}.jpg`;
  if (!(await exists(file))) {
    const res = await fetch(p.photo.url.replace('/original.', '/medium.'), { headers: UA });
    if (res.ok) await writeFile(file, Buffer.from(await res.arrayBuffer()));
    else { p.photo = null; continue; }
  }
  p.photo.local = `/photos/${p.gbifId}.jpg`;
}

const evidence = {
  snapshotDate: new Date().toISOString().slice(0, 10),
  forest: { name: rel.tags.name, osmRelation: SACF_RELATION, tags: rel.tags, edges: boundaryEdges },
  corridor: { osmWay: ROAD_WAY, tags: roadEl.tags, line: road, source: `OpenStreetMap way ${ROAD_WAY}` },
  trails, water, streams, gallery,
  claims: JSON.parse(await readFile('data/claims.json', 'utf8')),
  plants: plants.sort((a, b) => a.distanceM - b.distanceM),
};
await writeFile('data/evidence.json', JSON.stringify(evidence, null, 1));
const count = (g) => plants.filter((p) => p.grade === g).length;
console.log(`${plants.length} plants within ${WORLD_M} m: observed ${count('observed')}, cited ${count('cited')}, inferred ${count('inferred')}, trap ${count('trap')}; photos ${plants.filter((p) => p.photo).length}`);
