// The ending: a winning header, then a one-page brief that cites every line. Prints to A4 via @media print.
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => Object.assign(document.createElement(tag), cls ? { className: cls } : {}, text != null ? { textContent: text } : {});
const link = (text, href) => Object.assign(el('a', null, text), { href, target: '_blank', rel: 'noopener noreferrer' });
const words = (t) => t.replaceAll('-', ' ');
const date = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'date not recorded');
const GRADE = { observed: 'Observed', cited: 'Cited', inferred: 'Inferred', trap: 'Trap' };
const STATUS = { native: 'native to Peninsular Malaysia', introduced: 'not native to Peninsular Malaysia', invasive: 'invasive in Malaysia', cultivated: 'cultivated in Malaysia', unknown: 'status unknown' };

function cardLine(p) {
  const li = el('li', 'b-card');
  const head = el('p', 'b-card-head');
  head.append(Object.assign(el('em', null, p.species)), p.malay ? ` (${p.malay.name})` : '', `, ${GRADE[p.grade]}`);
  const role = el('p', null, p.role ? `${p.role} It is ${STATUS[p.status] || STATUS.unknown}.` : `It is ${STATUS[p.status] || STATUS.unknown}.`);
  const rec = el('p', 'b-meta');
  const acc = p.uncertaintyM == null ? 'accuracy not recorded' : `accurate to ${Math.round(p.uncertaintyM)} m`;
  rec.append(link(`GBIF ${p.gbifId}`, `https://www.gbif.org/occurrence/${p.gbifId}`),
    `, ${p.basisOfRecord.toLowerCase().replaceAll('_', ' ')}${p.recordedBy ? ` by ${p.recordedBy}` : ''}, ${date(p.eventDate)}, ${acc}, ${Math.round(p.distanceM)} m from the road.`);
  li.append(head, role, rec);
  if (p.roleSource) {
    const src = el('p', 'b-meta');
    src.append('Source: ', link(p.roleSource.title, p.roleSource.url), '. ', Object.assign(el('q'), { textContent: p.roleSource.quote }));
    li.append(src);
  }
  for (const x of p.extraSources || []) {
    const src = el('p', 'b-meta');
    src.append(`For ${x.tags.map(words).join(', ')}: `, link(x.title, x.url), '. ', Object.assign(el('q'), { textContent: x.quote }));
    li.append(src);
  }
  return li;
}

export function showBrief(evidence, { record, credibility }) {
  const root = $('ending');
  const claims = evidence.claims;
  const held = record.flatMap((r) => r.held);
  const unique = [...new Map(held.map((p) => [p.gbifId, p])).values()];
  const broke = [...new Map(record.flatMap((r) => r.broke).map((p) => [p.gbifId, p])).values()];

  // The result: credibility as the same meter the hearing used, then the cards that held, photo first.
  $('endCred').textContent = `${credibility}%`;
  $('endMeter').style.transform = `scaleX(${credibility / 100})`;
  $('endMeter').classList.toggle('low', credibility < 40);
  $('endHeldTitle').textContent = `The evidence that held${broke.length ? `, and ${broke.length} card${broke.length === 1 ? '' : 's'} that broke` : ''}`;
  $('endCards').replaceChildren(...[...unique, ...broke].map((p) => {
    const li = el('li', broke.includes(p) ? 'end-card broke' : 'end-card');
    const ph = p.photo || p.speciesPhoto;
    const img = el('div', 'end-card-photo');
    if (ph) img.style.backgroundImage = `url("${ph.local || ph.url}")`;
    li.append(img, Object.assign(el('em', null, p.species)), el('span', null, broke.includes(p) ? 'Broke' : GRADE[p.grade]));
    return li;
  }));

  const today = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
  $('briefDate').textContent = today;
  $('briefSummary').textContent = `The developer of the road through Shah Alam Community Forest argued three claims. Each was answered with plant records from the forest, graded by how far they can be trusted, and each was rejected. ${unique.length} record${unique.length === 1 ? '' : 's'} held under questioning. Final credibility: ${credibility}%.`;

  $('briefClaims').replaceChildren(...claims.map((c, i) => {
    const sec = el('section', 'b-claim');
    sec.append(el('h3', null, `Claim ${i + 1}: rejected`));
    const q = el('blockquote', null, c.text);
    const need = el('p', null, `To reject it, the evidence had to show ${c.needs.map(words).join(' and ')}. These records held:`);
    const ul = el('ul', 'b-cards');
    ul.append(...record[i].held.map(cardLine));
    sec.append(q, need, ul);
    return sec;
  }));

  const brk = $('briefBroke');
  brk.hidden = !broke.length;
  $('briefBrokeList').replaceChildren(...broke.map((p) => {
    const li = el('li');
    li.append(Object.assign(el('em', null, p.species)), `, ${GRADE[p.grade]}: ${p.reason}.`);
    return li;
  }));

  const corr = evidence.corridor, forest = evidence.forest;
  $('briefMethod').replaceChildren(...[
    ['Forest boundary: OpenStreetMap relation ', link(String(forest.osmRelation), `https://www.openstreetmap.org/relation/${forest.osmRelation}`), ', tagged as a disputed boundary.'],
    ['Road: OpenStreetMap way ', link(String(corr.osmWay), `https://www.openstreetmap.org/way/${corr.osmWay}`), `, tagged highway=${corr.tags.highway}.`],
    [`Plant records: GBIF occurrence snapshot of ${date(evidence.snapshotDate)}, every record within 1 km of the road.`],
    ['Native status: ', link('Kew World Checklist of Vascular Plants', 'https://powo.science.kew.org/'), ', distribution in Malaya, read through the GBIF API.'],
    ["This is a game. The developer, the hearing, the panel and every claim made in it are fictional. They are not based on real events and do not quote or represent any real person, company or government body. Shah Alam Community Forest, the road under construction and the plant records are real, drawn from OpenStreetMap, GBIF and Kew's World Checklist."],
    ['Grades are set by fixed rules in the open source code: native status, a published source for the role, location accuracy of 100 m or better, and distance from the road. No AI decides a grade.'],
  ].map((parts) => { const li = el('li'); li.append(...parts); return li; }));

  root.hidden = false;
  root.scrollTop = 0;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    $('endStamp').animate([{ transform: 'rotate(-4deg) scale(1.8)', opacity: 0 }, { transform: 'rotate(-4deg)', opacity: 1 }], { duration: 320, delay: 250, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'backwards' });
  }
  $('endPrint').focus({ preventScroll: true });
}

$('endPrint').onclick = () => print();
$('endAgain').onclick = () => location.reload();
