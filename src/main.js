import './style.css';
import evidence from '../data/evidence.json';
import { startWalk } from './walk.js';

await Promise.all([document.fonts.load('600 15px Chillax'), document.fonts.load('italic 39px Gambetta')]).catch(() => {});

const when = new Date(evidence.snapshotDate).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
document.getElementById('snapshot').textContent = `Saved GBIF snapshot, ${when}`;

const walk = startWalk(evidence, {
  // Hearing scene arrives in Feature 3; until then the button hands the hand over as an event.
  onHearing: (cards) => document.dispatchEvent(new CustomEvent('hearing', { detail: cards })),
});

const title = document.getElementById('title');
document.getElementById('start').addEventListener('click', () => {
  title.classList.add('gone');
  document.body.classList.remove('intro');
  walk.play();
});
document.getElementById('start').focus();
