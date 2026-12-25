// Hearing scene: the developer makes a claim, the player presents up to three cards, the rules decide.
import { resolveHearing } from './rules.js';
import { coach } from './coach.js';
import { fieldNotes } from './graph.js';
import { mountStage } from './pixelstage.js';
import { setRibbon, shownGrade, icon, mainPhoto } from './card.js';

const $ = (id) => document.getElementById(id);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = 'cubic-bezier(.2,.8,.2,1)';
const HAND = 3;
const wait = (ms) => new Promise((r) => setTimeout(r, reduced() ? Math.min(ms, 120) : ms));
const words = (t) => t.replaceAll('-', ' ');
const list = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

// What the developer says when he attacks a card. Built from the same facts that graded it.
function attackLine(p) {
  const name = p.species;
  if (p.grade === 'trap') {
    const why = { introduced: "It isn't even native to Peninsular Malaysia.", invasive: "It's an invasive weed.", cultivated: 'Someone planted that.' }[p.status];
    return `${name}? ${why || "It isn't native here."} That tells the panel nothing about this forest.`;
  }
  if (p.grade === 'inferred') {
    if (!p.roleSource) return `${name}. Says who? Nobody has published what it does here.`;
    if (p.uncertaintyM == null) return `${name}, recorded where exactly? Nobody wrote down how accurate that location is.`;
    return `Accurate to ${Math.round(p.uncertaintyM)} m? That ${name} could be anywhere, even outside the forest.`;
  }
  return p.grade === 'observed'
    ? `${name}. Photographed ${Math.round(p.distanceM)} m from my road. ...I'll allow it.`
    : `${name}. That one is sourced. Fine.`;
}

function chip(text, cls = '') {
  const li = document.createElement('li');
  li.className = cls;
  li.textContent = words(text);
  return li;
}

// A played or selectable card. `big` cards sit on the table and carry the grade ribbon.
function cardEl(p, big) {
  const el = document.createElement(big ? 'article' : 'button');
  el.className = big ? 'ecard' : 'hcard';
  el.dataset.gbif = p.gbifId;
  const photo = document.createElement('div');
  photo.className = 'ecard-photo';
  const ph = mainPhoto(p);
  if (ph) photo.style.backgroundImage = `url("${ph.local || ph.url}")`;
  if (big) {
    const rib = document.createElement('p');
    setRibbon(rib, p);
    photo.append(rib);
  } else {
    photo.innerHTML = `<span class="badge stamp-${shownGrade(p)}">${icon(shownGrade(p))}</span>`;
  }
  const name = document.createElement('p');
  name.className = 'ecard-name';
  name.textContent = p.species;
  const tags = document.createElement('ul');
  tags.className = 'ecard-tags';
  tags.append(...(p.tags.length ? p.tags.map((t) => chip(t)) : [chip('no claims')]));
  el.append(photo, name, tags);
  if (!big) {
    el.type = 'button';
    el.setAttribute('aria-pressed', 'false');
    el.setAttribute('aria-label', `${p.species}, proves ${p.tags.map(words).join(', ') || 'nothing the hearing asks for'}`);
  }
  return el;
}

