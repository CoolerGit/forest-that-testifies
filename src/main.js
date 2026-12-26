import './style.css';
import evidence from '../data/evidence.json';
import { startWalk } from './walk.js';
import { createHearing } from './hearing.js';
import { icon } from './card.js';
import { showBrief } from './brief.js';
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

// Field guide: open from the title, the walk HUD or the hearing.
const guide = document.getElementById('guide');
for (const chip of guide.querySelectorAll('[data-grade]')) chip.insertAdjacentHTML('afterbegin', icon(chip.dataset.grade));
for (const id of ['openGuide', 'titleGuide', 'hGuide']) document.getElementById(id).addEventListener('click', () => { guide.showModal(); guide.scrollTop = 0; });
document.getElementById('closeGuide').addEventListener('click', () => guide.close());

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
