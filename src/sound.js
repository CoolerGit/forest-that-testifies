// Game sounds, synthesised with Web Audio: no audio files to license or load. Mute is remembered.
let ac = null;
let muted = localStorage.getItem('ftt-mute') === '1';

// Browsers only allow audio after a user gesture; the Start button calls this.
export function unlock() {
  if (!ac) ac = new AudioContext();
  if (ac.state === 'suspended') ac.resume();
}
export const isMuted = () => muted;
export function setMuted(m) { muted = m; localStorage.setItem('ftt-mute', m ? '1' : '0'); }

function tone(freq, dur, { type = 'square', vol = 0.05, to = freq, delay = 0 } = {}) {
  if (!ac || muted) return;
  const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ac.destination);
  o.start(t); o.stop(t + dur);
}
function noise(dur, { vol = 0.06, freq = 1200, type = 'lowpass', delay = 0 } = {}) {
  if (!ac || muted) return;
  const t = ac.currentTime + delay, len = Math.ceil(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  src.buffer = buf; f.type = type; f.frequency.value = freq; g.gain.value = vol;
  src.connect(f).connect(g).connect(ac.destination);
  src.start(t);
}

export const sfx = {
  step: () => noise(0.05, { vol: 0.025, freq: 700 }),
  open: () => tone(520, 0.06, { vol: 0.03 }),
  keep: () => { tone(660, 0.09, { type: 'triangle', vol: 0.08 }); tone(990, 0.14, { type: 'triangle', vol: 0.08, delay: 0.08 }); },
  blip: () => tone(640 + Math.random() * 60, 0.025, { vol: 0.018 }),
  stamp: () => { tone(140, 0.16, { type: 'sine', vol: 0.18, to: 60 }); noise(0.06, { vol: 0.05, freq: 900 }); },
  shout: () => { tone(330, 0.22, { vol: 0.06, to: 160 }); noise(0.12, { vol: 0.04, freq: 2000, type: 'bandpass' }); },
  crack: () => { noise(0.18, { vol: 0.12, freq: 2500, type: 'highpass' }); tone(90, 0.12, { type: 'sine', vol: 0.12, to: 40 }); },
  hold: () => { tone(523, 0.1, { type: 'triangle', vol: 0.07 }); tone(784, 0.16, { type: 'triangle', vol: 0.07, delay: 0.09 }); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, { type: 'triangle', vol: 0.07, delay: i * 0.1 })),
  lose: () => { tone(392, 0.2, { type: 'triangle', vol: 0.07 }); tone(262, 0.35, { type: 'triangle', vol: 0.07, delay: 0.18 }); },
};
