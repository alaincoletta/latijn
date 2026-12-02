// WebAudio beeps. No files, no network; muted by the setting.
(function () {
  "use strict";
  const VL = (window.VL = window.VL || {});
  let ctx = null;
  const ac = () => {
    if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  };
  function tone(freq, start, dur, type, vol) {
    const c = ac(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || "sine";
    o.frequency.value = freq;
    const t = c.currentTime + start;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.15, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }
  const SOUNDS = {
    tap: () => tone(660, 0, 0.06, "triangle", 0.06),
    good: () => { tone(660, 0, 0.12, "triangle"); tone(990, 0.09, 0.18, "triangle"); },
    bad: () => { tone(220, 0, 0.18, "sawtooth", 0.07); tone(180, 0.12, 0.2, "sawtooth", 0.06); },
    combo: () => { [660, 830, 990, 1320].forEach((f, i) => tone(f, i * 0.07, 0.12, "triangle", 0.1)); },
    win: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.12, 0.3, "triangle", 0.14)); },
    level: () => { [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.1, 0.35, "square", 0.06)); },
  };
  VL.sound = {
    play(name) {
      try {
        if (VL.store && VL.store.state && !VL.store.state.settings.sound) return;
        (SOUNDS[name] || SOUNDS.tap)();
      } catch (e) { /* audio unavailable */ }
    },
  };
})();
