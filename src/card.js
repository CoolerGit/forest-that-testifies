// Evidence card (native <dialog>) and the case file tray. All record text goes in via textContent.
import { coach, coached } from './coach.js';
import { connected } from './graph.js';
const $ = (id) => document.getElementById(id);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = 'cubic-bezier(.2,.8,.2,1)';

export const ICONS = {
  observed: '<path d="M1 8s2.5-5 7-5 7 5 7 5-2.5 5-7 5-7-5-7-5z"/><circle cx="8" cy="8" r="2"/>',
  cited: '<path d="M2 3h4.5A1.5 1.5 0 0 1 8 4.5V14a1.5 1.5 0 0 0-1.5-1.5H2zM14 3H9.5A1.5 1.5 0 0 0 8 4.5V14a1.5 1.5 0 0 1 1.5-1.5H14z"/>',
  inferred: '<path d="M5.5 6a2.5 2.5 0 1 1 3.6 2.2C8.4 8.6 8 9 8 10"/><circle cx="8" cy="13" r=".5"/>',
  trap: '<path d="M8 1.5 15 14H1z"/><path d="M8 6v4"/><circle cx="8" cy="12" r=".5"/>',
  ungraded: '<rect x="3" y="7" width="10" height="7" rx="1.5"/><path d="M5 7V5a3 3 0 0 1 6 0v2"/>',
};
// A card's grade stays hidden ("ungraded") until the hearing reveals it.
export const shownGrade = (plant) => (plant.revealed ? plant.grade : 'ungraded');
export function setRibbon(el, plant) {
  const g = shownGrade(plant);
  el.className = `stamp stamp-${g}`;
  el.innerHTML = `${icon(g)}<span></span>`;
  el.querySelector('span').textContent = g;
}
export const icon = (grade) =>
  `<svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[grade]}</svg>`;

const date = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'date not recorded');
const words = (s) => s.toLowerCase().replaceAll('_', ' ');
export function licenceName(url = '') {
  if (/publicdomain\/zero/.test(url)) return 'CC0';
  if (/publicdomain/.test(url)) return 'public domain';
  const m = url.match(/licenses\/([a-z-]+)\/([\d.]+)/);
  return m ? `CC ${m[1].toUpperCase()} ${m[2]}` : 'licence unknown';
}
function link(text, href) {
  const a = document.createElement('a');
  a.href = href; a.textContent = text; a.target = '_blank'; a.rel = 'noopener noreferrer';
  return a;
}

const dialog = $('card');
let current = null;

// The record's own photo, or one borrowed from another Malaysian record of the species.
export const mainPhoto = (p) => p.photo || p.speciesPhoto || null;
const src = (shot) => shot.local || shot.url;

// Every photo the card can show: this record first, then the species gallery.
function shots(plant) {
  const own = plant.photo ? [{ ...plant.photo, own: true }] : [];
  const gal = (plant.gallery || []).map((g) => ({ ...g, local: g.gbifId === plant.speciesPhoto?.gbifId ? plant.speciesPhoto.local : undefined }));
  return [...own, ...gal];
}

function showShot(plant, shot) {
  const img = $('cardImg');
  img.src = src(shot);
  img.alt = `Photo of ${plant.species}`;
  const credit = ['Photo: ', shot.creator, ', ', link(licenceName(shot.licence), shot.licence)];
  if (!shot.own) credit.push('. From ', link(`another record of this species in Malaysia`, `https://www.gbif.org/occurrence/${shot.gbifId}`), shot.place ? ` (${shot.place})` : '');
  $('cardCredit').replaceChildren(...credit);
  $('cardZoom').onclick = img.onclick = () => enlarge(plant, shot);
  for (const t of $('cardThumbs').children) t.firstChild.setAttribute('aria-current', String(t.dataset.url === shot.url));
}

// Where the species is recorded in Peninsular Malaysia: GBIF occurrence density over GBIF's base map, zoom 6.
const TILES = [[49, 30], [50, 30], [49, 31], [50, 31]];
function renderMap(plant) {
  const box = $('cardMap');
  box.closest('.range').hidden = !plant.speciesKey;
  if (!plant.speciesKey) return;
  box.replaceChildren(...TILES.flatMap(([x, y]) => [
    Object.assign(document.createElement('img'), { src: `https://tile.gbif.org/3857/omt/6/${x}/${y}@1x.png?style=gbif-light`, alt: '', loading: 'lazy' }),
  ]));
  const dots = document.createElement('div');
  dots.className = 'range-dots';
  dots.append(...TILES.map(([x, y]) => Object.assign(document.createElement('img'), {
    src: `https://api.gbif.org/v2/map/occurrence/density/6/${x}/${y}@1x.png?taxonKey=${plant.speciesKey}&style=green.poly&bin=hex&hexPerTile=18`, alt: '', loading: 'lazy',
  })));
  const pin = Object.assign(document.createElement('span'), { className: 'range-pin', title: 'Shah Alam Community Forest' });
  box.append(dots, pin);
  box.querySelectorAll('img').forEach((i) => { i.onerror = () => { box.closest('.range').hidden = true; }; });
}

