// Anonymous statistics with Umami (cloud.umami.is): which screens are viewed, nothing else.
// - Only on the live site (alaincoletta.github.io): on file:// or localhost nothing is loaded,
//   so the app stays offline there.
// - One page view per screen (the app changes only the part after '#', which Umami does not see
//   by itself), e.g. /latijn/app/kaarten/woorden/s/1.2. Never the name, answers or progress.
// - A device can opt out ("Tel dit toestel niet mee" in Voor ouders): Umami's own flag
//   localStorage['umami.disabled'] is set; then the script is not even loaded.
(function () {
  "use strict";
  const VL = (window.VL = window.VL || {});
  const WEBSITE = "fb15b732-4e95-4edb-97a9-4d33cde9c7ba";
  const HOST = "alaincoletta.github.io";
  const SRC = "https://cloud.umami.is/script.js";

  const optedOut = () => { try { return !!localStorage.getItem("umami.disabled"); } catch (e) { return false; } };
  const live = () => location.hostname === HOST;
  let injected = false;
  let pending = null;

  function load() {
    if (injected || !live() || optedOut()) return;
    injected = true;
    const s = document.createElement("script");
    s.defer = true;
    s.src = SRC;
    s.dataset.websiteId = WEBSITE;
    s.dataset.autoTrack = "false"; // the app sends its own page views (see page())
    s.dataset.domains = HOST;
    s.onload = () => { if (pending) send(pending); };
    document.head.append(s);
  }
  // Screen address without highlights or other details: name plus at most three parts.
  function pathFor(name, args) {
    const keep = [];
    for (const a of args || []) { if (a === "hl" || keep.length >= 3) break; keep.push(a); }
    return "/latijn/app/" + [name].concat(keep).filter(Boolean).join("/");
  }
  function takeRef() {
    try {
      const r = sessionStorage.getItem("vl-ref");
      if (r === null) return null;
      sessionStorage.removeItem("vl-ref");
      return r;
    } catch (e) { return null; }
  }
  function send(p) {
    pending = null;
    const ref = takeRef();
    try {
      window.umami.track((props) => Object.assign({}, props, { url: p.url, title: p.title }, ref !== null ? { referrer: ref } : {}));
    } catch (e) { /* never break the app */ }
  }
  function page(name, args, title) {
    if (!live() || optedOut()) return;
    const p = { url: pathFor(name, args), title: "Latijn met Lupa · " + (title || name) };
    if (window.umami && typeof window.umami.track === "function") send(p);
    else { pending = p; load(); }
  }
  function setCounting(on) {
    try { if (on) localStorage.removeItem("umami.disabled"); else localStorage.setItem("umami.disabled", "1"); } catch (e) { /* private mode */ }
  }
  VL.analytics = { page, pathFor, setCounting, counting: () => !optedOut(), live };
})();
