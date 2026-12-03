// Small DOM and data helpers shared by every screen.
(function () {
  "use strict";
  const VL = (window.VL = window.VL || {});

  function el(tag, props, ...kids) {
    const n = document.createElement(tag);
    if (props) {
      for (const [k, v] of Object.entries(props)) {
        if (v == null || v === false) continue;
        if (k === "class") n.className = v;
        else if (k === "text") n.textContent = v;
        else if (k === "html") n.innerHTML = v;
        else if (k === "style") n.setAttribute("style", v);
        else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
        else if (k === "disabled" || k === "checked" || k === "selected") n[k] = !!v;
        else n.setAttribute(k, v === true ? "" : v);
      }
    }
    kids.flat(Infinity).forEach((c) => { if (c != null && c !== false) n.append(c.nodeType ? c : document.createTextNode(String(c))); });
    return n;
  }
  const $ = (sel, root) => (root || document).querySelector(sel);
  const $$ = (sel, root) => [...(root || document).querySelectorAll(sel)];

  // Seeded random (mulberry32) so a lesson can be rebuilt identically.
  function rng(seed) {
    let a = typeof seed === "number" ? seed >>> 0 : hash(String(seed || Date.now()));
    return function () {
      a |= 0; a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  let R = Math.random;
  const rand = () => R();
  function seed(s) { R = s == null ? Math.random : rng(s); }
  function shuffle(a, r) { const x = a.slice(); const f = r || rand; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(f() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; }
  function pick(a, r) { return a.length ? a[Math.floor((r || rand)() * a.length)] : undefined; }
  function sample(a, n, r) { return shuffle(a, r).slice(0, n); }
  const uniq = (a, key) => { const s = new Set(); return a.filter((x) => { const k = key ? key(x) : x; if (s.has(k)) return false; s.add(k); return true; }); };

  const strip = (s) => (window.VL.morph ? VL.morph.strip(s) : s);
  // Typed answers: macron-insensitive, case-insensitive, trimmed; ignores end punctuation and double spaces.
  const norm = (s) => strip(String(s || "")).toLowerCase().replace(/[.,;:!?'"“”‘’()…]/g, "").replace(/\s+/g, " ").trim().replace(/^-+|-+$/g, ""); // "-que" = "que"
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

  // Latin display: plain by default, with macrons when the setting is on.
  function la(plain, mac) {
    const on = VL.store && VL.store.state && VL.store.state.settings.macrons;
    return on && mac ? mac : (mac ? strip(mac) : plain);
  }
  // Show a macron form with the capitalisation of the plain form.
  function laCase(plainForm, macForm) {
    const out = la(plainForm, macForm);
    return plainForm && plainForm[0] === plainForm[0].toUpperCase() ? cap(out) : out;
  }

  function today(d) {
    const x = d || new Date();
    return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  }
  function addDays(day, n) { const d = new Date(day + "T12:00:00"); d.setDate(d.getDate() + n); return today(d); }
  function daysBetween(a, b) { return Math.round((new Date(b + "T12:00:00") - new Date(a + "T12:00:00")) / 864e5); }

  VL.u = { el, $, $$, rng, hash, rand, seed, shuffle, pick, sample, uniq, norm, esc, cap, la, laCase, today, addDays, daysBetween, strip };
})();
