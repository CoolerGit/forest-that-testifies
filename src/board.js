// Case board: every developer claim, the proof it needs, and the cards that provide it, all read from the
// Graphify case graph. A missing link can be traced: the plants the graph connects to it light up in the forest.
import { fieldNotes } from './graph.js';
import { mainPhoto } from './card.js';

const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => Object.assign(document.createElement(tag), cls ? { className: cls } : {}, text != null ? { textContent: text } : {});
const words = (t) => t.replaceAll('-', ' ');

export function createBoard({ claims, cards, plants, onTrace }) {
  const dialog = $('board');

  function render() {
    const hand = cards.map((p) => p.species);
    $('boardRows').replaceChildren(...claims.map((c, i) => {
      const notes = fieldNotes(c.id, hand);
      const gaps = notes.filter((n) => !n.inHand.length).map((n) => words(n.tag));
      const row = el('section', 'b-row');
      const claim = el('div', 'b-claim-card');
      claim.append(el('span', 'b-claim-n', `Claim ${i + 1}`), el('q', null, c.text),
        el('span', `b-status ${gaps.length ? 'gap' : 'met'}`, gaps.length ? `Missing ${gaps.join(' and ')}` : 'Your case file covers it'));
      const needs = el('ul', 'b-needs');
      needs.append(...notes.map((n) => {
        const li = el('li', `b-need ${n.inHand.length ? 'met' : 'gap'}`);
        const holders = el('div', 'b-holders');
        if (n.inHand.length) {
          holders.append(...n.inHand.map((s) => {
            const p = cards.find((x) => x.species === s);
            const chip = el('span', 'b-card');
            const ph = p && mainPhoto(p);
            const img = el('span', 'b-card-photo');
            if (ph) img.style.backgroundImage = `url("${ph.local || ph.url}")`;
            chip.append(img, el('em', null, s));
            return chip;
          }));
        } else {
          const found = plants.filter((p) => n.elsewhere.includes(p.species) && !p.discredited);
          const b = el('button', 'btn btn-small b-trace', `Mark ${found.length} plant${found.length === 1 ? '' : 's'} in the forest`);
          b.type = 'button';
          b.disabled = !found.length;
          b.onclick = () => { dialog.close(); onTrace(n.tag, n.elsewhere); };
          holders.append(b);
        }
        li.append(el('span', 'b-need-tag', words(n.tag)), el('span', 'b-string'), holders);
        return li;
      }));
      row.append(claim, needs);
      return row;
    }));
  }

  $('closeBoard').onclick = () => dialog.close();
  return {
    open() { render(); dialog.showModal(); dialog.scrollTop = 0; },
  };
}