export function openCard(plant, { inCase, full, onAdd, onRemove, onClose }) {
  current = { plant, onClose };
  const img = $('cardImg');
  const all = shots(plant);
  img.hidden = !all.length;
  $('cardNoPhoto').hidden = !!all.length;
  $('cardZoom').hidden = !all.length;
  $('cardThumbs').replaceChildren(...(all.length > 1 ? all : []).map((shot, i) => {
    const li = document.createElement('li');
    li.dataset.url = shot.url;
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'thumb' });
    b.setAttribute('aria-label', `Show photo ${i + 1} of ${all.length}`);
    const t = Object.assign(document.createElement('img'), { src: src(shot), alt: '', loading: 'lazy' });
    t.onerror = () => li.remove();
    b.append(t);
    b.onclick = () => showShot(plant, shot);
    li.append(b);
    return li;
  }));
  if (all.length) showShot(plant, all[0]);
  else $('cardCredit').replaceChildren();
  renderMap(plant);

  const stamp = $('cardStamp');
  setRibbon(stamp, plant);

  $('cardName').textContent = plant.species;
  $('cardFamily').replaceChildren(...(plant.malay ? [link(plant.malay.name, plant.malay.url), ' in Malay, '] : []), [plant.vernacular, plant.family].filter(Boolean).join(', '));
  $('cardReason').textContent = plant.revealed
    ? plant.reason[0].toUpperCase() + plant.reason.slice(1) + '.'
    : 'Graded at the hearing. Judge it by its status, location accuracy and source before you keep it.';
  $('cardRole').textContent = plant.role || 'No published role found for this plant.';
  $('cardTags').replaceChildren(...(plant.tags.length ? plant.tags : ['nothing the hearing asks for']).map((t) => {
    const li = document.createElement('li');
    li.textContent = t.replaceAll('-', ' ');
    return li;
  }));
  // Connected evidence from the Graphify case graph.
  const links = connected(plant.species);
  const words2 = (xs) => (xs.length <= 3 ? xs.join(', ') : `${xs.slice(0, 3).join(', ')} and ${xs.length - 3} more`);
  $('cardLinks').replaceChildren(...(links.length ? [
    Object.assign(document.createElement('p'), { className: 'links-title', textContent: 'Connected in the case graph' }),
    ...links.map((l) => {
      const p = document.createElement('p');
      const b = Object.assign(document.createElement('strong'), { textContent: l.tag.replaceAll('-', ' ') });
      p.append(b, `: also shown by ${words2(l.others)}`);
      return p;
    }),
    (() => { const p = Object.assign(document.createElement('p'), { className: 'links-note' }); p.append('Links inferred by Graphify from the case notes. ', link('Open the case graph', '/case-graph.html')); return p; })(),
  ] : []));
  const acc = plant.uncertaintyM == null ? 'accuracy not recorded' : `accurate to ${Math.round(plant.uncertaintyM)} m`;
  $('cardRecord').replaceChildren(link(`GBIF ${plant.gbifId}`, `https://www.gbif.org/occurrence/${plant.gbifId}`),
    `, ${words(plant.basisOfRecord)}${plant.recordedBy ? ` by ${plant.recordedBy}` : ''}, ${date(plant.eventDate)}, ${acc}`);
  $('cardWhere').textContent = `${Math.round(plant.distanceM)} m from the road, ${plant.insideForest ? 'inside' : 'outside'} the forest boundary`;
  const STATUS = {
    native: 'Native to Peninsular Malaysia',
    introduced: 'Not native to Peninsular Malaysia',
    invasive: 'Invasive in Malaysia',
    cultivated: 'Cultivated in Malaysia, not part of the wild forest',
    unknown: 'Status in Peninsular Malaysia not known',
  };
  const st = STATUS[plant.status] || STATUS.unknown;
  // Kew backs native or introduced only; invasive and cultivated come from the role source below.
  $('cardStatus').replaceChildren(...(plant.statusSource && ['native', 'introduced'].includes(plant.status) ? [st, ' (', link('Kew World Checklist', plant.statusSource.url), ')'] : [st]));
  const srcEl = $('cardSource');
  if (plant.roleSource) {
    const q = document.createElement('q');
    q.textContent = plant.roleSource.quote;
    srcEl.replaceChildren(link(plant.roleSource.title, plant.roleSource.url), document.createElement('br'), q);
    for (const x of plant.extraSources || []) {
      const eq = document.createElement('q');
      eq.textContent = x.quote;
      srcEl.append(document.createElement('br'), `For ${x.tags.join(', ')}: `, link(x.title, x.url), document.createElement('br'), eq);
    }
  } else srcEl.textContent = 'No published source for its role here.';

  const add = $('cardAdd');
  add.textContent = plant.discredited ? 'Discredited at the hearing' : inCase ? 'Remove from case file' : 'Add to case file';
  add.disabled = plant.discredited || (!inCase && full);
  $('cardFull').hidden = inCase || !full;
  add.onclick = () => {
    if (inCase) { onRemove(); dialog.close(); return; }
    const from = (mainPhoto(plant) ? img : stamp).getBoundingClientRect();
    onAdd();
    dialog.close();
    fly(plant, from);
  };
  $('cardLeave').onclick = () => dialog.close();

  dialog.showModal();
  dialog.scrollTop = 0;
  if (!coached('clues')) {
    const record = dialog.querySelector('.record');
    record.classList.add('teach');
    coach('clues', $('cardCoach'), { title: 'Read the clues', step: '3 of 4', text: "Its grade stays hidden until the hearing, but the facts below decide it. It will break if its Status says it is not native, if its Record is accurate only to worse than 100 m, or if its Source is missing. A native plant with a source, recorded close to the road, will hold." })
      .then(() => { record.classList.remove('teach'); $('cardAdd').focus(); });
  } // autofocus on the button must not scroll the photo away on phones
  if (!reduced()) {
    dialog.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: EASE });
    stamp.animate([{ transform: 'rotate(-45deg) translateX(-110%)' }, { transform: 'rotate(-45deg) translateX(6%)', offset: 0.8 }, { transform: 'rotate(-45deg)' }],
      { duration: 320, delay: 180, easing: EASE, fill: 'backwards' });
  }
}

