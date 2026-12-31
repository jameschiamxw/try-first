// The sound of steel on stone. It tells the player the angle: a steady clear hiss when it is right, a rough low growl when it is
// too steep, a thin hollow slide when it is too flat.
let ac, out, body, sing, rough, bg, sg, rg, muted = false;
export const grind = {
  wake() {
    if (ac) { ac.resume(); return; } const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
    try {
      ac = new A(); out = ac.createGain(); out.gain.value = muted ? 0 : .7; out.connect(ac.destination);
      const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const src = () => { const s = ac.createBufferSource(); s.buffer = b; s.loop = true; s.start(0, Math.random()); return s; }, band = (f, q) => { const n = ac.createBiquadFilter(); n.type = 'bandpass'; n.frequency.value = f; n.Q.value = q; return n; }, gain = () => { const g = ac.createGain(); g.gain.value = 0; g.connect(out); return g; };
      body = band(1500, .7); sing = band(3600, 7); rough = band(260, 2.2); bg = gain(); sg = gain(); rg = gain(); src().connect(body).connect(bg); src().connect(sing).connect(sg);
      const chop = ac.createGain(), o = ac.createOscillator(), od = ac.createGain(); chop.gain.value = .5; o.type = 'square'; o.frequency.value = 38; od.gain.value = .5; o.connect(od).connect(chop.gain); o.start(); src().connect(rough).connect(chop).connect(rg);
    } catch { ac = null; }
  },
  mute(m) { muted = m; if (out) out.gain.value = m ? 0 : .7; },
  // v: speed 0 to 1. err: degrees away from the right angle, plus is too steep. fine: how fine the stone is, 0 to 1.
  rub(v, err, fine, push) {
    if (!ac) return; const t = ac.currentTime, on = Math.max(0, 1 - Math.abs(err) / 5), hi = Math.min(1, Math.max(0, (err - 2.5) / 5)), lo = Math.min(1, Math.max(0, (-err - 2.5) / 5)), p = push ? 1 : .55;
    body.frequency.setTargetAtTime((1300 + 1500 * fine + v * 900) * (1 - .45 * lo), t, .04); sing.frequency.setTargetAtTime(3300 + 1700 * fine + v * 700, t, .04);
    bg.gain.setTargetAtTime(v * p * (.22 - .12 * fine) * (1 - .6 * lo), t, .03); sg.gain.setTargetAtTime(v * p * .55 * on, t, .03); rg.gain.setTargetAtTime(v * 1.5 * hi, t, .03);
    for (const g of [bg, sg, rg]) g.gain.setTargetAtTime(0, t + .09, .05);
  },
  quiet() { if (ac) for (const g of [bg, sg, rg]) { g.gain.cancelScheduledValues(ac.currentTime); g.gain.setTargetAtTime(0, ac.currentTime, .04); } },
};
