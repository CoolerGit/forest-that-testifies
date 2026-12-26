// First-time tutorial notes. Each note shows once per browser; the Field guide repeats everything on demand.
const KEY = 'ftt-coach';
const seen = new Set(JSON.parse(localStorage.getItem(KEY) || '[]'));
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export const coached = (id) => seen.has(id);

// Show note `id` in element `box` (a .coach container). Resolves when the player dismisses it.
export function coach(id, box, { title, text, step, button = 'Got it' }) {
  if (seen.has(id)) return Promise.resolve();
  return new Promise((resolve) => {
    const head = document.createElement('p');
    head.className = 'coach-title';
    head.textContent = step ? `${title} (${step})` : title;
    const body = document.createElement('p');
    body.className = 'coach-text';
    body.textContent = text;
    const b = Object.assign(document.createElement('button'), { className: 'btn btn-primary coach-btn', textContent: button, type: 'button' });
    b.onclick = () => {
      seen.add(id);
      localStorage.setItem(KEY, JSON.stringify([...seen]));
      box.hidden = true;
      resolve();
    };
    box.replaceChildren(head, body, b);
    box.hidden = false;
    if (!reduced()) box.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160 });
    b.focus({ preventScroll: true });
  });
}
