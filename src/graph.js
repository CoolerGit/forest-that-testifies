// Queries over the Graphify case graph. Grades never enter the graph, so nothing here can reveal one.
import graph from '../data/graph.json';

const adj = new Map();
for (const e of graph.edges) {
  for (const [a, b] of [[e.s, e.t], [e.t, e.s]]) (adj.get(a) || adj.set(a, []).get(a)).push({ id: b, edge: e });
}
const byKey = new Map(Object.entries(graph.nodes).map(([id, n]) => [`${n.kind}:${n.key}`, id]));
const node = (kind, key) => byKey.get(`${kind}:${key}`);
const near = (id, kind) => (adj.get(id) || []).filter((x) => graph.nodes[x.id].kind === kind);

// Other species linked to this one through a shared evidence node: species -> evidence -> species.
export function connected(species) {
  const me = node('species', species);
  if (!me) return [];
  return near(me, 'evidence').map(({ id, edge }) => ({
    tag: graph.nodes[id].key,
    confidence: edge.confidence,
    others: near(id, 'species').map((x) => graph.nodes[x.id].key).filter((s) => s !== species),
  })).filter((x) => x.others.length);
}

// Graph paths from a claim to the case file: claim -> evidence it needs -> species in hand that show it.
export function fieldNotes(claimId, handSpecies) {
  const c = node('claim', claimId);
  if (!c) return [];
  const hand = new Set(handSpecies);
  return near(c, 'evidence').map(({ id, edge }) => {
    const all = near(id, 'species').map((x) => graph.nodes[x.id].key);
    return { tag: graph.nodes[id].key, confidence: edge.confidence, inHand: all.filter((s) => hand.has(s)), elsewhere: all.filter((s) => !hand.has(s)) };
  });
}

export const graphSource = graph.source;