export function createHearing({ claims, cards, onExit, onFinish }) {
  const root = $('hearing');
  let index = 0, credibility = 100, picked = [], busy = false;
  const results = claims.map(() => null);
  const record = claims.map(() => ({ held: [], broke: [] })); // what the brief reports for each claim

  // Ace Attorney style: the line types out; click the text box to finish it at once.
  const court = $('court');
  mountStage($('stageCanvas'), court);
  let typing = null;
  function say(text, pose = 'idle') {
    court.dataset.pose = pose;
    const line = $('hLine');
    if (typing) typing.finish();
    if (reduced()) { line.textContent = text; return Promise.resolve(); }
    return new Promise((resolve) => {
      let i = 0;
      const tick = setInterval(() => { line.textContent = text.slice(0, ++i); if (i >= text.length) done(); }, 22);
      const done = () => { clearInterval(tick); line.textContent = text; typing = null; resolve(); };
      typing = { finish: done };
    });
  }
  $('textbox').onclick = () => typing?.finish();
  // Ace Attorney style interjection: the whole stage stops for one shout, then the line types out.
  async function burst(text) {
    if (reduced()) return;
    $('burstText').textContent = text;
    court.classList.remove('burst', 'shake');
    void court.offsetWidth;
    court.classList.add('burst', 'shake');
    await wait(750);
    court.classList.remove('burst');
  }

  function setCred(delta = 0) {
    credibility = Math.max(0, Math.min(100, credibility + delta));
    const bar = $('hCred');
    bar.style.width = `${credibility}%`;
    bar.classList.toggle('low', credibility < 40);
    $('hCredText').textContent = `${credibility}%`;
    if (delta && !reduced()) bar.parentElement.animate([{ transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], { duration: 240 });
  }

  function renderNeeds(final) {
    const claim = claims[index];
    const have = new Set(picked.flatMap((p) => (final ? (p.discredited ? [] : p.tags) : p.tags)));
    $('hNeeds').replaceChildren(...claim.needs.map((n) => chip(n, have.has(n) ? 'met' : final ? 'missed' : '')));
  }

  function renderHand() {
    const hand = $('hHand');
    hand.replaceChildren(...cards.map((p) => {
      const b = cardEl(p, false);
      const on = picked.includes(p);
      b.setAttribute('aria-pressed', String(on));
      b.disabled = busy || (!on && picked.length >= HAND);
      b.onclick = () => {
        picked = on ? picked.filter((x) => x !== p) : [...picked, p];
        renderHand();
        renderTable();
        renderNeeds(false);
      };
      const li = document.createElement('li');
      li.append(b);
      return li;
    }));
    if (!cards.length) hand.replaceChildren(Object.assign(document.createElement('li'), { className: 'hand-empty', textContent: 'Your case file is empty. Go back to the forest and collect evidence.' }));
    $('hPresent').disabled = busy || !picked.length;
    $('hPicked').textContent = `${picked.length} of ${HAND} chosen`;
  }

  function renderTable() {
    const table = $('hTable');
    const slots = [];
    for (let i = 0; i < HAND; i++) {
      const p = picked[i];
      if (p) slots.push(cardEl(p, true));
      else slots.push(Object.assign(document.createElement('div'), { className: 'ecard-empty', textContent: 'Empty' }));
    }
    table.replaceChildren(...slots);
  }

  function open(i) {
    index = i;
    picked = [];
    busy = false;
    const claim = claims[i];
    $('hCount').textContent = `Hearing ${i + 1} of ${claims.length}`;
    $('hProgress').replaceChildren(...claims.map((_, k) => {
      const li = document.createElement('li');
      li.className = results[k] === true ? 'won' : k === i ? 'now' : '';
      li.setAttribute('aria-label', `Hearing ${k + 1}${results[k] ? ', won' : k === i ? ', current' : ''}`);
      return li;
    }));
    $('hVerdict').hidden = true;
    $('hChoose').hidden = false;
    $('hTable').hidden = true; // the table appears when evidence is presented
    $('hNotes').hidden = true;
    $('hNotesBtn').setAttribute('aria-expanded', 'false');
    say(claim.text);
    setCred();
    renderTable();
    renderHand();
    renderNeeds(false);
    root.hidden = false;
    if (!reduced()) root.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: EASE });
    root.scrollTop = 0;
    $('hPresent').focus({ preventScroll: true });
    coach('hearing', $('hCoach'), { title: 'How the hearing works', text: 'Pick up to 3 cards that cover everything in the checklist. When you present, each card shows its real grade. The developer attacks your weakest card first and keeps going until one holds. Every Trap or Inferred card breaks, leaves your case file and costs 15 credibility. Losing a hearing costs 10. At 0% the panel stops listening.' });
  }

  async function present() {
    if (busy || !picked.length) return;
    busy = true;
    renderHand();
    $('hChoose').hidden = true;
    renderTable();
    $('hTable').hidden = false;
    if (!reduced()) $('hTable').animate([{ opacity: 0, transform: 'translateY(30px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: EASE });
    const claim = claims[index];
    const table = $('hTable');
    const els = () => [...table.querySelectorAll('.ecard')];

    await say("Let's see your evidence.");
    await wait(300);

    // Each card's grade is stamped as it lands.
    for (const el of els()) {
      const p = picked.find((x) => String(x.gbifId) === el.dataset.gbif);
      p.revealed = true;
      const rib = el.querySelector('.stamp');
      setRibbon(rib, p);
      if (!reduced()) rib.animate([{ transform: 'rotate(-45deg) scale(1.7)', opacity: 0 }, { transform: 'rotate(-45deg)', opacity: 1 }], { duration: 260, easing: EASE });
      el.classList.add(`graded-${p.grade}`);
      await wait(450);
    }

    const result = resolveHearing(claim, picked);
    await wait(300);
    for (const { card, broke } of result.attacks) {
      const el = table.querySelector(`[data-gbif="${card.gbifId}"]`);
      if (broke) await burst(card.grade === 'trap' ? 'Not native!' : 'Says who?');
      await say(attackLine(card), broke ? 'point' : 'hit');
      await wait(250);
      if (!reduced()) el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-10px) rotate(-2deg)' }, { transform: 'translateX(10px) rotate(2deg)' }, { transform: 'none' }], { duration: 300 });
      await wait(320);
      if (broke) {
        el.classList.add('broken');
        el.insertAdjacentHTML('beforeend', '<svg class="crack" viewBox="0 0 100 140" preserveAspectRatio="none" aria-hidden="true"><path d="M60 -2 L50 30 L64 52 L42 80 L57 104 L40 142 M50 30 L28 42 M42 80 L72 92"/></svg>');
        el.insertAdjacentHTML('beforeend', '<p class="ecard-verdict">Broken</p>');
        card.discredited = true;
        const at = cards.indexOf(card);
        if (at >= 0) cards.splice(at, 1);
        setCred(-15);
      } else {
        el.classList.add('holds');
        el.insertAdjacentHTML('beforeend', '<p class="ecard-verdict">Holds</p>');
      }
      await wait(900);
    }

    results[index] = result.won;
    record[index].held = result.standing;
    record[index].broke.push(...result.attacks.filter((a) => a.broke).map((a) => a.card));
    renderNeeds(true);
    if (!result.won) setCred(-10);
    const v = $('hVerdict');
    v.hidden = false;
    v.className = `verdict panel ${result.won ? 'won' : 'lost'}`;
    $('hVStamp').textContent = result.won ? 'Claim rejected' : 'Claim stands';
    $('hVText').textContent = result.won
      ? `The panel sides with the forest. Your evidence covered ${list(claim.needs.map(words))}.`
      : `The panel sides with the developer. Nothing left standing showed ${list(result.missing.map(words))}. Find it in the forest and come back.`;
    say(result.won ? (results.every(Boolean) ? 'Three for three. My lawyers will be in touch.' : 'Fine. That one goes to you. The next claim is mine.') : 'As I said. Nothing here worth stopping a road for.', result.won ? 'hit' : 'smug');
    const actions = [];
    const btn = (text, primary, fn) => {
      const b = Object.assign(document.createElement('button'), { className: `btn${primary ? ' btn-primary' : ''}`, textContent: text });
      b.onclick = fn;
      actions.push(b);
    };
    if (credibility <= 0) {
      $('hVStamp').textContent = 'The panel stops listening';
      $('hVText').textContent = 'Too much of your evidence broke under questioning. The case is over. Read the clues more carefully and try again.';
      say('I think we are done here.', 'smug');
      btn('Start again', true, () => location.reload());
    } else if (results.every(Boolean)) btn('Read the verdict', true, () => { root.hidden = true; onFinish({ record, credibility }); });
    else if (result.won) btn('Next hearing', true, () => open(results.findIndex((r) => r !== true)));
    else {
      btn('Back to the forest', true, () => { root.hidden = true; onExit(); });
      if (cards.length) btn('Choose other cards', false, () => open(index));
    }
    $('hVActions').replaceChildren(...actions);
    if (!reduced()) v.animate([{ opacity: 0, transform: 'translateY(16px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE });
    actions[0].focus({ preventScroll: true });
    v.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
    busy = false;
  }

  // Field notes: Graphify paths from the claim, through what it needs, to the plants in your case file.
  function renderNotes() {
    const notes = fieldNotes(claims[index].id, cards.map((p) => p.species));
    const box = $('hNotes');
    box.replaceChildren(
      Object.assign(document.createElement('p'), { className: 'notes-title', textContent: 'Field notes from the case graph' }),
      ...notes.map((n) => {
        const p = document.createElement('p');
        p.className = n.inHand.length ? 'note-met' : 'note-gap';
        const tag = Object.assign(document.createElement('strong'), { textContent: n.tag.replaceAll('-', ' ') });
        p.append(tag, n.inHand.length
          ? `: your case file links to it through ${list(n.inHand)}.`
          : `: nothing in your case file links to it. In the forest, look for ${list(n.elsewhere.slice(0, 3)) || 'other plants'}.`);
        return p;
      }),
      Object.assign(document.createElement('p'), { className: 'links-note', textContent: 'Traced through the case graph built with Graphify. It shows what each card can prove, not whether it will hold.' }),
    );
  }
  $('hNotesBtn').onclick = () => {
    const box = $('hNotes');
    box.hidden = !box.hidden;
    $('hNotesBtn').setAttribute('aria-expanded', String(!box.hidden));
    if (!box.hidden) renderNotes();
  };

  $('hPresent').onclick = present;
  $('hBack').onclick = () => { root.hidden = true; onExit(); };

  return {
    open,
    get index() { return index; },
    get done() { return results.every(Boolean); },
    nextOpen() { return results.findIndex((r) => r !== true); },
  };
}
