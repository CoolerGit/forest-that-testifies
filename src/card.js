// Evidence card (native <dialog>) and the case file tray. All record text goes in via textContent.
const $ = (id) => document.getElementById(id);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = 'cubic-bezier(.2,.8,.2,1)';

export const ICONS = {
  observed: '<path d="M1 8s2.5-5 7-5 7 5 7 5-2.5 5-7 5-7-5-7-5z"/><circle cx="8" cy="8" r="2"/>',
  cited: '<path d="M2 3h4.5A1.5 1.5 0 0 1 8 4.5V14a1.5 1.5 0 0 0-1.5-1.5H2zM14 3H9.5A1.5 1.5 0 0 0 8 4.5V14a1.5 1.5 0 0 1 1.5-1.5H14z"/>',
  inferred: '<path d="M5.5 6a2.5 2.5 0 1 1 3.6 2.2C8.4 8.6 8 9 8 10"/><circle cx="8" cy="13" r=".5"/>',
  trap: '<path d="M8 1.5 15 14H1z"/><path d="M8 6v4"/><circle cx="8" cy="12" r=".5"/>',
  sealed: '<rect x="3" y="7" width="10" height="7" rx="1.5"/><path d="M5 7V5a3 3 0 0 1 6 0v2"/>',
};
// A card's grade stays sealed until the hearing reveals it.
export const shownGrade = (plant) => (plant.revealed ? plant.grade : 'sealed');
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

export function openCard(plant, { inCase, full, onAdd, onRemove, onClose }) {
  current = { plant, onClose };
  const img = $('cardImg');
  img.hidden = !plant.photo;
  $('cardNoPhoto').hidden = !!plant.photo;
  if (plant.photo) { img.src = plant.photo.local || plant.photo.url; img.alt = `Photo of ${plant.species}`; }
  $('cardZoom').hidden = !plant.photo;
  $('cardZoom').onclick = img.onclick = () => enlarge(plant);
  $('cardCredit').replaceChildren(...(plant.photo ? ['Photo: ', plant.photo.creator, ', ', link(licenceName(plant.photo.licence), plant.photo.licence)] : []));

  const stamp = $('cardStamp');
  setRibbon(stamp, plant);

  $('cardName').textContent = plant.species;
  $('cardFamily').textContent = [plant.vernacular, plant.family].filter(Boolean).join(', ');
  $('cardReason').textContent = plant.revealed
    ? plant.reason[0].toUpperCase() + plant.reason.slice(1) + '.'
    : 'Graded at the hearing. Judge it by its status, location accuracy and source before you keep it.';
  $('cardRole').textContent = plant.role || 'No published role found for this plant.';
  $('cardTags').replaceChildren(...(plant.tags.length ? plant.tags : ['nothing the hearing asks for']).map((t) => {
    const li = document.createElement('li');
    li.textContent = t.replaceAll('-', ' ');
    return li;
  }));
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
  const src = $('cardSource');
  if (plant.roleSource) {
    const q = document.createElement('q');
    q.textContent = plant.roleSource.quote;
    src.replaceChildren(link(plant.roleSource.title, plant.roleSource.url), document.createElement('br'), q);
    for (const x of plant.extraSources || []) {
      const eq = document.createElement('q');
      eq.textContent = x.quote;
      src.append(document.createElement('br'), `For ${x.tags.join(', ')}: `, link(x.title, x.url), document.createElement('br'), eq);
    }
  } else src.textContent = 'No published source for its role here.';

  const add = $('cardAdd');
  add.textContent = plant.discredited ? 'Discredited at the hearing' : inCase ? 'Remove from case file' : 'Add to case file';
  add.disabled = plant.discredited || (!inCase && full);
  $('cardFull').hidden = inCase || !full;
  add.onclick = () => {
    if (inCase) { onRemove(); dialog.close(); return; }
    const from = (plant.photo ? img : stamp).getBoundingClientRect();
    onAdd();
    dialog.close();
    fly(plant, from);
  };
  $('cardLeave').onclick = () => dialog.close();

  dialog.showModal();
  dialog.scrollTop = 0; // autofocus on the button must not scroll the photo away on phones
  if (!reduced()) {
    dialog.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: EASE });
    stamp.animate([{ transform: 'rotate(-45deg) translateX(-110%)' }, { transform: 'rotate(-45deg) translateX(6%)', offset: 0.8 }, { transform: 'rotate(-45deg)' }],
      { duration: 320, delay: 180, easing: EASE, fill: 'backwards' });
  }
}

// Full-size photo: show the saved copy at once, swap in the original when it arrives (offline keeps the copy).
const lightbox = $('lightbox');
function enlarge(plant) {
  const lb = $('lbImg');
  lb.src = plant.photo.local || plant.photo.url;
  lb.alt = `Photo of ${plant.species}, enlarged`;
  const hi = new Image();
  hi.onload = () => { if (lightbox.open) lb.src = hi.src; };
  hi.src = plant.photo.url;
  $('lbCredit').replaceChildren(plant.species, ' photographed by ', plant.photo.creator, ', ', link(licenceName(plant.photo.licence), plant.photo.licence));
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
  if (plant.photo) ghost.style.backgroundImage = `url("${plant.photo.local || plant.photo.url}")`;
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
      if (p.photo) b.style.backgroundImage = `url("${p.photo.local || p.photo.url}")`;
      b.innerHTML = `<span class="badge stamp-${shownGrade(p)}">${icon(shownGrade(p))}</span>`;
      b.onclick = () => onOpen(p);
      li.append(b);
    } else li.className = 'slot-empty';
    items.push(li);
  }
  $('slots').replaceChildren(...items);
}
