// Compacts Graphify's case graph (casefile/graphify-out/graph.json) into data/graph.json for the game,
// and copies Graphify's interactive graph.html into public/ so players can open it.
import { readFile, writeFile, copyFile } from 'node:fs/promises';

const g = JSON.parse(await readFile('casefile/graphify-out/graph.json', 'utf8'));
const ev = JSON.parse(await readFile('data/evidence.json', 'utf8'));
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
const species = new Map([...new Set(ev.plants.map((p) => p.species))].map((s) => [slug(s), s]));

// Map each Graphify node back to a game entity through the note it came from.
const nodes = {};
for (const n of g.nodes) {
  const m = (n.source_file || '').replace(/\\/g, '/').match(/(species|evidence|claims)\/([^/]+)\.md$/);
  if (!m) { nodes[n.id] = { kind: 'forest', key: 'forest', label: n.label }; continue; }
  const [, dir, file] = m;
  if (dir === 'species') nodes[n.id] = { kind: 'species', key: species.get(file) || n.label, label: n.label };
  else if (dir === 'evidence') nodes[n.id] = { kind: 'evidence', key: file, label: n.label };
  else nodes[n.id] = { kind: 'claim', key: file, label: n.label };
}
const edges = g.links
  .filter((e) => nodes[e.source] && nodes[e.target])
  .map((e) => ({ s: e.source, t: e.target, relation: e.relation, confidence: e.confidence }));

await writeFile('data/graph.json', JSON.stringify({ source: 'Graphify (graphifyy), Gemini backend', builtAt: new Date().toISOString().slice(0, 10), nodes, edges }));
await copyFile('casefile/graphify-out/graph.html', 'public/case-graph.html');
console.log(`graph: ${Object.keys(nodes).length} nodes, ${edges.length} edges`);
