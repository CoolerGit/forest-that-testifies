import './style.css';
import evidence from '../data/evidence.json';
import { startWalk } from './walk.js';
import { createHearing } from './hearing.js';
import { icon } from './card.js';
import { showBrief } from './brief.js';
import { createBoard } from './board.js';
import { unlock, isMuted, setMuted } from './sound.js';

await Promise.all([document.fonts.load('600 15px Chillax'), document.fonts.load('italic 39px Gambetta')]).catch(() => {});

const when = new Date(evidence.snapshotDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
document.getElementById('snapshot').textContent = `Saved GBIF snapshot, ${when}`;

let hearing;
const walk = startWalk(evidence, {
  onHearing: () => {
    const next = hearing.nextOpen();
    if (next < 0) return; // every claim already rejected; the ending is showing
    walk.pause();
    hearing.open(next);
  },
});
hearing = createHearing({
  claims: evidence.claims,
  cards: walk.cards,
  onExit: () => walk.resume(),
  onFinish: (summary) => showBrief(evidence, summary),
});

// Case board: claims, the proof they need, and your cards, from the Graphify case graph.
const board = createBoard({ claims: evidence.claims, cards: walk.cards, plants: walk.plants, onTrace: (tag, species) => walk.trace(tag, species) });

// Field guide: open from the title, the walk HUD or the hearing.
const guide = document.getElementById('guide');
for (const chip of guide.querySelectorAll('[data-grade]')) chip.insertAdjacentHTML('afterbegin', icon(chip.dataset.grade));
for (const id of ['openGuide', 'titleGuide', 'hGuide']) document.getElementById(id).addEventListener('click', () => { guide.showModal(); guide.scrollTop = 0; });
document.getElementById('closeGuide').addEventListener('click', () => guide.close());

// Esc pauses the walk, like any browser game. Native dialogs already close themselves on Esc.
const pause = document.getElementById('pause');
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !walk.active || document.querySelector('dialog[open]')) return;
  if (!document.getElementById('hearing').hidden || !document.getElementById('ending').hidden) return;
  e.preventDefault();
  pause.showModal();
});
const swap = (open) => () => { pause.close(); open(); };
document.getElementById('pResume').onclick = () => pause.close();
document.getElementById('pBoard').onclick = swap(() => board.open());
document.getElementById('pGuide').onclick = swap(() => { guide.showModal(); guide.scrollTop = 0; });
document.getElementById('openBoard').onclick = () => board.open();
const restart = document.getElementById('pRestart');
restart.onclick = () => { if (restart.dataset.armed) location.reload(); restart.dataset.armed = '1'; restart.textContent = 'Press again to start over'; };
pause.addEventListener('close', () => { delete restart.dataset.armed; restart.textContent = 'Start over'; });

const title = document.getElementById('title');
// Sound toggles (walk HUD and hearing) share one remembered setting.
const soundBtns = document.querySelectorAll('[data-sound]');
const paintSound = () => soundBtns.forEach((b) => { b.textContent = isMuted() ? 'Sound off' : 'Sound on'; b.setAttribute('aria-pressed', String(!isMuted())); });
soundBtns.forEach((b) => b.addEventListener('click', () => { setMuted(!isMuted()); paintSound(); }));
paintSound();

document.getElementById('start').addEventListener('click', () => {
  unlock();
  title.classList.add('gone');
  document.body.classList.remove('intro');
  walk.play();
});
document.getElementById('start').focus();
