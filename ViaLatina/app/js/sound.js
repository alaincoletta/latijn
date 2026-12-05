// Sound: synthesised tones for answers (good, bad, combo, win, level) and recorded clicks for
// buttons (button-sounds by Josh Comeau, MIT). One WebAudio context for both: iPhone and iPad
// ignore the volume of an <audio> element. The setting "Geluid" mutes everything.
//
// Clicks: every sound is an MP3 sprite with 4 to 8 pairs of samples, a "down" sample at
// k*1000 ms (190 ms) and an "up" sample at k*1000+200 ms (790 ms), k = 1..pairs. A press plays a
// random down sample, its release the up sample of the same pair, so repeated clicks never sound
// identical. The sprites are script files in js/data/sounds/ (base64), injected after the first
// user gesture and decoded then; a press before its sound is ready stays silent.
(function () {
  "use strict";
  const VL = (window.VL = window.VL || {});

  // ---------------------------------------------------------------------------
  // Roles: change a sound here (and in SOUNDS of tools/build-sounds.js). The first role whose
  // selector matches the pressed element wins. "saved" is an event, not a press.
  // ---------------------------------------------------------------------------
  const ROLES = [
    { role: "toggle", sel: 'input[type="checkbox"]', sound: { on: "tonal-on", off: "tonal-off" }, volume: 0.35 },
    { role: "primary", sel: ".btn:not(.ghost), .lessonbtn", sound: "hi75-space", volume: 0.40 },
    { role: "option", sel: ".opt, .seg button, .btn.ghost, .chip, .flag, .refbtn, .rp-word", sound: "uhk-soft", volume: 0.35 },
    { role: "tile", sel: ".tile, .cut, .sentence .w, .passage .pw, .bucket, .fcard, .wordtbl td", sound: "sd-clicky", volume: 0.30 },
    { role: "nav", sel: ".tabbar a, .node, .iconbtn, a.barrow, .navlink, .userbtn, .usermenu a, a.choice, a.secitem, .pager a, a.storycard, a.wchip, details.qa > summary", sound: "mx-master-3", volume: 0.30 },
    // Catch-alls (last, so the roles above win): every other link, menu and button also clicks.
    { role: "link", sel: "a[href], summary", sound: "mx-master-3", volume: 0.25 },
    { role: "button", sel: "button, select, [role='button']", sound: "uhk-soft", volume: 0.30 },
    { role: "saved", sound: "lock-closed", volume: 0.45, event: true },
  ];
  const PITCH = 0.04; // playbackRate varies by ±4% per sample
  const DOWN = [0, 190], UP = [200, 790]; // ms after k*1000, and length

  const byRole = Object.fromEntries(ROLES.map((r) => [r.role, r]));
  const pressSel = ROLES.filter((r) => !r.event).map((r) => r.sel).join(", ");
  const soundNames = [...new Set(ROLES.flatMap((r) => (typeof r.sound === "string" ? [r.sound] : Object.values(r.sound))))];

  // ---------------------------------------------------------------------------
  // Audio context and tones
  // ---------------------------------------------------------------------------
  let ctx = null;
  const ac = () => {
    if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  };
  const on = () => !(VL.store && VL.store.state && !VL.store.state.settings.sound);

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
  const TONES = {
    good: () => { tone(660, 0, 0.12, "triangle"); tone(990, 0.09, 0.18, "triangle"); },
    bad: () => { tone(220, 0, 0.18, "sawtooth", 0.07); tone(180, 0.12, 0.2, "sawtooth", 0.06); },
    combo: () => { [660, 830, 990, 1320].forEach((f, i) => tone(f, i * 0.07, 0.12, "triangle", 0.1)); },
    win: () => { [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.12, 0.3, "triangle", 0.14)); },
    level: () => { [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.1, 0.35, "square", 0.06)); },
  };

  // ---------------------------------------------------------------------------
  // Loading and decoding the sprites
  // ---------------------------------------------------------------------------
  const stats = { injected: 0, loaded: 0, decoded: 0, failed: 0, down: 0, up: 0, byRole: {}, last: null };
  const buffers = {}; // name -> { buf, pairs }
  let loading = false;

  function b64ToArrayBuffer(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out.buffer;
  }
  function decode(name) {
    const data = VL.soundData && VL.soundData[name];
    const c = ac();
    if (!data || !c) { stats.failed++; return; }
    const ok = (buf) => { buffers[name] = { buf, pairs: data.pairs }; stats.decoded++; delete VL.soundData[name]; };
    const ko = () => { stats.failed++; };
    try {
      // Old Safari only has the callback form; newer browsers also return a promise.
      const p = c.decodeAudioData(b64ToArrayBuffer(data.mp3), ok, ko);
      if (p && p.catch) p.catch(() => {});
    } catch (e) { ko(); }
  }
  function load() {
    if (loading) return;
    loading = true;
    soundNames.forEach((name) => {
      const s = document.createElement("script");
      s.src = `js/data/sounds/${name}.js`;
      s.async = true;
      s.dataset.sound = name;
      s.onload = () => { stats.loaded++; decode(name); };
      s.onerror = () => { stats.failed++; };
      document.head.appendChild(s);
      stats.injected++;
    });
  }

  // ---------------------------------------------------------------------------
  // Playing a sample (as button-sounds' player: start at the sprite offset, stop after its length)
  // ---------------------------------------------------------------------------
  function start(name, part, pair, volume, role) {
    const s = buffers[name];
    const c = ctx;
    if (!s || !c || !on()) return false;
    const k = (pair % s.pairs) + 1;
    const [offset, len] = part === "down" ? DOWN : UP;
    const src = c.createBufferSource();
    src.buffer = s.buf;
    src.playbackRate.value = 1 + (Math.random() * 2 - 1) * PITCH;
    const g = c.createGain();
    g.gain.value = volume;
    src.connect(g);
    g.connect(c.destination);
    src.start(0, (k * 1000 + offset) / 1000, len / 1000);
    stats[part]++;
    stats.byRole[role] = (stats.byRole[role] || 0) + 1;
    stats.last = `${role}:${name}:${part}${k}`;
    return true;
  }
  const soundFor = (r, state) => (typeof r.sound === "string" ? r.sound : r.sound[state || "on"]);
  const lastPair = {};
  // press(role[, state]) plays a random "down" sample; returns the pair index, or null when silent.
  function press(role, state) {
    const r = byRole[role];
    if (!r || !on()) return null;
    ac();
    const name = soundFor(r, state);
    const s = buffers[name];
    if (!s) return null;
    const pair = Math.floor(Math.random() * s.pairs);
    lastPair[role] = pair;
    return start(name, "down", pair, r.volume, role) ? pair : null;
  }
  // release(role[, pair[, state]]) plays the "up" sample of the same pair as the last press.
  function release(role, pair, state) {
    const r = byRole[role];
    if (!r) return false;
    const p = pair == null ? lastPair[role] : pair;
    if (p == null) return false;
    return start(soundFor(r, state), "up", p, r.volume, role);
  }
  // Events: a whole click (down, then up) without a press, e.g. "saved".
  function event(role) {
    const pair = press(role);
    if (pair != null) setTimeout(() => release(role, pair), 90);
  }

  // ---------------------------------------------------------------------------
  // One delegated listener for the whole app (the DOM is rebuilt on every screen)
  // ---------------------------------------------------------------------------
  function roleOf(target, phase) {
    const el = target && target.closest ? target.closest(pressSel) : null;
    if (!el || el.disabled || el.closest("[disabled], [data-nosound]") || el.getAttribute("aria-disabled") === "true") return null;
    const r = ROLES.find((x) => !x.event && el.matches(x.sel));
    if (!r) return null;
    // A checkbox changes state after pointerdown but before click.
    const state = r.role === "toggle" ? ((phase === "down" ? !el.checked : el.checked) ? "on" : "off") : undefined;
    return { role: r.role, state };
  }
  function labelTarget(t) {
    const lab = t && t.closest ? t.closest("label") : null;
    return lab && lab.control && lab.control.type === "checkbox" ? lab.control : t;
  }
  let pendingUp = null;
  let lastPointer = -1e9;
  function cancelPending() { if (pendingUp) { window.removeEventListener("pointerup", pendingUp); pendingUp = null; } }
  function onGesture() {
    if (!on()) return;
    ac();
    if (!loading) load();
  }
  document.addEventListener("pointerdown", (ev) => {
    try {
      onGesture();
      cancelPending();
      lastPointer = performance.now();
      if (ev.button > 0) return;
      const hit = roleOf(labelTarget(ev.target), "down");
      if (!hit) return;
      const pair = press(hit.role, hit.state);
      if (pair == null) return;
      pendingUp = () => { pendingUp = null; release(hit.role, pair, hit.state); };
      window.addEventListener("pointerup", pendingUp, { once: true });
    } catch (e) { /* sound must never break the app */ }
  }, true);
  window.addEventListener("pointercancel", cancelPending, true);
  document.addEventListener("keydown", () => { try { onGesture(); } catch (e) { /* */ } }, true);
  // Keyboard clicks (Enter, Space, number keys) have detail 0: play down, then up 90 ms later.
  // A label forwards a pointer click to its checkbox with detail 0 too: skip clicks that
  // follow a pointer press.
  document.addEventListener("click", (ev) => {
    try {
      if (ev.detail !== 0 || performance.now() - lastPointer < 1000) return;
      const hit = roleOf(labelTarget(ev.target), "click");
      if (!hit) return;
      const pair = press(hit.role, hit.state);
      if (pair != null) setTimeout(() => release(hit.role, pair, hit.state), 90);
    } catch (e) { /* */ }
  }, true);

  VL.sound = {
    ROLES, stats, press, release, event, load,
    // Tones for answers: good, bad, combo, win, level. Unknown names are silent.
    play(name) {
      try {
        if (!on() || !TONES[name]) return;
        TONES[name]();
      } catch (e) { /* audio unavailable */ }
    },
    status() { return { names: soundNames.length, injected: stats.injected, ready: Object.keys(buffers).length, failed: stats.failed }; },
    soundOf(role, state) { const r = byRole[role]; return r ? soundFor(r, state) : null; },
  };
})();
