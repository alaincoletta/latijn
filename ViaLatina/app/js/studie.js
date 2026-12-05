// Studeren: the list of study sections, the marks on them (✓ ik ken dit · ? vraag het de
// leerkracht), the overview (#/studeren) and "Mijn vragen" (#/vragen).
// state.marks[key] = { m: "ok" | "q", at: "YYYY-MM-DD", note?: string }
(function () {
  "use strict";
  const VL = (window.VL = window.VL || {});
  const { el } = VL.u;
  const S = () => VL.store.state;

  const CULT_TOPICS = [["voorspellen", "Voorspellen in de oudheid"], ["paris", "Paris en Troje"], ["troje", "Het paard van Troje"], ["odysseus", "Odysseus (Ulixes)"], ["grammatica", "Grammatica (samenvatting)"]];
  const GROUPS = [["woorden", "📖 Woorden"], ["grammatica", "🧭 Grammatica"], ["teksten", "📜 Teksten"], ["cultuur", "🏺 Cultuur"]];

  // Word-list sections in book order (1.0, 1.2 ... 2.10, 3.2, 3.3).
  function wordSecs() {
    const secs = VL.u.uniq(VL.lexicon.filter((e) => e.nl && e.pos !== "naam").map((e) => e.sec));
    return secs.filter((s) => S().settings.caput3 || !/^3\./.test(s)).sort((a, b) => a.localeCompare(b, "nl", { numeric: true }));
  }
  function sections() {
    const out = [];
    wordSecs().forEach((s) => out.push({ key: "w:" + s, group: "woorden", label: "Woorden " + s, href: "#/kaarten/woorden/s/" + s }));
    out.push({ key: "w:genus", group: "woorden", label: "Woordenschat per genus en woordsoort", href: "#/kaarten/woorden/v/genus" });
    (VL.samenvatting || []).filter((c) => c.n <= 8).forEach((c) => out.push({ key: "g:" + c.id, group: "grammatica", label: `${c.n}. ${c.title}`, href: "#/kaarten/sv/" + c.n }));
    (VL.seeds && VL.seeds.cards || []).forEach((c, i) => out.push({ key: "g:k" + (i + 1), group: "grammatica", label: c.title, href: "#/kaarten/k" + (i + 1) }));
    out.push({ key: "g:regels", group: "grammatica", label: "Jouw 12 klassieke fouten", href: "#/kaarten/regels" });
    out.push({ key: "g:paren", group: "grammatica", label: "Verwarringsparen", href: "#/kaarten/paren" });
    (VL.texts || []).forEach((t) => out.push({ key: "t:" + t.id, group: "teksten", label: t.title, href: "#/kaarten/teksten/" + t.id }));
    out.push({ key: "g:theorie", group: "grammatica", label: "Theorievragen: test jezelf", href: "#/kaarten/theorie" });
    storiesInScope().forEach((st) => out.push({ key: "c:" + st.id, group: "cultuur", label: st.title, href: "#/kaarten/cultuur/" + st.id }));
    return out;
  }
  // Stories of Caput 3 (Reizen in de oudheid) only when Caput 3 is part of the exam.
  const storiesInScope = () => (VL.stories || []).filter((st) => st.cap !== 3 || S().settings.caput3);
  const byKey = (k) => sections().find((s) => s.key === k) || null;
  const markOf = (k) => (S().marks || {})[k] || null;
  function setMark(k, m, note) {
    const st = S();
    st.marks = st.marks || {};
    const old = st.marks[k];
    if (!m) delete st.marks[k];
    else st.marks[k] = { m, at: VL.u.today(), note: note != null ? note : old && old.m === m ? old.note : undefined };
    st.stats.marks = (st.stats.marks || 0) + 1; // counts as progress for the 💾 dot
    VL.store.save(true);
  }
  const questions = () => sections().filter((s) => (markOf(s.key) || {}).m === "q");
  const icon = (k) => { const m = markOf(k); return m ? (m.m === "ok" ? "✓" : "?") : ""; };
  function badge(k) {
    const m = markOf(k);
    return m ? el("span", { class: "mk mk-" + m.m, title: m.m === "ok" ? "ik ken dit" : "vraag voor de leerkracht" }, m.m === "ok" ? "✓" : "?") : null;
  }

  // The two buttons on top of a study section. "?" opens a field for the question (optional).
  // opts.noteInto: put that field in another element (the sticky bar of a word section stays small).
  function markbar(key, opts) {
    opts = opts || {};
    const box = el("div", { class: "markbar", "data-key": key });
    const noteHost = opts.noteInto || box;
    const draw = () => {
      box.innerHTML = "";
      if (opts.noteInto) opts.noteInto.innerHTML = "";
      const m = markOf(key);
      const ok = el("button", { class: "btn small mkbtn ok" + (m && m.m === "ok" ? " on" : " ghost"), type: "button", "aria-pressed": String(!!(m && m.m === "ok")) }, "✓ Ik ken dit");
      const q = el("button", { class: "btn small mkbtn q" + (m && m.m === "q" ? " on" : " ghost"), type: "button", "aria-pressed": String(!!(m && m.m === "q")) }, "? Ik heb een vraag");
      ok.addEventListener("click", () => { setMark(key, m && m.m === "ok" ? null : "ok"); draw(); });
      q.addEventListener("click", () => { setMark(key, m && m.m === "q" ? null : "q"); draw(); if (!(m && m.m === "q")) { const t = noteHost.querySelector("textarea"); if (t) t.focus({ preventScroll: true }); } });
      box.append(el("div", { class: "row" }, ok, q));
      if (m && m.m === "q") {
        const ta = el("textarea", { class: "mknote", rows: "2", placeholder: "Wat wil je vragen? (mag leeg blijven)", "aria-label": "Je vraag" });
        ta.value = m.note || "";
        ta.addEventListener("change", () => setMark(key, "q", ta.value.trim() || undefined));
        noteHost.append(ta, el("p", { class: "small muted" }, "Staat in ", el("a", { href: "#/vragen" }, "Mijn vragen"), "."));
      }
    };
    draw();
    return box;
  }

  // #/studeren: everything to study, with the marks.
  VL.screens = VL.screens || {};
  VL.screens.studeren = {
    chrome: () => ({ title: "Studeren" }),
    render(body) {
      const all = sections();
      const nq = questions().length;
      body.append(el("div", { class: "card" },
        el("p", null, "Kies wat je wilt studeren. Duid bij elk stuk aan: ", el("b", null, "✓ ik ken dit"), " of ", el("b", null, "? ik heb een vraag"), " (voor je leerkracht)."),
        el("a", { class: "btn ghost wide", href: "#/vragen", id: "go-vragen" }, `❓ Mijn vragen (${nq})`)));
      GROUPS.forEach(([g, title]) => {
        const items = all.filter((s) => s.group === g);
        const ok = items.filter((s) => (markOf(s.key) || {}).m === "ok").length;
        body.append(el("div", { class: "card" },
          el("h2", null, title, el("span", { class: "small muted" }, ` · ${ok}/${items.length} ✓`)),
          el("div", { class: "seclist" }, items.map((s) => el("a", { class: "secitem", href: s.href }, badge(s.key) || el("span", { class: "mk mk-none" }, "·"), el("span", null, s.label))))));
      });
    },
  };

  // #/vragen: all "?" marks together, as links, with the question; copy as text for the teacher.
  VL.screens.vragen = {
    chrome: () => ({ title: "Mijn vragen", back: "#/studeren" }),
    render(body) {
      const qs = questions();
      if (!qs.length) {
        body.append(el("div", { class: "card" }, el("p", null, "Je hebt nog geen vragen. Tik in een stuk van Studeren op ", el("b", null, "? Ik heb een vraag"), " als je iets niet goed begrijpt."), el("a", { class: "btn", href: "#/studeren" }, "Naar Studeren")));
        return;
      }
      const list = el("div", { class: "card" }, el("p", { class: "small" }, "Bespreek deze stukken met je leerkracht. Tik op een titel om het stuk te openen."));
      qs.forEach((s) => {
        const m = markOf(s.key);
        list.append(el("div", { class: "vraag" },
          el("a", { class: "vraag-t", href: s.href }, el("span", { class: "mk mk-q" }, "?"), " ", s.label),
          m.note ? el("p", { class: "small" }, "“" + m.note + "”") : null,
          el("p", { class: "small muted" }, `Gevraagd op ${new Date(m.at + "T12:00:00").toLocaleDateString("nl-BE", { day: "numeric", month: "long" })}`),
          el("div", { class: "row" },
            el("button", { class: "btn small ghost", type: "button", onclick: () => { setMark(s.key, "ok"); VL.screens.vragen.render(clear(body)); } }, "✓ Begrepen"),
            el("button", { class: "btn small ghost", type: "button", onclick: () => { setMark(s.key, null); VL.screens.vragen.render(clear(body)); } }, "Weghalen"))));
      });
      const text = () => "Mijn vragen Latijn:\n" + qs.map((s) => { const m = markOf(s.key); return `- ${s.label}${m && m.note ? ": " + m.note : ""}`; }).join("\n");
      const copy = el("button", { class: "btn ghost", type: "button", id: "copy-vragen" }, "📋 Kopieer de lijst");
      copy.addEventListener("click", () => {
        const t = text();
        const done = () => VL.ui.toast("Gekopieerd. Plak het in een bericht aan je leerkracht.");
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(done, () => fallback(t));
        else fallback(t);
        function fallback(x) { const ta = el("textarea"); ta.value = x; document.body.append(ta); ta.select(); try { document.execCommand("copy"); done(); } catch (e) { VL.ui.toast("Kopiëren lukt niet op dit toestel."); } ta.remove(); }
      });
      body.append(list, copy);
    },
  };
  function clear(body) { body.innerHTML = ""; return body; }

  VL.studie = { CULT_TOPICS, storiesInScope, sections, byKey, markOf, setMark, questions, icon, badge, markbar, wordSecs };
})();
