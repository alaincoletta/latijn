// Sentence bank: expands the compact sentence notation of js/data/sentences-*.js into the
// sentence objects of SPEC section 6, and derives rules and topics from the tags.
//
// Notation (one entry per sentence):
//   { id, la, tok, nl, orders?, rules?, cap?, text?, lines?, note? }
//   tok: one item per Latin word (punctuation ignored), separated by spaces. Items "//1" switch
//        the clause for the following words (default clause 0) and are not words themselves.
//        item  = lemma[#nr][{gloss}] ( "." tag )* [ ":" fn ] [ "^" bij ] [ "&" prep ] [ ">" ref ] [ "+que" | "+cum" ]
//        lemma "=" means: the word is its own lemma (indeclinables).
//        tags: nom acc gen dat abl voc | enk mv | m v o | 1 2 3 | praes imperf fs perf | act pass | inf
//              | pos tags for glossed words: subst adj ww vnw bijw voegw voorz
//        fn:   O LV NWD MV BVB aansp BIJST | BWB-plaats BWB-richting BWB-tijdstip BWB-tijdsduur BWB-middel
//              BWB-wijze BWB-oorzaak BWB-begeleiding BWB-verwijdering BWB-hp
//        ref:  ">3" (token index) or ">{de baby}" (someone outside the sentence)
//   nl:  Dutch chunks in Dutch order, "|" separated: "text=0,1 ~wrong tile:R3 ~other:R9"
//   orders: extra accepted chunk orders, e.g. ["0 2 1 3"]. The written order is always accepted.
(function (root) {
  "use strict";
  const VL = (root.VL = root.VL || {});
  const M = () => VL.morph;

  const CASE_TAGS = ["nom", "acc", "gen", "dat", "abl", "voc"];
  const TIJD_TAGS = ["praes", "imperf", "fs", "perf", "plqperf"];
  const POS_TAGS = ["subst", "adj", "ww", "vnw", "bijw", "voegw", "voorz", "naam"];
  const ROL = {
    plaats: "plaats", richting: "richting", tijdstip: "tijdstip", tijdsduur: "tijdsduur", middel: "middel", wijze: "wijze",
    oorzaak: "oorzaak", begeleiding: "begeleiding", verwijdering: "verwijdering", hp: "handelend persoon",
    waarover: "waarover",
  };
  const FN_OK = ["O", "LV", "NWD", "MV", "BVB", "BWB", "aanspreking", "BIJST"];

  function splitItems(s) {
    const out = [];
    let cur = "", depth = 0;
    for (const ch of s.trim()) {
      if (ch === "{") depth++;
      if (ch === "}") depth--;
      if (/\s/.test(ch) && depth === 0) { if (cur) out.push(cur); cur = ""; }
      else cur += ch;
    }
    if (cur) out.push(cur);
    return out;
  }

  function words(la) {
    return la.trim().split(/\s+/).map((w) => {
      const m = w.match(/^([^\p{L}]*)(.*?)([^\p{L}]*)$/u);
      return { pre: m[1], t: m[2], post: m[3] };
    }).filter((w) => w.t);
  }

  function parseItem(item) {
    const tok = {};
    let rest = item;
    const refm = rest.match(/>(\{[^}]*\}|\d+)/);
    if (refm) {
      tok.ref = refm[1].startsWith("{") ? refm[1].slice(1, -1) : +refm[1];
      rest = rest.replace(refm[0], "");
    }
    const g = rest.match(/\{([^}]*)\}/);
    if (g) { tok.gloss = g[1]; rest = rest.replace(g[0], ""); }
    const enc = rest.match(/\+(que|cum)$/);
    if (enc) { tok.enclitic = enc[1]; rest = rest.slice(0, -enc[0].length); }
    const prep = rest.match(/&(\d+)/);
    if (prep) { tok.prep = +prep[1]; rest = rest.replace(prep[0], ""); }
    const bij = rest.match(/\^(\d+)/);
    if (bij) { tok.bij = +bij[1]; rest = rest.replace(bij[0], ""); }
    const fnm = rest.match(/:([A-Za-z-]+)$/);
    if (fnm) { tok.fnRaw = fnm[1]; rest = rest.slice(0, -fnm[0].length); }
    const parts = rest.split(".");
    let lemma = parts.shift();
    const nrm = lemma.match(/#(\d+)$/);
    if (nrm) { tok.nr = +nrm[1]; lemma = lemma.slice(0, -nrm[0].length); }
    tok.lemmaRaw = lemma;
    parts.forEach((p) => {
      if (CASE_TAGS.includes(p)) tok.cas = p;
      else if (p === "enk" || p === "mv") tok.num = p;
      else if (p === "m" || p === "v" || p === "o") tok.genus = p;
      else if (p === "1" || p === "2" || p === "3") tok.pers = +p;
      else if (TIJD_TAGS.includes(p)) tok.tijd = p;
      else if (p === "act") tok.vox = "actief";
      else if (p === "pass") tok.vox = "passief";
      else if (p === "inf") tok.inf = true;
      else if (POS_TAGS.includes(p)) tok.pos = p;
      else (tok.badTags = tok.badTags || []).push(p);
    });
    if (tok.fnRaw) {
      const f = tok.fnRaw;
      if (f.startsWith("BWB-")) { tok.fn = "BWB"; tok.rol = ROL[f.slice(4)] || f.slice(4); }
      else if (f === "aansp") tok.fn = "aanspreking";
      else tok.fn = f;
      delete tok.fnRaw;
    }
    if (tok.tijd && !tok.vox) tok.vox = "actief";
    return tok;
  }

  function resolve(tok, form) {
    const mo = M();
    if (tok.lemmaRaw === "=") tok.lemmaRaw = mo.plain(form);
    let cands = mo.candidates(tok.lemmaRaw);
    if (tok.nr) cands = cands.filter((e) => e.nr === tok.nr);
    if (tok.pos && tok.pos !== "naam") cands = cands.filter((e) => e.pos === tok.pos || (tok.pos === "adj" && e.pos === "vnw"));
    if (tok.pers && !tok.inf) cands = cands.filter((e) => e.pos === "ww");
    const tags = { cas: tok.cas, num: tok.num, pers: tok.pers, tijd: tok.tijd, vox: tok.tijd ? tok.vox : undefined, inf: tok.inf, genus: tok.genus };
    const fitting = cands.filter((e) => mo.produces(e, form, tags));
    const pick = (fitting.length ? fitting : cands).slice().sort((a, b) => (a.nr || 999) - (b.nr || 999))[0];
    return pick || null;
  }

  function expand(src) {
    const mo = M();
    const s = { id: src.id, la: src.la, src: src.src || null, text: src.text || null, lines: src.lines || null, note: src.note || null };
    const ws = words(src.la);
    const items = splitItems(src.tok);
    const tokens = [];
    const errors = [];
    let clause = 0, wi = 0;
    items.forEach((it) => {
      const cm = it.match(/^\/\/(\d+)$/);
      if (cm) { clause = +cm[1]; return; }
      const w = ws[wi++];
      if (!w) { errors.push(`more token items than words (at "${it}")`); return; }
      const tok = parseItem(it);
      tok.t = w.t;
      tok.pre = w.pre;
      tok.post = w.post;
      tok.cl = clause;
      let form = w.t;
      if (tok.enclitic === "que" && /que$/i.test(form)) form = form.slice(0, -3);
      if (tok.enclitic === "cum" && /cum$/i.test(form)) form = form.slice(0, -3);
      const e = resolve(tok, form);
      if (e) {
        tok.lemma = e.la;
        tok.id = e.id;
        tok.lexNr = e.nr == null ? null : e.nr;
        if (!tok.pos) tok.pos = e.pos;
        if (e.pos === "naam") tok.pos = "naam";
        if (e.pos === "vnw" && !tok.cas && tok.pos === "vnw") tok.pos = "vnw";
      } else {
        tok.lemma = tok.lemmaRaw;
        // A glossed text word written as its own form (narrabat{vertelde}): no infinitive to show.
        if (mo.plain(tok.lemmaRaw) === mo.plain(form)) tok.noLemma = true;
        tok.pos = tok.pos || (tok.pers || tok.inf ? "ww" : tok.cas ? "subst" : "anders");
      }
      tok.form = form;
      delete tok.lemmaRaw;
      if (e && !tok.gloss) {
        const k = mo.plain(form);
        const hit = mo.formsOf(e).find((f) => mo.plain(f.form) === k && (!tok.cas || f.cas === tok.cas) && (!tok.tijd || f.tijd === tok.tijd) && (!tok.pers || f.pers === tok.pers) && (!tok.num || !f.num || f.num === tok.num));
        if (hit) tok.mac = hit.mac + (tok.enclitic ? tok.enclitic : "");
      }
      if (tok.pos === "ww" && tok.pers && !tok.inf) tok.pv = true;
      tokens.push(tok);
    });
    if (wi < ws.length) errors.push(`${ws.length - wi} word(s) without a token item`);

    // Adjective status: an adjective or adjective-like pronoun that carries bij.
    tokens.forEach((t) => {
      const e = t.id ? M().byId(t.id) : null;
      const adjLike = t.pos === "adj" || (e && e.pos === "vnw" && (e.adjLike || ["aanw"].includes(e.soort)) && t.bij != null);
      // An NWD keeps its function: step 4 and T12 ask it (Hostes atroces sunt: atroces = NWD).
      if (adjLike && t.bij != null && t.fn !== "NWD") t.adj = true;
      if (e && (e.la === "se" || e.la === "suus")) t.refl = true;
      if (e && e.la === "is" && t.ref != null) t.refl = false;
    });

    // Prepositions: infer the governed noun when not given (first case-bearing non-adjective after it).
    tokens.forEach((t, i) => {
      if (t.pos !== "voorz") return;
      if (tokens.some((u) => u.prep === i)) return;
      for (let j = i + 1; j < tokens.length; j++) {
        const u = tokens[j];
        if (u.cas && !u.adj) { if (u.prep == null) u.prep = i; break; }
      }
    });

    // Dutch chunks
    const nl = src.nl.split("|").map((ch) => {
      const parts = ch.split("~").map((x) => x.trim());
      const head = parts.shift();
      const eq = head.lastIndexOf("=");
      const w = head.slice(0, eq).trim();
      const srcIdx = head.slice(eq + 1).split(",").map((x) => x.trim()).filter((x) => x !== "").map(Number);
      const alt = parts.map((p) => {
        const c = p.lastIndexOf(":");
        return c > 0 ? { w: p.slice(0, c).trim(), err: p.slice(c + 1).trim() } : { w: p.trim() };
      });
      const chunk = { w, src: srcIdx };
      if (alt.length) chunk.alt = alt;
      return chunk;
    });
    const ident = nl.map((_, i) => i);
    const orders = [ident].concat((src.orders || []).map((o) => o.trim().split(/\s+/).map(Number)));

    const lexNrs = tokens.map((t) => t.lexNr).filter((n) => n != null);
    s.unlock = src.unlock != null ? src.unlock : (lexNrs.length ? Math.max(...lexNrs) : 0);
    // Box words (kader, no number) count by their section: gaudium, dolor, imperator are Caput 3.
    const secCap = Math.max(0, ...tokens.map((t) => { const e = t.id && !t.gloss ? mo.byId(t.id) : null; return e && e.nr == null && /^\d/.test(e.sec || "") ? parseInt(e.sec, 10) : 0; }));
    s.cap = src.cap || Math.max(capOf(s.unlock), secCap);
    s.tokens = tokens;
    s.nl = nl;
    s.orders = orders;
    s.nlFull = src.nlFull || joinNl(nl.map((c) => c.w));
    s.authoredRules = src.rules || [];
    s.rules = deriveRules(s).concat(s.authoredRules).filter((r, i, a) => a.indexOf(r) === i).sort((a, b) => +a.slice(1) - +b.slice(1));
    s.topics = deriveTopics(s);
    s.clauses = Math.max(0, ...tokens.map((t) => t.cl)) + 1;
    if (errors.length) s.parseErrors = errors;
    return s;
  }

  function capOf(nr) { return nr <= 193 ? 1 : nr <= 321 ? 2 : 3; }
  function joinNl(ws) {
    let s = ws.join(" ").replace(/\s+([,.;:!?])/g, "$1").trim();
    s = s.charAt(0).toUpperCase() + s.slice(1);
    return /[.!?'”]$/.test(s) ? s : s + ".";
  }

  const SMALL = new Set(["hic", "iste", "ille", "idem", "ipse", "quia", "quod", "quamquam", "si", "dum", "postquam", "non", "nec", "numquam", "haud", "nemo", "nihil", "nam", "enim", "autem", "tamen", "sive"]);

  function deriveRules(s) {
    const T = s.tokens;
    const r = new Set();
    const pvs = T.filter((t) => t.pv);
    const firstDecl = T.find((t) => t.cas && !t.adj && t.pos !== "voorz");
    const Os = T.filter((t) => t.fn === "O");
    const LVs = T.filter((t) => t.fn === "LV");
    if (firstDecl && firstDecl.fn !== "O" && Os.length) r.add("R1");
    if (LVs.some((l) => Os.some((o) => o.cl === l.cl && T.indexOf(l) < T.indexOf(o)))) r.add("R1");
    if (T.some((t) => t.adj)) r.add("R2");
    if (pvs.some((p) => p.num === "mv" && p.pers === 3)) r.add("R3");
    const clauses = new Set(pvs.map((p) => p.cl));
    clauses.forEach((c) => { if (!T.some((t) => t.cl === c && t.fn === "O") && pvs.some((p) => p.cl === c && !(p.lemma === "accidere"))) r.add("R4"); });
    T.forEach((t, i) => {
      const p = t.prep != null ? T[t.prep] : null;
      if (p && (p.lemma === "in" || p.lemma === "sub")) r.add("R5");
      if (t.cas === "abl" && /e$/i.test(t.form) && (t.pos === "subst" || t.pos === "naam" || t.pos === "adj")) {
        const e = t.id && M().byId(t.id);
        if (e && e.klasse === 2) r.add("R6");
      }
      if (t.cas === "abl" && t.prep == null && !t.adj && t.fn === "BWB") r.add("R7");
      if (t.fn === "BWB" && t.rol === "handelend persoon") r.add("R8");
      if (t.pv && t.tijd === "perf") r.add("R9");
      if (t.pv && (t.tijd === "fs" || ["esse", "posse", "prodesse"].includes(t.lemma))) r.add("R10");
      if (["se", "suus"].includes(t.lemma) || (t.lemma === "is" && t.cas !== "nom")) r.add("R11");
      if (SMALL.has(t.lemma) || (t.lemma === "esse" && t.form.toLowerCase() === "est") || (t.lemma === "cum" && t.pos === "voegw") || (t.lemma === "ubi" && t.pos === "voegw")) r.add("R12");
    });
    s.nl.forEach((c) => (c.alt || []).forEach((a) => { if (/^R\d+$/.test(a.err || "")) r.add(a.err); }));
    return [...r];
  }

  function deriveTopics(s) {
    const top = new Set();
    s.tokens.forEach((t) => {
      const e = t.id && M().byId(t.id);
      if (t.pv) {
        top.add(t.tijd);
        if (t.vox === "passief") top.add("passief");
        if (["esse", "posse", "prodesse"].includes(t.lemma)) top.add("esse-posse");
      }
      if (t.inf) top.add("infinitief");
      if (t.cas && e && (e.pos === "subst" || e.pos === "naam")) top.add("klasse" + e.klasse);
      if (t.adj) top.add("congruentie");
      if (t.pos === "voorz") top.add("voorzetsels");
      if (e && e.pos === "vnw") top.add("voornaamwoorden");
      if (t.refl != null) top.add("reflexief");
      if (t.fn && t.fn !== "O" && t.fn !== "LV") top.add("functies");
      if (e && (e.pos === "voegw" || e.pos === "bijw")) top.add("signaalwoorden");
      if (e && e.la === "vis" || e && e.la === "vir") top.add("vis-vir");
    });
    return [...top];
  }

  // School label of a token's function: "BVB bij filius", "BWB van plaats", ...
  function fnLabel(t, tokens) {
    if (!t || !t.fn) return null;
    const kern = t.bij != null && tokens && tokens[t.bij] ? tokens[t.bij].lemma : null;
    if (t.fn === "BVB") return kern ? `BVB bij ${kern}` : "BVB";
    if (t.fn === "BIJST") return kern ? `bijstelling bij ${kern}` : "bijstelling";
    if (t.fn === "BWB") return t.rol === "waarover" ? "BWB (waarover?)" : `BWB van ${t.rol}`;
    return t.fn;
  }

  let cache = null;
  function all() {
    if (cache) return cache;
    const src = VL.bankSrc || [];
    cache = src.map(expand);
    cache.byId = new Map(cache.map((s) => [s.id, s]));
    return cache;
  }
  function get(id) { return all().byId.get(id) || null; }

  // The sentences in the learner's scope: without Caput 3 when it is not part of the exam.
  function active() {
    const st = VL.store && VL.store.state;
    return all().filter((s) => !st || st.settings.caput3 || s.cap !== 3);
  }
  VL.bank = { expand, all, active, get, fnLabel, words, parseItem, capOf, joinNl, ROL, FN_OK, reset() { cache = null; } };
})(typeof window !== "undefined" ? window : globalThis);
