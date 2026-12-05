// Interactive references in hints. A hint line keeps its wording ("Kaart 1: …", "Woordenlijst #49",
// "Tekst '…', r. 5", "Cultuur (…)", "Onthoud"); each reference becomes a button that opens a panel
// under the hint with the passage it points to, the relevant part highlighted. The target is derived
// from the words of the hint itself, so the helpers that build the lines stay plain strings.
(function () {
  "use strict";
  const VL = (window.VL = window.VL || {});
  const { el } = VL.u;
  const M = VL.morph;
  const D = (mac) => VL.u.la(M.strip(mac), mac);
  const plain = (s) => M.plain(String(s || ""));

  const CASES = { nominatief: "nom", genitief: "gen", datief: "dat", accusatief: "acc", ablatief: "abl", vocatief: "voc" };
  const CASE_NAME = Object.fromEntries(Object.entries(CASES).map(([k, v]) => [v, k]));
  const TENSES = [["praesens", "praes"], ["imperfectum", "imperf"], ["futurum", "fs"], ["f.s.", "fs"], ["perfectum", "perf"], ["praes.", "praes"], ["imperf.", "imperf"], ["perf.", "perf"]];
  const TENSE_NAME = { praes: "praesens", imperf: "imperfectum", fs: "futurum simplex", perf: "perfectum" };
  const CULT_TOPIC = { "voorspellen in de oudheid": "voorspellen", "paris en troje": "paris", "de trojaanse oorlog": "troje", "het paard van troje": "troje", "het echte troje": "echt-troje", "reizen in de oudheid": "reizen", odysseus: "odysseus", "samenvatting grammatica": "grammatica" };
  const CULT_TITLE = { voorspellen: "Voorspellen in de oudheid", paris: "Paris en Troje", troje: "De Trojaanse oorlog", "echt-troje": "Het echte Troje", reizen: "Reizen in de oudheid", odysseus: "Odysseus (Ulixes)", grammatica: "Grammatica (samenvatting)" };
  const ESSE_LIKE = { esse: "esse", posse: "posse", prodesse: "esse", ire: "ire", redire: "ire" };

  // ---------------------------------------------------------------------------
  // One table of patterns. The match is the visible label of the button; the target is resolved
  // from the label, the text after it (up to the next reference) and the whole hint.
  // ---------------------------------------------------------------------------
  const PATTERNS = [
    { kind: "card", re: /Kaart ([123])(?:, (?:stappenplan )?stap (\d))?(?: \(is, ea, id\))?/g },
    { kind: "word", re: /Woordenlijst (?:#(\d+)|kader (\d\.\d+))/g },
    { kind: "text", re: /Tekst '([^']+)'(?:, r\. (\d+(?:[-–]\d+)?(?:, \d+(?:[-–]\d+)?)*))?/g },
    { kind: "cult", re: /Cultuur \(([^)]+)\)/g },
    { kind: "onthoud", re: /Onthoud(?: \(([^)]+)\))?/g },
  ];

  function parse(text, near) {
    text = String(text || "");
    const hits = [];
    PATTERNS.forEach((p) => {
      p.re.lastIndex = 0;
      let m;
      while ((m = p.re.exec(text))) hits.push({ p, m, start: m.index, end: m.index + m[0].length });
    });
    hits.sort((a, b) => a.start - b.start || b.end - a.end);
    const kept = [];
    hits.forEach((h) => { if (!kept.length || h.start >= kept[kept.length - 1].end) kept.push(h); });
    const segs = [];
    let pos = 0;
    kept.forEach((h, i) => {
      if (h.start > pos) segs.push({ text: text.slice(pos, h.start) });
      const ctx = text.slice(h.end, i + 1 < kept.length ? kept[i + 1].start : text.length);
      let ref = null;
      try { ref = resolve(h.p.kind, h.m, ctx, text, near); } catch (e) { ref = null; }
      segs.push(ref ? { text: h.m[0], ref: Object.assign(ref, { label: h.m[0] }) } : { text: h.m[0] });
      pos = h.end;
    });
    if (pos < text.length) segs.push({ text: text.slice(pos) });
    return segs;
  }

  // ---------------------------------------------------------------------------
  // Targets
  // ---------------------------------------------------------------------------
  const CARD1_ROWS = ["a", "ae", "am", "as", "us", "um", "i", "o", "os", "orum", "arum", "is", "e", "em", "es", "ibus", "u"];
  const END_ALIAS = { rum: "orum", bus: "ibus", ui: "i", ei: "i", ium: "um", ia: "a" };
  const lexByText = (s) => {
    const m = s.match(/Woordenlijst (?:#(\d+)|kader (\d\.\d+):\s*([^\s,]+))/);
    if (!m) return null;
    if (m[1]) return M.byNr(+m[1]);
    return VL.lexicon.find((e) => e.kader && e.sec === m[2] && plain(e.mac) === plain(m[3])) || null;
  };
  function cardEnding(word) {
    const w = plain(word);
    const k = CARD1_ROWS.slice().sort((a, b) => b.length - a.length).find((x) => w.endsWith(x));
    return k || null;
  }

  function resolve(kind, m, ctx, all, near) {
    if (kind === "card") return resolveCard(+m[1], m[2] ? +m[2] : null, m[0], ctx, all);
    if (kind === "word") {
      const e = m[1] ? M.byNr(+m[1]) : lexByText(m[0] + ctx);
      if (!e) return null;
      return Object.assign({ kind: "word", id: e.id, spec: 6 }, formIn(e, all, near));
    }
    if (kind === "text") {
      const tx = (VL.texts || []).find((t) => t.title === m[1]);
      if (!tx) return null;
      const lines = [];
      (m[2] || "").split(/,\s*/).filter(Boolean).forEach((r) => {
        const [a, b] = r.split(/[-–]/).map(Number);
        for (let i = a; i <= (b || a); i++) lines.push(i);
      });
      return { kind: "text", tid: tx.id, lines, spec: lines.length ? 5 : 3 };
    }
    if (kind === "cult" || kind === "onthoud") {
      const answer = ctx.replace(/^\s*:\s*/, "").replace(/\.\s*$/, "").trim();
      if (kind === "onthoud" && !m[1]) {
        const g = (VL.ex.helpers.confusables ? groupsAll() : []).findIndex((x) => plain(answer).startsWith(plain(x.line).slice(0, 25)));
        return { kind: "pair", group: g < 0 ? 0 : g, spec: 3 };
      }
      const topic = CULT_TOPIC[String(m[1] || "").toLowerCase()];
      if (!topic) return null;
      const idx = VL.culture.findIndex((c) => c.topic === topic && plain(answer).includes(plain(c.a)));
      return { kind: "cult", topic, idx, spec: 3 };
    }
    return null;
  }

  function resolveCard(n, step, label, ctx, all) {
    const after = ctx.replace(/^\s*:\s*/, "");
    if (n === 1 && step === 1) {
      const e = lexByText(all);
      const km = all.match(/(\d)e klasse/);
      return { kind: "c1step1", klasse: e && e.klasse ? e.klasse : km ? +km[1] : null, spec: 2 };
    }
    if (n === 1 && step === 2) {
      const w = (after.match(/^(\w+)/) || [])[1];
      const cas = CASES[(w || "").toLowerCase()] || Object.values(CASES).find((c) => all.toLowerCase().includes(CASE_NAME[c]));
      return cas ? { kind: "c1fn", cas, spec: 4 } : null;
    }
    if (n === 1) {
      const km = after.match(/(\d)e klasse/);
      let klasse = km ? +km[1] : null;
      const tail = after.includes("→") ? after.slice(after.indexOf("→")) : after;
      const em = plain(tail).match(/-([a-z]+)\b/);
      let end = em ? em[1] : null;
      if (!end) { const w = (after.match(/^([^\s=,.;:]+)\s*=/) || [])[1]; if (w) end = cardEnding(w); }
      if (end) end = END_ALIAS[end] || end;
      if (end && !klasse) {
        // "-es = nom. mv. · acc. mv. m./v.": the meaning tells the klasse.
        const k = [1, 2, 3].find((kk) => { const mm = VL.teach.ENDINGS[kk][end]; return mm && plain(after).includes(plain(mm).slice(0, 12)); });
        if (k) klasse = k;
      }
      if (!end && !klasse) return { kind: "c1end", end: null, klasse: null, spec: 1 };
      return { kind: "c1end", end, klasse, spec: end && klasse ? 5 : 3 };
    }
    if (n === 2) {
      const low = after.toLowerCase();
      let best = null;
      TENSES.forEach(([w, t]) => { const i = low.indexOf(w); if (i >= 0 && (!best || i < best.i)) best = { i, t }; });
      if (!best) { const lowAll = all.toLowerCase(); TENSES.forEach(([w, t]) => { const i = lowAll.indexOf(w); if (i >= 0 && (!best || i < best.i)) best = { i, t }; }); }
      const lem = (all.match(/\((esse|posse|prodesse|ire|redire)\)/) || [])[1] || null;
      const lastParen = [...all.matchAll(/\(([a-z]+)\)/g)].map((x) => x[1]).pop();
      const ve = lastParen && M.candidates(lastParen).find((e) => e.pos === "ww");
      return { kind: "c2", tijd: best ? best.t : "praes", pass: /passief/i.test(after), lemma: lem, model: ve ? ve.model : null, spec: 4 };
    }
    // Kaart 3
    if (step) return { kind: "c3step", step, spec: 5 };
    // "eos = acc. mv. m.", "eis = dat. of abl. mv.", "Haec is een vorm van hic = nom. enk."
    const fm = after.match(/^([^\s=]+) (?:is een vorm van ([^\s=]+) )?=\s*(nom|gen|dat|acc|abl)\.(?:\s*(?:of|\/)\s*(?:nom|gen|dat|acc|abl)\.)?\s*(enk|mv)\./);
    const fw = (after.match(/^([^\s=]+)\s*=/) || [])[1];
    if (/\(is, ea, id\)/.test(label) || fm) {
      if (!fm && !fw) return null;
      return fm ? { kind: "c3pron", form: plain(fm[1]), lemma: fm[2] ? plain(fm[2]) : "is", cas: fm[3], num: fm[4], spec: 5 }
        : { kind: "c3pron", form: plain(fw), lemma: "is", cas: null, num: null, spec: 5 };
    }
    const rows = [];
    if (/\bipse\b/.test(all)) rows.push("ipse");
    else {
      if (/\b(se|sui|sibi)\b|\bis reflexief/.test(all)) rows.push("se");
      if (/\bsuus\b|\bis reflexief/.test(all)) rows.push("suus");
      if (/\beius\b|\beum\b|\beos\b|\bearum\b|niet-reflexief/.test(all)) rows.push("eius");
    }
    return { kind: "c3refl", rows: rows.length ? rows : ["se", "suus", "eius"], spec: 3 };
  }

  // The form of entry e that the hint (or the question on screen) is about, and its tense.
  function formIn(e, all, near) {
    let text = String(all || "") + " " + String(near || "");
    [e.head, e.mac].filter(Boolean).forEach((h) => { text = text.split(D(h)).join(" ").split(M.strip(h)).join(" "); });
    const words = (text.match(/[A-Za-zÀ-ɏ]+/g) || []).filter((w) => w.length > 1);
    let hit = null;
    for (const w of words) {
      const rs = M.analyse(w).filter((r) => r.id === e.id);
      if (rs.length) { hit = { form: plain(w), r: rs[0] }; break; }
    }
    if (!hit) return {};
    return { form: hit.form, tijd: hit.r.tijd || null, vox: hit.r.vox || null };
  }

  let groupsCache = null;
  function groupsAll() {
    if (!groupsCache) groupsCache = (VL.seeds.Cstudy || []).map((row) => ({ line: row[0].replace(/<[^>]+>/g, ""), html: row[0], note: row[1] }));
    return groupsCache;
  }

  // ---------------------------------------------------------------------------
  // Tokens for the Kaarten route (#/kaarten/k1/hl/<token>, #/kaarten/woorden/49, …)
  // ---------------------------------------------------------------------------
  function cardOf(ref) { return { c1step1: 1, c1end: 1, c1fn: 1, c2: 2, c3pron: 3, c3refl: 3, c3step: 3 }[ref.kind] || null; }
  function encode(ref) {
    switch (ref.kind) {
      case "c1step1": return `s1~${ref.klasse || 0}`;
      case "c1end": return `end~${ref.klasse || 0}~${ref.end || ""}`;
      case "c1fn": return `fn~${ref.cas}`;
      case "c2": return `t~${ref.tijd}~${ref.pass ? 1 : 0}~${ref.lemma || ""}~${ref.model || ""}`;
      case "c3pron": return `pron~${ref.form}~${ref.lemma}~${ref.cas || ""}~${ref.num || ""}`;
      case "c3refl": return `refl~${ref.rows.join(".")}`;
      case "c3step": return `step~${ref.step}`;
      default: return "";
    }
  }
  function decode(tok) {
    const p = String(tok || "").split("~");
    switch (p[0]) {
      case "s1": return { kind: "c1step1", klasse: +p[1] || null };
      case "end": return { kind: "c1end", klasse: +p[1] || null, end: p[2] || null };
      case "fn": return { kind: "c1fn", cas: p[1] };
      case "t": return { kind: "c2", tijd: p[1], pass: p[2] === "1", lemma: p[3] || null, model: p[4] || null };
      case "pron": return { kind: "c3pron", form: p[1], lemma: p[2], cas: p[3] || null, num: p[4] || null };
      case "refl": return { kind: "c3refl", rows: (p[1] || "").split(".").filter(Boolean) };
      case "step": return { kind: "c3step", step: +p[1] };
      default: return null;
    }
  }
  function route(ref) {
    const c = cardOf(ref);
    if (c) return `#/kaarten/k${c}/hl/${encode(ref)}`;
    if (ref.kind === "word") { const e = M.byId(ref.id); return `#/kaarten/woorden/${e && e.nr != null ? e.nr : encodeURIComponent(ref.id)}`; }
    if (ref.kind === "rule") return `#/kaarten/regels/${ref.id}`;
    if (ref.kind === "text") return `#/kaarten/teksten/${ref.tid}${ref.lines.length ? "/hl/" + ref.lines.join(".") : ""}`;
    if (ref.kind === "cult") return `#/kaarten/cultuur/hl/${ref.topic}~${ref.idx}`;
    if (ref.kind === "pair") return `#/kaarten/paren/hl/${ref.group}`;
    return "#/kaarten";
  }

  // ---------------------------------------------------------------------------
  // The three cards as DOM, with their parts marked (data-part) so excerpts and highlights
  // find the same tables in the panel and on the Kaarten screen.
  // ---------------------------------------------------------------------------
  function cardDom(n) {
    const c = VL.seeds.cards[n - 1];
    const box = document.createElement("div");
    box.innerHTML = c.html;
    const tables = [...box.querySelectorAll("table")];
    const afterH3 = (re) => { const h = [...box.querySelectorAll("h3")].find((x) => re.test(x.textContent)); let s = h && h.nextElementSibling; while (s && s.tagName !== "TABLE" && s.tagName !== "OL") s = s.nextElementSibling; return s; };
    if (n === 1) {
      if (tables[0]) tables[0].dataset.part = "end";
      const fn = afterH3(/Stap 2/); if (fn) fn.dataset.part = "fn";
      const tip = box.querySelector(".tip"); if (tip) tip.dataset.part = "tip";
    } else if (n === 2) {
      if (tables[0]) tables[0].dataset.part = "tense";
      const es = afterH3(/esse, posse/); if (es) es.dataset.part = "esse";
    } else {
      if (tables[0]) tables[0].dataset.part = "pron";
      if (tables[1]) tables[1].dataset.part = "refl";
      const ol = afterH3(/Stappenplan/); if (ol) ol.dataset.part = "steps";
    }
    return box;
  }
  const cellText = (c) => plain(c.textContent).replace(/\s+/g, " ").trim();
  const firstCell = (tr) => tr.cells[0] ? cellText(tr.cells[0]) : "";
  const mark = (node, strong) => { if (node) node.classList.add(strong ? "hl-strong" : "hl"); };

  function rowEndings(tr) { return firstCell(tr).split("/").map((x) => x.trim().replace(/^-/, "")); }
  // Highlight the target of a card reference inside a container (excerpt or whole card).
  function highlight(box, ref) {
    const part = (p) => box.querySelector(`[data-part="${p}"]`);
    if (ref.kind === "c1end" || ref.kind === "c1step1") {
      if (ref.kind === "c1step1") mark(part("tip"));
      const t = part("end");
      if (!t) return;
      const rows = [...t.rows];
      const col = ref.klasse;
      const row = ref.end ? rows.slice(1).find((tr) => rowEndings(tr).includes(ref.end)) : null;
      if (row) [...row.cells].forEach((c) => mark(c));
      if (col) rows.forEach((tr) => mark(tr.cells[col]));
      if (row && col) { row.cells[col].classList.remove("hl"); mark(row.cells[col], true); }
      else if (row) mark(row.cells[0], true);
    } else if (ref.kind === "c1fn") {
      const t = part("fn");
      const row = t && [...t.rows].find((tr) => firstCell(tr).startsWith(CASE_NAME[ref.cas]));
      if (row) { [...row.cells].forEach((c) => mark(c)); mark(row.cells[0], true); }
    } else if (ref.kind === "c2") {
      const t = part("tense");
      if (t) {
        const name = TENSE_NAME[ref.tijd];
        let rows = [...t.rows].slice(1).filter((tr) => firstCell(tr).startsWith(name));
        if (rows.length > 1 && ref.model) {
          const one = rows.find((tr) => firstCell(tr).includes(ref.model) || (["amare", "monere"].includes(ref.model) ? /amare/.test(firstCell(tr)) : /tegere/.test(firstCell(tr))));
          if (one) rows = [one];
        }
        rows.forEach((tr) => { [...tr.cells].forEach((c) => mark(c)); mark(tr.cells[0], true); });
        if (ref.pass) { const p = [...t.rows].find((tr) => firstCell(tr).startsWith("passief")); if (p) [...p.cells].forEach((c) => mark(c)); }
      }
      const es = part("esse");
      const lem = ESSE_LIKE[ref.lemma];
      if (es && lem) {
        const row = [...es.rows].find((tr) => firstCell(tr).startsWith(lem));
        const head = [...es.rows[0].cells];
        const ci = head.findIndex((c) => cellText(c).startsWith(TENSE_NAME[ref.tijd].split(" ")[0]));
        if (row) [...row.cells].forEach((c) => mark(c));
        if (ci > 0) [...es.rows].forEach((tr) => mark(tr.cells[ci]));
        if (row && ci > 0) { row.cells[ci].classList.remove("hl"); mark(row.cells[ci], true); }
      }
    } else if (ref.kind === "c3pron") {
      const t = part("pron");
      if (t && ref.lemma === "is") {
        [...t.rows].slice(2).forEach((tr) => {
          const rowCase = firstCell(tr).replace(".", "");
          [...tr.cells].slice(1).forEach((c) => {
            const forms = cellText(c).replace(/[()]/g, " ").split(/\s+/);
            if (forms.includes(ref.form)) mark(c, !ref.cas || rowCase === ref.cas);
          });
        });
      }
    } else if (ref.kind === "c3refl") {
      const t = part("refl");
      if (t) [...t.rows].slice(1).forEach((tr) => { if (ref.rows.some((r) => firstCell(tr).split(/[\s,(]+/).includes(r))) { [...tr.cells].forEach((c) => mark(c)); mark(tr.cells[0], true); } });
    } else if (ref.kind === "c3step") {
      const ol = part("steps");
      if (ol && ol.children[ref.step - 1]) mark(ol.children[ref.step - 1], true);
    }
  }

  // ---------------------------------------------------------------------------
  // Panel content
  // ---------------------------------------------------------------------------
  function excerpt(ref) {
    const n = cardOf(ref);
    const full = cardDom(n);
    const keep = { c1step1: ["tip", "end"], c1end: ["end"], c1fn: ["fn"], c2: ["tense"].concat(ESSE_LIKE[ref.lemma] ? ["esse"] : []), c3pron: ["pron"], c3refl: ["refl"], c3step: ["steps"] }[ref.kind];
    const box = el("div", { class: "tablewrap" });
    keep.forEach((p) => { const node = full.querySelector(`[data-part="${p}"]`); if (node) box.append(node); });
    if (ref.kind === "c3pron" && ref.lemma !== "is") {
      box.innerHTML = "";
      const e = M.candidates(ref.lemma).find((x) => x.pos === "vnw");
      if (e) box.append(formsTable(e, ref.form));
    }
    highlight(box, ref);
    return box;
  }
  const TITLES = {
    c1step1: () => "Kaart 1, stap 1: zoek de genitief", c1fn: (r) => `Kaart 1, stap 2: de ${CASE_NAME[r.cas]}`,
    c1end: (r) => `Kaart 1: ${r.end ? "uitgang -" + r.end : "uitgangen"}${r.klasse ? ", " + r.klasse + "e klasse" : ""}`,
    c2: (r) => `Kaart 2: ${TENSE_NAME[r.tijd]}${ESSE_LIKE[r.lemma] ? " en " + r.lemma : ""}`,
    c3pron: (r) => `Kaart 3: ${r.form}`, c3refl: () => "Kaart 3: reflexief of niet", c3step: (r) => `Kaart 3: stappenplan, stap ${r.step}`,
  };

  // Declension or conjugation table of an entry, with the form highlighted.
  function formsTable(e, form, tijd, vox) {
    const f = plain(form || "");
    const cell = (forms) => {
      const td = el("td", { class: "lat" }, forms && forms.length ? forms.map(D).join(" / ") : "—");
      if (f && forms && forms.some((x) => plain(x) === f)) td.classList.add("hl-strong");
      return td;
    };
    const CAS = ["nom", "acc", "gen", "dat", "abl"]; // school order
    if (e.pos === "ww") {
      let t = tijd || "praes", v = vox || "actief";
      let rows = M.conjugate(e, t, v);
      if (!rows || !rows.some(Boolean)) { t = "praes"; v = "actief"; rows = M.conjugate(e, t, v); }
      if (!rows) return el("p", { class: "small muted" }, "Geen vormen.");
      const tbl = el("table", { class: "t" }, el("tr", null, el("th", null, ""), el("th", null, `${v} ${M.TIJD_LABEL[t]}`)));
      M.PERSONS.forEach(([p, n], i) => tbl.append(el("tr", null, el("th", null, `${M.PERS_LABEL[p]} p. ${n}.`), cell(rows[i] ? [rows[i].mac] : null))));
      return tbl;
    }
    const tab = M.decline(e);
    if (!tab) return el("span");
    if (M.isGendered(tab)) {
      const wrap = el("div");
      [["enk", "enkelvoud"], ["mv", "meervoud"]].forEach(([num, lab]) => {
        if (!M.GENERA.some((g) => CAS.some((c) => (tab[g][num][c] || []).length))) return;
        const tbl = el("table", { class: "t" }, el("tr", null, el("th", null, lab), el("th", null, "m."), el("th", null, "v."), el("th", null, "o.")));
        CAS.forEach((c) => tbl.append(el("tr", null, el("th", null, M.CASE_LABEL[c]), M.GENERA.map((g) => cell(tab[g][num][c])))));
        wrap.append(tbl);
      });
      return wrap;
    }
    const tbl = el("table", { class: "t" }, el("tr", null, el("th", null, ""), el("th", null, "enkelvoud"), el("th", null, "meervoud")));
    CAS.forEach((c) => tbl.append(el("tr", null, el("th", null, M.CASE_LABEL[c]), cell(tab.enk[c]), cell(tab.mv[c]))));
    return tbl;
  }

  function lookalikes(e) {
    const H = VL.ex.helpers;
    const out = [];
    const add = (x) => { if (x && x.id !== e.id && x.nl && !out.some((y) => y.id === x.id)) out.push(x); };
    H.confusables(e.la).forEach((g) => g.words.forEach((w) => M.candidates(w).forEach(add)));
    [...String(e.note || "").matchAll(/#(\d+)/g)].forEach((m) => add(M.byNr(+m[1])));
    return out.slice(0, 8);
  }
  function wordBody(panel, e, form, tijd, vox) {
    const H = VL.ex.helpers;
    const body = el("div");
    body.append(el("p", null, el("span", { class: "muted small" }, e.nr != null ? `#${e.nr} · ${e.sec} · ` : `kader ${e.sec} · `), el("b", { class: "lat" }, D(e.head || e.mac)), " – ", H.nlStr(e),
      e.pos === "subst" && e.genus ? el("span", { class: "gbadge g-" + String(e.genus).replace("/", "") }, " " + M.GENUS_LABEL[e.genus]) : null));
    if (e.note) body.append(el("p", { class: "small" }, e.note));
    if (e.afl) body.append(el("p", { class: "small muted" }, e.afl));
    if (["subst", "adj", "vnw", "ww", "naam"].includes(e.pos) && !e.defect) body.append(el("div", { class: "tablewrap" }, formsTable(e, form, tijd, vox)));
    const sims = lookalikes(e);
    if (sims.length) {
      body.append(el("p", { class: "small", style: "margin-top:8px" }, el("b", null, "Lijkt op:")));
      body.append(el("div", { class: "rp-words" }, sims.map((x) => el("button", {
        class: "rp-word", type: "button",
        onclick: () => setPanel(panel, { kind: "word", id: x.id, label: "Woordenlijst" }),
      }, el("span", { class: "lat" }, D(x.mac)), " – ", H.nlStr(x)))));
    }
    return body;
  }

  function ruleBody(id) {
    const r = VL.ruleById[id];
    const seed = (VL.seeds.rules || []).find((x) => x.id === id);
    const body = el("div");
    body.append(el("p", null, VL.ui.ruleChip(id), " ", r.line));
    if (seed) body.append(el("p", { class: "small" }, el("b", null, "Jouw fout op de toets: "), el("span", { html: seed.mistake })));
    const pool = VL.bank.all().filter((s) => !s.text && s.rules.includes(id));
    const pick = pool.filter((s) => (s.nl || []).some((c) => (c.alt || []).some((a) => a.err === id))).sort((a, b) => a.tokens.length - b.tokens.length)[0] || pool[0];
    if (pick) {
      body.append(el("p", { class: "small", style: "margin-bottom:2px" }, el("b", null, "Voorbeeld:")),
        el("p", { class: "lat hl", style: "font-size:1.15rem;padding:4px 6px" }, pick.tokens.map((t) => t.pre + VL.u.laCase(t.t, t.mac) + t.post).join(" ")),
        el("p", null, pick.nlFull));
    }
    return body;
  }

  function textBody(ref) {
    const tx = VL.texts.find((t) => t.id === ref.tid);
    const body = el("div", { class: "passage" });
    tx.lines.forEach((ln, i) => {
      const row = el("div", { class: "ln" + (ref.lines.includes(i + 1) ? " hl" : "") }, el("span", { class: "n" }, String(i + 1)), el("span", null, ln));
      body.append(row);
    });
    const words = new Set((ref.lines.length ? ref.lines.map((n) => tx.lines[n - 1] || "") : tx.lines).join(" ").toLowerCase().match(/[a-z]+/g) || []);
    const gl = Object.entries(tx.glosses).filter(([k]) => k.split(" ").every((w) => words.has(w)));
    const wrap = el("div", null, el("p", { class: "small muted" }, tx.title), body);
    if (gl.length) wrap.append(el("p", { class: "glosses" }, "Woordenlijst bij de tekst: ", gl.map(([k, v]) => `${k} (${v})`).join(", ")));
    return wrap;
  }

  function cultBody(ref) {
    const list = el("ul");
    VL.culture.forEach((c, i) => { if (c.topic === ref.topic) list.append(el("li", { class: i === ref.idx ? "hl-strong" : "" }, `${c.q} `, el("b", null, c.a))); });
    return el("div", null, el("p", { class: "small muted" }, CULT_TITLE[ref.topic] || ref.topic), list);
  }
  function pairBody(ref) {
    const box = el("div");
    groupsAll().forEach((g, i) => box.append(el("div", { class: "lexrow" + (i === ref.group ? " hl-strong" : "") }, el("div", { html: g.html }), g.note ? el("div", { class: "small muted", html: g.note }) : null)));
    return box;
  }

  function title(ref) {
    if (TITLES[ref.kind]) return TITLES[ref.kind](ref);
    if (ref.kind === "word") { const e = M.byId(ref.id); return `Woordenlijst: ${D(e.mac)}`; }
    if (ref.kind === "rule") return `${ref.id} · ${VL.ruleById[ref.id].short}`;
    if (ref.kind === "text") { const tx = VL.texts.find((t) => t.id === ref.tid); return `Tekst '${tx.title}'${ref.lines.length ? ", r. " + ref.lines.join(", ") : ""}`; }
    if (ref.kind === "cult") return ref.topic === "grammatica" ? "Onthoud: grammatica" : `Cultuur: ${CULT_TITLE[ref.topic]}`;
    if (ref.kind === "pair") return "Onthoud: verwarringsparen";
    return ref.label || "";
  }

  // ---------------------------------------------------------------------------
  // The panel: one at a time, under the host of the button that opened it
  // ---------------------------------------------------------------------------
  let current = null; // { btn, panel }
  let seq = 0;
  function setPanel(panel, ref) {
    const body = panel.querySelector(".rp-body");
    const foot = panel.querySelector(".rp-foot");
    body.innerHTML = "";
    let content;
    if (cardOf(ref)) content = excerpt(ref);
    else if (ref.kind === "word") { const e = M.byId(ref.id); content = wordBody(panel, e, ref.form, ref.tijd, ref.vox); }
    else if (ref.kind === "rule") content = ruleBody(ref.id);
    else if (ref.kind === "text") content = textBody(ref);
    else if (ref.kind === "cult") content = cultBody(ref);
    else if (ref.kind === "pair") content = pairBody(ref);
    body.append(content || el("p", null, "Niets gevonden."));
    const t = title(ref);
    panel.querySelector(".rp-title").textContent = t;
    panel.setAttribute("aria-label", t);
    foot.innerHTML = "";
    foot.append(el("a", { href: route(ref), target: "_blank", rel: "noopener", class: "rp-open" }, ref.kind === "word" ? "Open in de woordenlijst ↗" : "Open de hele kaart ↗"));
    panel.dataset.kind = ref.kind;
    panel.scrollTop = 0;
    requestAnimationFrame(() => {
      const hl = panel.querySelector(".hl-strong") || panel.querySelector(".hl");
      if (hl) panel.scrollTop = Math.max(0, hl.getBoundingClientRect().top - panel.getBoundingClientRect().top - 40);
    });
  }
  function close(focusBack) {
    if (!current) return;
    const { btn, panel } = current;
    current = null;
    panel.remove();
    if (btn) { btn.setAttribute("aria-expanded", "false"); btn.classList.remove("open"); if (focusBack && document.body.contains(btn)) btn.focus(); }
  }
  function hostOf(btn) { return btn.closest("[data-refhost]") || btn.closest("p, div, li") || btn; }
  function open(ref, btn) {
    if (current && current.btn === btn) return close();
    close();
    const id = "refpanel-" + ++seq;
    const panel = el("section", { class: "refpanel", role: "region", id, tabindex: "-1" },
      el("div", { class: "rp-head" }, el("b", { class: "rp-title" }), el("button", { class: "rp-close", type: "button", "aria-label": "Sluit", onclick: () => close(true) }, "✕")),
      el("div", { class: "rp-body cardhtml" }), el("div", { class: "rp-foot" }));
    setPanel(panel, ref);
    hostOf(btn).after(panel);
    btn.setAttribute("aria-expanded", "true");
    btn.setAttribute("aria-controls", id);
    btn.classList.add("open");
    current = { btn, panel };
    // Keep the panel clear of the sticky "Controleer / Verder" bar (it rests `bottom` px above the
    // viewport bottom) and of the fixed tab bar: scroll so the panel ends above both.
    requestAnimationFrame(() => {
      if (!document.body.contains(panel)) return;
      const vh = window.innerHeight;
      const tops = [vh];
      document.querySelectorAll(".actions, .tabbar").forEach((x) => {
        const cs = getComputedStyle(x);
        if (cs.display === "none" || !x.offsetHeight) return;
        const off = cs.position === "sticky" || cs.position === "fixed" ? parseFloat(cs.bottom) || 0 : 0;
        tops.push(vh - off - x.offsetHeight);
      });
      // Untransformed box: the opening animation scales the panel around its centre.
      const g = panel.getBoundingClientRect();
      const mid = (g.top + g.bottom) / 2, h = panel.offsetHeight;
      const r = { top: mid - h / 2, bottom: mid + h / 2 };
      const need = Math.min(r.bottom - (Math.min(...tops) - 8), r.top - 70);
      if (need > 0) window.scrollBy(0, need);
    });
    return panel;
  }
  document.addEventListener("keydown", (ev) => { if (ev.key === "Escape" && current) { ev.preventDefault(); close(true); } });
  window.addEventListener("hashchange", () => close());

  // ---------------------------------------------------------------------------
  // Rendering: a hint line with buttons, an interactive rule chip
  // ---------------------------------------------------------------------------
  function button(ref, label) {
    const b = el("button", { class: "refbtn", type: "button", "aria-expanded": "false" }, label, el("span", { class: "refmark", "aria-hidden": "true" }, "▾"));
    b.addEventListener("click", () => open(ref, b));
    b._ref = ref;
    return b;
  }
  function render(text, near) {
    const frag = document.createDocumentFragment();
    parse(text, near).forEach((s) => frag.append(s.ref ? button(s.ref, s.text) : document.createTextNode(s.text)));
    return frag;
  }
  function chip(id) {
    const r = VL.ruleById[id];
    if (!r) return VL.ui.ruleChip(id);
    const b = el("button", { class: "rule refbtn refchip", type: "button", "aria-expanded": "false", title: r.short }, `${id} · ${r.short}`, el("span", { class: "refmark", "aria-hidden": "true" }, "▾"));
    const ref = { kind: "rule", id, spec: 1, label: id };
    b.addEventListener("click", () => open(ref, b));
    b._ref = ref;
    return b;
  }
  // Open the most specific reference among the buttons in a container.
  function openBest(container) {
    const btns = [...container.querySelectorAll(".refbtn")];
    if (!btns.length) return null;
    const best = btns.reduce((a, b) => ((b._ref.spec || 0) > (a._ref.spec || 0) ? b : a));
    if (current && current.btn === best) return current.panel;
    return open(best._ref, best);
  }
  // Text of the Latin on screen near a hint (the question form), to find "the form from the exercise".
  function nearLatin(node) {
    const scope = node && node.closest ? node.closest(".screen, body") : document.body;
    return [...(scope || document).querySelectorAll(".big-lat, .question .lat, .sentence .w.focus .t, .lat b u")].map((x) => x.textContent).join(" ");
  }

  VL.refs = { PATTERNS, parse, render, chip, open, close, openBest, highlight, cardDom, encode, decode, route, nearLatin, formsTable, get current() { return current; } };
})();
