import './style.css';
import evidence from '../data/evidence.json';
import { startWalk } from './walk.js';
import { createHearing } from './hearing.js';

await Promise.all([document.fonts.load('600 15px Chillax'), document.fonts.load('italic 39px Gambetta')]).catch(() => {});

const when = new Date(evidence.snapshotDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
document.getElementById('snapshot').textContent = `Saved GBIF snapshot, ${when}`;

let hearing;
const walk = startWalk(evidence, {
  onHearing: () => { walk.pause(); hearing.open(hearing.nextOpen()); },
});
hearing = createHearing({
  claims: evidence.claims,
  cards: walk.cards,
  onExit: () => walk.resume(),
  // Brief scene arrives in Feature 5.
  onFinish: (summary) => document.dispatchEvent(new CustomEvent('brief', { detail: summary })),
});

const title = document.getElementById('title');
document.getElementById('start').addEventListener('click', () => {
  title.classList.add('gone');
  document.body.classList.remove('intro');
  walk.play();
});
document.getElementById('start').focus();