// Full-size photo: show the saved copy at once, swap in the original when it arrives (offline keeps the copy).
const lightbox = $('lightbox');
function enlarge(plant, shot) {
  const lb = $('lbImg');
  lb.src = src(shot);
  lb.alt = `Photo of ${plant.species}, enlarged`;
  const hi = new Image();
  hi.onload = () => { if (lightbox.open) lb.src = hi.src; };
  hi.src = shot.url.replace('/medium.', '/original.');
  $('lbCredit').replaceChildren(plant.species, ' photographed by ', shot.creator, ', ', link(licenceName(shot.licence), shot.licence));
  lightbox.showModal();
  if (!reduced()) lb.animate([{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: EASE });
}
$('lbClose').onclick = () => lightbox.close();
lightbox.addEventListener('click', (e) => { if (e.target === lightbox || e.target.id === 'lbImg') lightbox.close(); });

dialog.addEventListener('close', () => {
  const cb = current?.onClose;
  current = null;
  cb?.();
});

// The collect moment: the photo flies from the card into its case file slot.
function fly(plant, from) {
  const slot = document.querySelector(`[data-gbif="${plant.gbifId}"]`);
  if (!slot || reduced()) return;
  const to = slot.getBoundingClientRect();
  const ghost = document.createElement('div');
  ghost.className = 'fly';
  if (mainPhoto(plant)) ghost.style.backgroundImage = `url("${src(mainPhoto(plant))}")`;
  Object.assign(ghost.style, { left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px` });
  document.body.append(ghost);
  slot.style.opacity = 0;
  const dx = to.left - from.left, dy = to.top - from.top, s = to.width / from.width, sy = to.height / from.height;
  ghost.animate([
    { transform: 'none', borderRadius: '10px' },
    { transform: `translate(${dx}px, ${dy}px) scale(${s}, ${sy})`, borderRadius: `${10 / s}px` },
  ], { duration: 420, easing: EASE }).finished.then(() => {
    ghost.remove();
    slot.style.opacity = '';
    slot.animate([{ transform: 'scale(1.18)' }, { transform: 'none' }], { duration: 200, easing: EASE });
  });
}

export function renderCaseFile(cards, max, onOpen) {
  $('caseCount').textContent = `Case file ${cards.length} of ${max}`;
  const items = [];
  for (let i = 0; i < max; i++) {
    const li = document.createElement('li');
    const p = cards[i];
    if (p) {
      const b = document.createElement('button');
      b.className = 'slot';
      b.dataset.gbif = p.gbifId;
      b.setAttribute('aria-label', `${p.species}, ${p.revealed ? p.grade : 'not yet graded'}. Open card`);
      if (mainPhoto(p)) b.style.backgroundImage = `url("${src(mainPhoto(p))}")`;
      b.innerHTML = `<span class="badge stamp-${shownGrade(p)}">${icon(shownGrade(p))}</span>`;
      b.onclick = () => onOpen(p);
      li.append(b);
    } else li.className = 'slot-empty';
    items.push(li);
  }
  $('slots').replaceChildren(...items);
}
