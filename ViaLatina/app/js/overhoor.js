// Screen #/overhoor: flashcards with the memory of js/flash.js.
// Overview (deck, counts) -> session (front, turn over, ✗ Fout / ✓ Goed) -> summary.
(function () {
  "use strict";
  const VL = (window.VL = window.VL || {});
  const { el } = VL.u;
  const F = () => VL.flash;
  const H = () => VL.ex.helpers;
  const D = (mac) => VL.u.la(VL.morph.strip(mac), mac);

  const KINDS = [
    ["", "Alle woorden"], ["subst", "Substantieven"], ["adj", "Adjectieven"], ["ww", "Werkwoorden"],
    ["klein", "Kleine woorden (voorzetsels, voegwoorden …)"],
  ];
  const SMALL = ["voorz", "voegw", "bijw", "ontk", "vnw", "tussenw", "uitdr", "telw"];

  const S = () => VL.store.state;
  const today = () => VL.u.today();
  let stopKeys = null; // removes the session's key listener when the screen is left
  const deckOpts = () => Object.assign({ kind: "", cap: "" }, S().flashDeck || {});

  function deck(o) {
    return VL.lexicon.filter((e) => {
      if (!e.nl || e.pos === "naam") return false;
      if (!S().settings.caput3 && /^3\./.test(e.sec)) return false;
      if (o.cap && String(parseInt(e.sec, 10)) !== o.cap) return false;
      if (o.kind === "klein") return SMALL.includes(e.pos);
      return !o.kind || e.pos === o.kind;
    });
  }
  // New cards today: a daily budget, so a long list does not come back all at once.
  function newLeft() {
    const d = S().flashDay || {};
    return d.day === today() ? Math.max(0, F().NEW_PER_DAY + (d.extra || 0) - (d.new || 0)) : F().NEW_PER_DAY;
  }
  function counts(cards) {
    const st = S().flash, t = today();
    const due = cards.filter((e) => F().isDue(st[e.id], t));
    const fresh = cards.filter((e) => F().isNew(st[e.id]));
    const known = cards.filter((e) => st[e.id] && st[e.id].step >= 3); // 5 days or more
    return { due, fresh, known };
  }
  // Due cards first (the most overdue first), then new cards in word-list order (kern words first).
  function queue(cards) {
    const { due, fresh } = counts(cards);
    const st = S().flash;
    const d = due.slice().sort((a, b) => (st[a.id].due < st[b.id].due ? -1 : st[a.id].due > st[b.id].due ? 1 : VL.u.hash(today() + a.id) - VL.u.hash(today() + b.id)));
    const n = fresh.slice().sort((a, b) => (b.kern ? 1 : 0) - (a.kern ? 1 : 0) || (a.nr == null ? 999 : a.nr) - (b.nr == null ? 999 : b.nr)).slice(0, newLeft());
    return d.concat(n);
  }

  function overview(body) {
    if (stopKeys) stopKeys();
    body.innerHTML = "";
    const o = deckOpts();
    const kind = el("select", { "aria-label": "Soort woorden", id: "fc-kind" }, KINDS.map(([v, l]) => el("option", { value: v, selected: v === o.kind }, l)));
    const caps = [["", "Alle hoofdstukken"], ["1", "Caput 1"], ["2", "Caput 2"]].concat(S().settings.caput3 ? [["3", "Caput 3"]] : []);
    const cap = el("select", { "aria-label": "Hoofdstuk", id: "fc-cap" }, caps.map(([v, l]) => el("option", { value: v, selected: v === o.cap }, l)));
    const change = () => { S().flashDeck = { kind: kind.value, cap: cap.value }; VL.store.save(true); overview(body); };
    kind.addEventListener("change", change);
    cap.addEventListener("change", change);
    const cards = deck(o);
    const c = counts(cards);
    const q = queue(cards);
    const left = newLeft();
    const start = el("button", { class: "btn wide", type: "button", id: "fc-start", disabled: !q.length }, q.length ? `Start (${q.length} kaarten)` : "Alles gedaan voor vandaag");
    start.addEventListener("click", () => session(body, q));
    const more = !q.length && c.fresh.length
      ? el("button", { class: "btn ghost wide", type: "button", id: "fc-more", onclick: () => { const d = S().flashDay && S().flashDay.day === today() ? S().flashDay : { day: today(), new: 0, extra: 0 }; d.extra = (d.extra || 0) + 10; S().flashDay = d; VL.store.save(true); overview(body); } }, "Nog 10 nieuwe kaarten")
      : null;
    const next = Object.values(S().flash).filter((x) => x.due > today()).map((x) => x.due).sort()[0];
    body.append(
      el("div", { class: "card" },
        el("h2", null, "Overhoor jezelf"),
        el("p", { class: "small" }, "Draai de kaart om en zeg eerlijk of je het wist. Wat je fout had, komt snel terug; wat je goed had, steeds later: na 1 dag, 3 dagen, 5 dagen, 2 weken, 1 maand …"),
        el("div", { class: "row fc-deck" }, kind, cap),
        el("div", { class: "fc-counts" },
          el("div", null, el("b", { id: "fc-due" }, String(c.due.length)), el("span", null, "te herhalen")),
          el("div", null, el("b", { id: "fc-new" }, String(Math.min(left, c.fresh.length))), el("span", null, "nieuw vandaag")),
          el("div", null, el("b", null, `${c.known.length}/${cards.length}`), el("span", null, "goed gekend"))),
        start, more ? el("p") : null, more,
        !q.length && next ? el("p", { class: "small muted", style: "text-align:center" }, `Volgende herhaling: ${new Date(next + "T12:00:00").toLocaleDateString("nl-BE", { weekday: "long", day: "numeric", month: "long" })}.`) : null));
  }

  function back(e) {
    const ex = [];
    if (e.genus && e.pos === "subst") ex.push(el("span", { class: `gbadge g-${e.genus.replace("/", "")}` }, VL.morph.GENUS_LABEL[e.genus] || e.genus));
    return el("div", { class: "fc-back" },
      el("div", { class: "fc-head lat" }, D(e.head || e.mac)),
      el("div", { class: "fc-nl" }, H().nlStr(e)),
      ex.length ? el("div", null, ex) : null,
      e.note ? el("div", { class: "small muted" }, e.note) : null,
      e.afl ? el("div", { class: "small muted" }, "Afleiding: " + e.afl) : null);
  }

  function session(body, list) {
    const q = list.slice();
    let done = 0, right = 0, wrong = 0;
    const firstSeen = new Set();
    body.innerHTML = "";
    const bar = el("div", { class: "progress", role: "progressbar", "aria-valuemin": "0" }, el("i"));
    const info = el("p", { class: "small muted", style: "text-align:center", id: "fc-left" });
    const host = el("div");
    const quit = el("button", { class: "btn ghost small", type: "button", onclick: () => overview(body) }, "Stoppen");
    body.append(el("div", { class: "row", style: "justify-content:space-between;align-items:center" }, info, quit), bar, host);
    let keyHandler = null;
    stopKeys = () => { if (keyHandler) document.removeEventListener("keydown", keyHandler); keyHandler = null; };
    const total = () => done + q.length;
    const show = () => {
      if (keyHandler) document.removeEventListener("keydown", keyHandler);
      if (!q.length) return summary();
      bar.firstChild.style.width = Math.round((100 * done) / Math.max(1, total())) + "%";
      info.textContent = `Nog ${q.length} kaart${q.length === 1 ? "" : "en"}`;
      const e = q[0];
      const card = VL.store.state.flash[e.id];
      const fresh = F().isNew(card);
      host.innerHTML = "";
      const face = el("button", { class: "fcard", type: "button", id: "fc-card", "aria-label": "Draai de kaart om" },
        el("div", { class: "fc-tag small muted" }, `${e.nr != null ? "#" + e.nr : "kader"} · ${e.sec}${fresh ? " · nieuw" : ""}`),
        el("div", { class: "fc-front lat" }, D(e.mac)),
        el("div", { class: "fc-hint small muted" }, "Tik om om te draaien"));
      const btns = el("div", { class: "fc-grade hidden" });
      const ok = F().grade(card, true, today(), VL.u.addDays);
      const mk = (good) => el("button", { class: "btn " + (good ? "good" : "bad"), type: "button", id: good ? "fc-good" : "fc-bad", onclick: () => answer(good) },
        good ? "✓ Goed" : "✗ Fout", el("small", null, good ? F().whenLabel(F().intervalFor(ok.step)) : "straks opnieuw"));
      btns.append(mk(false), mk(true));
      const flip = () => {
        if (face.classList.contains("flipped")) return;
        face.classList.add("flipped");
        face.dataset.nosound = ""; // turned over: a second tap does nothing, so it makes no click
        face.querySelector(".fc-hint").remove();
        face.append(back(e));
        btns.classList.remove("hidden");
        btns.querySelector("#fc-good").focus({ preventScroll: true });
      };
      face.addEventListener("click", flip);
      host.append(face, btns);
      keyHandler = (ev) => {
        if (ev.target.closest && ev.target.closest("input,select,textarea")) return;
        // Keys sound like the taps they replace: the card click, then the button click.
        const click = (role) => { if (VL.sound && VL.sound.event) VL.sound.event(role); };
        if (!face.classList.contains("flipped") && (ev.key === " " || ev.key === "Enter")) { ev.preventDefault(); click("tile"); flip(); }
        else if (face.classList.contains("flipped") && (ev.key === "1" || ev.key === "ArrowLeft")) { click("primary"); answer(false); }
        else if (face.classList.contains("flipped") && (ev.key === "2" || ev.key === "ArrowRight")) { click("primary"); answer(true); }
      };
      document.addEventListener("keydown", keyHandler);
      function answer(good) {
        const st = VL.store.state;
        if (F().isNew(st.flash[e.id]) && !firstSeen.has(e.id)) {
          const d = st.flashDay && st.flashDay.day === today() ? st.flashDay : { day: today(), new: 0, extra: 0 };
          d.new++;
          st.flashDay = d;
        }
        firstSeen.add(e.id);
        st.flash[e.id] = F().grade(st.flash[e.id], good, today(), VL.u.addDays);
        st.stats.flashReviews = (st.stats.flashReviews || 0) + 1;
        VL.store.save(true);
        q.shift();
        if (good) { right++; done++; }
        else { wrong++; q.splice(Math.min(F().AGAIN_AFTER, q.length), 0, e); }
        if (VL.sound && VL.sound.play) VL.sound.play(good ? "good" : "bad");
        show();
      }
    };
    function summary() {
      if (keyHandler) document.removeEventListener("keydown", keyHandler);
      bar.firstChild.style.width = "100%";
      info.textContent = "Klaar!";
      if (VL.sound && VL.sound.play) VL.sound.play("win");
      const tomorrow = Object.values(VL.store.state.flash).filter((x) => x.due === VL.u.addDays(today(), 1)).length;
      host.innerHTML = "";
      host.append(VL.ui.feedback("good", { title: `Klaar! ${right} keer goed, ${wrong} keer fout.`, line: tomorrow ? `Morgen komen ${tomorrow} kaarten terug.` : "Kom morgen terug voor de volgende herhaling." }),
        el("button", { class: "btn wide", type: "button", id: "fc-back", onclick: () => overview(body) }, "Terug naar het overzicht"));
    }
    show();
  }

  VL.screens = VL.screens || {};
  VL.screens.overhoor = {
    chrome: () => ({ title: "Overhoor jezelf" }),
    render(body) { overview(body); return { leave() { if (stopKeys) stopKeys(); } }; },
  };
  VL.overhoor = { deck, queue, counts };
})();
