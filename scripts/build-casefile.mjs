// Writes casefile/: one Markdown note per species, evidence type and claim, for Graphify to turn into a graph.
// Grades are left out on purpose: the graph powers hints, and hints must never reveal a hidden grade.
// Usage: node scripts/build-casefile.mjs && graphify extract casefile --backend gemini
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';

const ev = JSON.parse(await readFile('data/evidence.json', 'utf8'));
const MEANING = {
  canopy: 'Trees tall enough to form the forest roof. Their presence shows the land is closed forest rather than scrub.',
  understory: 'Shrubs, ferns and herbs of the shaded forest floor. A living understory only persists under an intact canopy.',
  rare: 'Species that are threatened, near threatened or endemic and uncommon in Malaysia. Losing their habitat matters beyond this forest.',
  soil: 'Plants that bind soil and stabilise slopes, reducing erosion and the silt that runs off into drains and rivers.',
  wetland: 'Plants of swampy, waterlogged or riparian ground. They show the forest holds water that would otherwise run off.',
  'food-for-wildlife': 'Plants whose fruit, nectar or leaves feed birds, bats, monkeys and other animals.',
  pollinators: 'Plants that feed bees, moths and other pollinators.',
  pioneer: 'Fast-growing plants that colonise gaps and disturbed ground, the first stage of forest recovery.',
  edge: 'Plants of forest margins, roadsides and clearings.',
  climber: 'Climbing plants and vines that use trees for support.',
  invasive: 'Introduced plants that spread aggressively and displace native vegetation.',
  planted: 'Plants grown on purpose by people rather than arriving in the wild.',
  indicator: 'Plants whose presence signals a particular environmental condition.',
  water: 'Plants tied to watershed or stream-bank roles.',
};
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-');
// Relative Markdown links, so Graphify's structural pass resolves them to files (EXTRACTED edges, no model guess).
const ev2 = (t, from) => `[${t}](${from === 'species' || from === 'claims' ? '../evidence/' : './'}${t}.md)`;
const sp2 = (n, from) => `[${n}](${from === 'species' ? './' : '../species/'}${slug(n)}.md)`;
const forest = (from) => `[Shah Alam Community Forest](${from ? '../' : './'}shah-alam-community-forest.md)`;
const STATUS = { native: 'native to Peninsular Malaysia', introduced: 'not native to Peninsular Malaysia (introduced)', invasive: 'invasive in Malaysia', cultivated: 'cultivated in Malaysia', unknown: 'of unknown status in Peninsular Malaysia' };

await rm('casefile', { recursive: true, force: true });
await mkdir('casefile/species', { recursive: true });
await mkdir('casefile/evidence', { recursive: true });
await mkdir('casefile/claims', { recursive: true });

const bySpecies = new Map();
for (const p of ev.plants) (bySpecies.get(p.species) || bySpecies.set(p.species, []).get(p.species)).push(p);

for (const [name, recs] of bySpecies) {
  const p = recs[0];
  const near = Math.min(...recs.map((r) => r.distanceM));
  const inside = recs.filter((r) => r.insideForest).length;
  const lines = [
    `# ${name}${p.malay ? ` (${p.malay.name})` : ''}`,
    '',
    `Family: ${p.family}.`,
    `${name} is ${STATUS[p.status] || STATUS.unknown}.`,
    p.role ? `Role: ${p.role}` : 'No published role was found for this plant.',
    p.tags.length ? `As evidence it can show: ${p.tags.map((t) => ev2(t, 'species')).join(', ')}.` : 'It shows nothing the hearing asks for.',
    `Recorded ${recs.length} time${recs.length > 1 ? 's' : ''} near the road through ${forest('species')}, ${inside} inside the forest boundary, the nearest ${near} m from the road.`,
  ];
  if (p.roleSource) lines.push('', `Source: ${p.roleSource.title}.`, `> ${p.roleSource.quote}`);
  for (const x of p.extraSources || []) lines.push('', `Source for ${x.tags.join(', ')}: ${x.title}.`, `> ${x.quote}`);
  await writeFile(`casefile/species/${slug(name)}.md`, lines.join('\n') + '\n');
}

for (const [tag, meaning] of Object.entries(MEANING)) {
  const holders = [...bySpecies.entries()].filter(([, r]) => r[0].tags.includes(tag)).map(([n]) => sp2(n, 'evidence'));
  await writeFile(`casefile/evidence/${tag}.md`, [`# ${tag}`, '', meaning, '', holders.length ? `Plants in this case file that can show it: ${holders.join(', ')}.` : 'No plant in this case file shows it.'].join('\n') + '\n');
}

for (const c of ev.claims) {
  await writeFile(`casefile/claims/${c.id}.md`, [
    `# Claim: ${c.id}`, '',
    `The developer of the road through ${forest('claims')} says: "${c.text}"`, '',
    `To reject this claim, the evidence must show ${c.needs.map((n) => ev2(n, 'claims')).join(' and ')}.`, '',
    `Background: ${c.paraphrase}`, `Report: ${c.sources[0]}`,
  ].join('\n') + '\n');
}

await writeFile('casefile/shah-alam-community-forest.md', [
  '# Shah Alam Community Forest', '',
  `A forest in Selangor, Peninsular Malaysia, mapped in OpenStreetMap as relation ${ev.forest.osmRelation}. Its boundary is tagged as disputed: "${ev.forest.tags.description}"`,
  `A road (OpenStreetMap way ${ev.corridor.osmWay}, tagged ${ev.corridor.tags.highway}) is being built through it.`,
  `This case file holds ${bySpecies.size} plant species from ${ev.plants.length} GBIF records within 1 km of that road, snapshot ${ev.snapshotDate}.`,
].join('\n') + '\n');
console.log(`casefile: ${bySpecies.size} species, ${Object.keys(MEANING).length} evidence types, ${ev.claims.length} claims`);
