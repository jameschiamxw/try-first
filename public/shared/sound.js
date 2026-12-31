// All sound is made here, so there are no audio files to load.
let ac, out, noise, blade, band, muted = false;
function init() {
  const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); out = ac.createGain(); out.gain.value = muted ? 0 : .8; out.connect(ac.destination);
  const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < d.length; i++) { l = l * .6 + (Math.random() * 2 - 1) * .4; d[i] = l; }
  noise = b; const s = ac.createBufferSource(); s.buffer = b; s.loop = true; band = ac.createBiquadFilter(); band.type = 'bandpass'; band.frequency.value = 1400; band.Q.value = .7; blade = ac.createGain(); blade.gain.value = 0; s.connect(band).connect(blade).connect(out); s.start();
}
const hiss = (f, len, vol, q = 1, to = f) => { if (!ac) return; const t = ac.currentTime, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(b).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len); };
const tone = (f, len, vol, type = 'sine', to = f, at = 0) => { if (!ac) return; const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len); };
export const sfx = {
  wake() { try { if (!ac) init(); ac?.resume(); } catch {} },
  mute(m) { muted = m; if (out) out.gain.value = m ? 0 : .8; },
  slice(v, on) { if (!ac) return; const t = ac.currentTime; band.frequency.setTargetAtTime(900 + v * 1500, t, .05); blade.gain.setTargetAtTime(on ? .1 + v * .28 : .03, t, .03); blade.gain.setTargetAtTime(0, t + .1, .06); },
  quiet() { if (ac) blade.gain.setTargetAtTime(0, ac.currentTime, .05); },
  plop() { hiss(420, .14, .5, 1.2, 160); tone(130, .12, .22, 'sine', 70); },
  thunk() { tone(150, .16, .5, 'sine', 55); hiss(700, .07, .4); },
  whoosh() { hiss(300, .7, .35, .8, 1200); },
  ouch() { tone(170, .18, .16, 'triangle', 110); },
  ding() { tone(660, .5, .16); tone(990, .7, .13, 'sine', 990, .11); },
};
