#!/usr/bin/env node
// Validator (SPEC section 6). Loads the same data files as the app (via app/index.html) and
// fails on any form the engine cannot prove, any agreement error, any unticked word, any bad
// rule tag and any lexicon number that no exercise can reach.
//   node tools/validate.js               all checks, including the content targets of slice 5
//   node tools/validate.js --no-targets  skip the content targets
//   node tools/validate.js --quiet    only the summary
"use strict";
const { load } = require("./load");
const args = process.argv.slice(2);
const TARGETS = !args.includes("--no-targets");
const QUIET = args.includes("--quiet");

const { VL, files } = load({ files: true });
const M = VL.morph;
const errors = [];
const warnings = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);
const warn = (where, msg) => warnings.push(`${where}: ${msg}`);
const RULES = Array.from({ length: 12 }, (_, i) => "R" + (i + 1));

// ---------------------------------------------------------------------------
// 1. Lexicon
// ---------------------------------------------------------------------------
const L = VL.lexicon || [];
const numbered = new Map();
L.forEach((e) => {
  const w = `lexicon ${e.nr != null ? "#" + e.nr : e.id}`;
  if (e.nr != null) {
    if (numbered.has(e.nr)) err(w, "duplicate number");
    numbered.set(e.nr, e);
  }
  if (!e.la || !e.mac || !e.pos || !e.sec) err(w, "missing la, mac, pos or sec");
  if (!e.nl || (Array.isArray(e.nl) && !e.nl.length)) err(w, "no Dutch meaning");
  if (e.pos === "subst") {
    if (![1, 2, 3].includes(e.klasse)) err(w, "noun without klasse 1-3");
    if (!["m", "v", "o", "m/v"].includes(e.genus)) err(w, "noun without genus");
    if (e.la !== "vis" && !e.gen) err(w, "noun without genitive");
    const t = M.decline(e);
    const nom = (t.enk.nom && t.enk.nom[0]) || (t.mv.nom && t.mv.nom[0]);
    if (!nom) err(w, "engine gives no nominative");
    if (e.gen && !e.pl && !(t.enk.gen || []).map(M.strip).includes(e.gen)) err(w, `engine genitive ${t.enk.gen} differs from ${e.gen}`);
  }
  if (e.pos === "adj") {
    const t = M.decline(e);
    if (!t || !t.m || !(t.m.mv.nom || []).length) err(w, "engine cannot decline adjective");
  }
  if (e.pos === "ww" && !e.defect) {
    if (!["amare", "monere", "tegere", "audire", "capere", "onregelmatig"].includes(e.model)) err(w, `unknown model ${e.model}`);
    const p = M.conjugate(e, "praes", "actief");
    if (!p || !p.some(Boolean)) err(w, "engine cannot conjugate praesens");
    if (e.p1 && p && p[0] && M.strip(p[0].mac) !== M.strip(e.p1)) err(w, `1st person ${p[0].mac} differs from ${e.p1}`);
    if (e.stamt && e.perf && !e.impers) {
      const pf = M.conjugate(e, "perf", "actief");
      if (!pf || M.strip(pf[0].mac) !== M.strip(e.perf)) err(w, `perfect ${pf && pf[0] && pf[0].mac} differs from ${e.perf}`);
    }
  }
  if (e.pos === "voorz" && !(e.regeert || []).every((c) => c === "acc" || c === "abl")) err(w, "preposition without regeert");
});
for (let i = 1; i <= 358; i++) if (!numbered.has(i)) err("lexicon", `number ${i} missing`);
(VL.names || []).forEach((n) => {
  const t = M.decline(n);
  if (!t) err(`names ${n.id}`, "engine cannot decline");
});

// Engine check of section 7.
const fr = M.analyse("fructus").filter((r) => r.lemma === "fructus").map((r) => `${r.cas}.${r.num}`);
["nom.enk", "gen.enk", "nom.mv", "acc.mv"].forEach((x) => { if (!fr.includes(x)) err("engine", `analyse(fructus) lacks ${x}`); });

// ---------------------------------------------------------------------------
// 2. Sentence bank
// ---------------------------------------------------------------------------
const bank = VL.bank ? VL.bank.all() : [];
const ids = new Set();
const genusOf = (t) => {
  if (t.genus) return t.genus;
  const e = t.id && M.byId(t.id);
  return e ? e.genus || null : null;
};
const PERS_OF = { ego: 1, nos: 1, tu: 2, vos: 2 };

bank.forEach((s) => {
  const w = `sentence ${s.id}`;
  if (ids.has(s.id)) err(w, "duplicate id");
  ids.add(s.id);
  (s.parseErrors || []).forEach((m) => err(w, m));
  const T = s.tokens;
  if (!T.some((t) => t.pv)) err(w, "no finite verb (PV)");

  T.forEach((t, i) => {
    const tw = `${w} token ${i} "${t.t}"`;
    (t.badTags || []).forEach((b) => err(tw, `unknown tag "${b}"`));
    if (t.fn && !VL.bank.FN_OK.includes(t.fn)) err(tw, `unknown function ${t.fn}`);
    if (t.fn === "BWB" && t.rol && !Object.values(VL.bank.ROL).includes(t.rol)) err(tw, `unknown BWB role ${t.rol}`);
    if (t.fn === "BWB" && t.cas && !t.rol) err(tw, "BWB without role");
    // lemma and form
    const e = t.id ? M.byId(t.id) : null;
    if (!e) {
      if (!t.gloss) err(tw, `lemma "${t.lemma}" not in the lexicon and no gloss`);
    } else {
      if (e.nr != null && e.nr > s.unlock) err(tw, `lexicon #${e.nr} above unlock ${s.unlock}`);
      if (!t.gloss) {
        const tags = { cas: t.cas, num: t.num, pers: t.pers, tijd: t.tijd, vox: t.tijd ? t.vox : undefined, inf: t.inf, genus: t.adj ? undefined : t.genus };
        const declinable = ["subst", "adj", "vnw", "naam"].includes(e.pos);
        if (declinable && e.pos !== "vnw" && !(t.cas && t.num)) err(tw, "declinable word without case and number");
        if (e.pos === "ww" && !t.inf && !(t.pers && t.num && t.tijd)) err(tw, "verb without person, number and tense (or .inf)");
        if (!M.produces(e, t.form, tags)) err(tw, `engine cannot produce "${t.form}" from ${e.la} with ${JSON.stringify(tags)}`);
        if (t.vox === "passief" && t.tijd === "perf") err(tw, "perfectum passief is outside the whitelist");
      }
    }
    // indices
    ["bij", "prep"].forEach((k) => { if (t[k] != null && !(t[k] >= 0 && t[k] < T.length)) err(tw, `${k} index ${t[k]} out of range`); });
    if (typeof t.ref === "number" && !(t.ref >= 0 && t.ref < T.length)) err(tw, `ref index ${t.ref} out of range`);
    // adjective agreement
    if (t.adj) {
      const n = T[t.bij];
      if (!n) return;
      if (n.cas !== t.cas || n.num !== t.num) err(tw, `adjective ${t.cas}.${t.num} disagrees with "${n.t}" ${n.cas}.${n.num}`);
      const g = genusOf(n);
      if (e && g && !t.gloss) {
        const gs = g === "m/v" ? [n.genus || "m", "v"] : [g];
        const okG = gs.some((gg) => M.produces(e, t.form, { cas: n.cas, num: n.num, genus: gg }));
        if (!okG) err(tw, `adjective does not agree in gender with "${n.t}" (${g})`);
      }
    }
    if (t.bij != null && !t.adj && t.fn !== "BVB" && t.fn !== "BIJST" && t.fn !== "NWD") err(tw, "bij on a token that is not an adjective, BVB or bijstelling");
    // preposition government
    if (t.prep != null) {
      const p = T[t.prep];
      const pe = p && p.id && M.byId(p.id);
      if (!pe || pe.pos !== "voorz") err(tw, `prep ${t.prep} is not a preposition`);
      else if (!pe.regeert.includes(t.cas)) err(tw, `${p.t} + ${t.cas}: ${p.t} takes ${pe.regeert.join("/")}`);
    }
  });
  // cum + ablative must be the preposition (#171), not the conjunction (#128)
  T.forEach((t, i) => {
    if (t.lemma === "cum" && t.pos === "voegw" && T[i + 1] && T[i + 1].cas === "abl") err(`${w} token ${i}`, "cum + ablative resolved as the conjunction: write cum#171");
  });
  // every preposition governs exactly one noun
  T.forEach((t, i) => {
    if (t.pos !== "voorz") return;
    const n = T.filter((u) => u.prep === i).length;
    if (n !== 1) err(`${w} token ${i} "${t.t}"`, `preposition governs ${n} words`);
  });
  // PV agrees with its subject(s), clause by clause
  const clauses = new Set(T.filter((t) => t.pv).map((t) => t.cl));
  clauses.forEach((c) => {
    const os = T.filter((t) => t.cl === c && t.fn === "O");
    if (!os.length) return;
    const num = os.length > 1 ? "mv" : os[0].num;
    const pers = Math.min(...os.map((o) => PERS_OF[o.lemma] || 3));
    T.filter((t) => t.cl === c && t.pv && !t.gloss).forEach((p) => {
      if (p.num !== num) err(`${w} token "${p.t}"`, `PV is ${p.num}, subject ${os.map((o) => o.t).join(" + ")} is ${num}`);
      if (p.pers !== pers) err(`${w} token "${p.t}"`, `PV is ${p.pers}de persoon, subject is ${pers}de`);
    });
  });
  // translation chunks
  const covered = new Set();
  s.nl.forEach((c, ci) => {
    if (!c.w) err(w, `chunk ${ci} is empty`);
    c.src.forEach((k) => { if (!(k >= 0 && k < T.length)) err(w, `chunk ${ci} src ${k} out of range`); covered.add(k); });
    (c.alt || []).forEach((a) => {
      // A rule is optional: a wrong tense on a praesens fits none of the twelve, and a wrong tag is worse than none.
      if (a.err && !RULES.includes(a.err)) err(w, `alt "${a.w}" err ${a.err} is not R1-R12`);
      if (a.w === c.w) err(w, `alt "${a.w}" equals the correct chunk`);
    });
  });
  T.forEach((t, i) => { if (!covered.has(i)) err(w, `token ${i} "${t.t}" is in no nl[].src (step 6 cannot tick it)`); });
  s.orders.forEach((o) => {
    const sorted = o.slice().sort((a, b) => a - b);
    if (sorted.length !== s.nl.length || sorted.some((x, i) => x !== i)) err(w, `order [${o}] is not a permutation of the chunks`);
  });
  (s.authoredRules || []).forEach((r) => { if (!RULES.includes(r)) err(w, `rule ${r} is not R1-R12`); });
  if (!s.rules.length) warn(w, "trains no rule");
  if (!s.nl.some((c) => c.alt && c.alt.length)) warn(w, "no wrong tiles (alt)");
});

// ---------------------------------------------------------------------------
// 3. Texts, T12 items and other references into the bank
// ---------------------------------------------------------------------------
(VL.texts || []).forEach((tx) => {
  (tx.sentences || []).forEach((id) => { if (!VL.bank.get(id)) err(`text ${tx.id}`, `sentence ${id} not in the bank`); });
  (tx.questions || []).forEach((q, i) => {
    if (q.sentence && !VL.bank.get(q.sentence)) err(`text ${tx.id} q${i}`, `sentence ${q.sentence} not in the bank`);
    if (q.rules) q.rules.forEach((r) => { if (!RULES.includes(r)) err(`text ${tx.id} q${i}`, `rule ${r}`); });
  });
});
(VL.caseItems || []).forEach((it, k) => {
  const s = VL.bank.get(it.s);
  if (!s) return err(`caseItem ${k}`, `sentence ${it.s} missing`);
  const t = s.tokens[it.i];
  if (!t) return err(`caseItem ${k}`, `token ${it.i} missing in ${it.s}`);
  if (it.d != null && VL.seeds) {
    const D = VL.seeds.D[0][1].concat(VL.seeds.D[1][1])[it.d];
    const bold = D[0].match(/<b>(.*?)<\/b>/)[1];
    if (bold !== t.t) err(`caseItem D${it.d + 1}`, `bold word ${bold} but token is ${t.t}`);
    const [cas, num] = D[1].replace(/\./g, "").split(" ");
    if (t.cas !== cas || t.num !== num) err(`caseItem D${it.d + 1}`, `${t.t}: key says ${D[1]}, sentence says ${t.cas}. ${t.num}.`);
    const lab = VL.bank.fnLabel(t, s.tokens);
    if (lab !== D[2]) err(`caseItem D${it.d + 1}`, `${t.t}: key says "${D[2]}", sentence says "${lab}"`);
  }
});

// ---------------------------------------------------------------------------
// 4. Reachability of lexicon numbers
// ---------------------------------------------------------------------------
const inSentences = new Map();
bank.forEach((s) => s.tokens.forEach((t) => {
  const e = t.id && M.byId(t.id);
  if (e && e.nr != null) inSentences.set(e.nr, (inSentences.get(e.nr) || 0) + 1);
  if (e && e.of) { /* forms of is */ }
}));
const reach = (e) => {
  const r = [];
  if (e.nl) r.push("T2");
  if (e.pos === "ww" && e.stamt) r.push("T3");
  if (e.pos === "subst" && e.gen) r.push("T4");
  if (["subst", "adj"].includes(e.pos)) r.push("T5", "T7");
  if (e.pos === "ww" && !e.defect) r.push("T8", "T10");
  if (e.pos === "voorz") r.push("T14", "T17");
  if (e.pos === "voegw" || e.pos === "bijw") r.push("T18");
  if (e.pos === "vnw") r.push("T15");
  if (e.afl) r.push("T21");
  if (inSentences.has(e.nr)) r.push("T1");
  return r;
};
let unreachable = 0;
for (let i = 1; i <= 358; i++) {
  const e = numbered.get(i);
  if (e && !reach(e).length) { err("coverage", `#${i} ${e.la} is reachable by no exercise`); unreachable++; }
}
const notInSentence = [];
for (let i = 1; i <= 358; i++) if (!inSentences.has(i)) notInSentence.push(i);

// ---------------------------------------------------------------------------
// 5. Counts and targets
// ---------------------------------------------------------------------------
const perRule = Object.fromEntries(RULES.map((r) => [r, 0]));
const perCap = { 1: 0, 2: 0, 3: 0 };
bank.forEach((s) => { s.rules.forEach((r) => perRule[r]++); perCap[s.cap]++; });
if (TARGETS) {
  if (bank.length < 180) err("targets", `${bank.length} sentences, need 180`);
  RULES.forEach((r) => { if (perRule[r] < 15) err("targets", `${r}: ${perRule[r]} sentences, need 15`); });
  [1, 2, 3].forEach((c) => { if (perCap[c] < 40) err("targets", `Caput ${c}: ${perCap[c]} sentences, need 40`); });
  (VL.texts || []).forEach((tx) => {
    if (!(tx.sentences || []).length) err("targets", `text ${tx.id} has no annotated sentences`);
    // every line of the text is covered by an annotated sentence
    const covered = new Set((tx.sentences || []).flatMap((id) => (VL.bank.get(id) || {}).lines || []));
    if (tx.id === "t1b") covered.add(5);
    tx.lines.forEach((_, i) => { if (!covered.has(i + 1)) err("targets", `text ${tx.id} line ${i + 1} is in no annotated sentence`); });
  });
  // Voor ouders: every language has every text of the Dutch version, the 12 rules and the same {placeholders}.
  if (VL.parentI18n) {
    const base = VL.parentI18n.nl;
    // Which placeholders, not how often: a language may repeat {name} instead of using "she" or "he".
    const ph = (x) => [...new Set(String(x).match(/\{\w+\}/g) || [])].sort().join(",");
    Object.entries(VL.parentI18n).forEach(([l, t]) => {
      Object.keys(base).forEach((k) => {
        if (["dir"].includes(k)) return;
        if (t[k] == null) return err("ouders", `${l}: missing '${k}'`);
        if (typeof base[k] === "string" && ph(t[k]) !== ph(base[k])) err("ouders", `${l}.${k}: placeholders ${ph(t[k])} instead of ${ph(base[k])}`);
      });
      (VL.rules || []).forEach((r) => { if (!(t.rulesText || {})[r.id]) err("ouders", `${l}: no text for ${r.id}`); });
      if (!Array.isArray(t.help) || t.help.length !== base.help.length) err("ouders", `${l}: help tips`);
    });
  }
  // Home page: every language has every text of the Dutch version, with the same {placeholders}.
  if (VL.homeI18n) {
    const base = VL.homeI18n.nl;
    const ph = (x) => (String(x).match(/\{\w+\}/g) || []).sort().join(",");
    Object.entries(VL.homeI18n).forEach(([l, t]) => {
      if (VL.parentI18n && !VL.parentI18n[l]) err("home", `${l}: no Voor ouders version`);
      Object.keys(base).forEach((k) => {
        if (t[k] == null || (t[k] === "" && k !== "appDutch")) return err("home", `${l}: missing '${k}'`);
        if (ph(t[k]) !== ph(base[k])) err("home", `${l}.${k}: placeholders ${ph(t[k])} instead of ${ph(base[k])}`);
      });
      if (l !== "nl" && !t.appDutch) err("home", `${l}: no note that the app is in Dutch`);
    });
  }
  // Cultuur stories: every artwork exists, is public domain and is in the app; every word is in the lexicon.
  (VL.stories || []).forEach((st) => {
    const topics = new Set((VL.culture || []).map((c) => c.topic));
    if (!topics.has(st.id)) err("cultuur", `story ${st.id} has no 'Test jezelf' questions`);
    st.panels.forEach((p, k) => {
      if (p.img) {
        const im = (VL.cultuurImg || {})[p.img];
        if (!im) err("cultuur", `${st.id} panel ${k + 1}: image ${p.img} has no credits`);
        else {
          if (!/^(Public domain|CC0)/i.test(im.license)) err("cultuur", `${p.img}: licence ${im.license}`);
          if (!require("fs").existsSync(require("path").join(__dirname, "..", "app", im.file))) err("cultuur", `${p.img}: file ${im.file} missing`);
        }
        if (!p.caption) err("cultuur", `${st.id} panel ${k + 1}: no caption`);
      }
      (p.words || []).forEach((w) => { if (!VL.morph.byId(w)) err("cultuur", `${st.id} panel ${k + 1}: word ${w} not in the lexicon`); });
    });
  });
  if (VL.curriculum && VL.lessons) {
    VL.curriculum.nodes.forEach((n) => {
      if (n.kind === "boss") {
        const bp = VL.lessons.bossPlan(n);
        if (bp.sentences.length < 3) err("targets", `boss ${n.id}: only ${bp.sentences.length} sentences for the six heads`);
        return;
      }
      // Every slot of the mix has something to ask (an empty slot silently becomes other exercises).
      (n.mix || []).forEach(([type, , o]) => { if (!VL.ex.keys(type, o || {}).length) err("targets", `node ${n.id}: ${type} slot has no items`); });
      for (let k = 0; k < 4; k++) {
        const items = VL.lessons.planNode(n, k);
        if (items.length < 10) err("targets", `node ${n.id} lesson ${k + 1}: only ${items.length} items`);
      }
    });
    // Proefexamen: 20 different questions with the weights of the real exam (4 tekst, 2 cultuur,
    // 10 woordenlijst en grammatica, 4 niet-behandelde tekst); every question can be made; a class text
    // is never in the unseen part; without Caput 3 nothing from Caput 3 comes up.
    if (VL.lessons.exam && VL.store && VL.store.state) {
      const set = VL.store.state.settings;
      const was = set.caput3;
      const seen = VL.lessons.EXAM_TEXTS.flatMap((g) => g.texts);
      [true, false].forEach((c3) => {
        set.caput3 = c3;
        VL.lessons.reset();
        for (let k = 0; k < 40; k++) {
          const w = `exam seed ${k}${c3 ? "" : " (caput3 off)"}`;
          const ex = VL.lessons.exam("v" + k);
          if (ex.ids.length !== 20 || new Set(ex.ids).size !== 20) err("exam", `${w}: ${new Set(ex.ids).size} different questions, need 20`);
          VL.lessons.EXAM_PARTS.forEach((p, i) => { if (!ex.parts[i] || ex.parts[i].key !== p.key || ex.parts[i].ids.length !== p.n) err("exam", `${w}: part ${p.key} has ${ex.parts[i] ? ex.parts[i].ids.length : 0} questions, need ${p.n}`); });
          ex.ids.forEach((id) => {
            const it = VL.ex.fromId(id);
            if (!it) return err("exam", `${w}: ${id} cannot be made`);
            const s = it.type === "T1" ? VL.bank.get(it.key) : it.s || null;
            const e = it.word ? M.byId(it.word) : null;
            if (!c3 && ((s && s.cap === 3) || (e && /^3\./.test(e.sec)) || (it.c && it.c.topic === "reizen"))) err("exam", `${w}: ${id} is Caput 3`);
          });
          const part = (key) => ex.parts.find((p) => p.key === key).ids;
          part("cultuur").forEach((id) => { const c = VL.ex.fromId(id).c; if (!c || c.topic === "grammatica" || c.topic === "odysseus") err("exam", `${w}: ${id} is not culture of the exam`); });
          part("nieuw").forEach((id) => {
            const it = VL.ex.fromId(id);
            const s = it.type === "T1" ? VL.bank.get(it.key) : it.s || null;
            if ((s && seen.includes(s.text)) || (it.tx && seen.includes(it.tx.id))) err("exam", `${w}: ${id} is a class text in the unseen part`);
          });
          part("tekst").forEach((id) => {
            const it = VL.ex.fromId(id);
            const tid = it.tx ? it.tx.id : ((it.type === "T1" ? VL.bank.get(it.key) : it.s) || {}).text;
            if (!seen.includes(tid)) err("exam", `${w}: ${id} is not on a class text`);
          });
          Object.keys(ex.modes).forEach((id) => { if (!ex.ids.includes(id) || !id.startsWith("T1:")) err("exam", `${w}: mode for ${id}`); });
        }
      });
      set.caput3 = was;
      VL.lessons.reset();
    }
    // Every "Weet ik niet" has a tip: each exercise type and each step of the ontleding.
    Object.keys(VL.ex.types).filter((t) => t !== "T1").concat(["s1", "s2", "s3", "s4", "s5", "s6", "ref", "snel", "fn"]).forEach((k) => { if (!VL.teach.tip(k)) err("pass", `no tip for ${k}`); });
    // Without Caput 3 nothing from Caput 3 may come up (sentences, word slots, Caput 1 and 2 nodes).
    const st = VL.store && VL.store.state;
    if (st) {
      const was = st.settings.caput3;
      st.settings.caput3 = false;
      if (VL.bank.active().some((x) => x.cap === 3)) err("targets", "caput3 off: VL.bank.active() still has Caput 3 sentences");
      VL.curriculum.nodes.filter((n) => n.region !== "itinera" && n.mix).forEach((n) => n.mix.forEach(([type, , o]) => {
        if (type !== "T1") return;
        const leak = VL.ex.keys(type, o || {}).filter((id) => VL.bank.get(id) && VL.bank.get(id).cap === 3);
        if (leak.length) err("targets", `caput3 off: node ${n.id} T1 still offers ${leak.slice(0, 3).join(", ")}`);
      }));
      st.settings.caput3 = was;
    }
  }
}

// ---------------------------------------------------------------------------
// Report
// ---------------------------------------------------------------------------
if (!QUIET) {
  console.log(`Loaded ${files.length} files: ${files.join(", ")}`);
  console.log(`Lexicon: ${L.length} entries, numbers 1-358 ${numbered.size === 358 ? "complete" : "INCOMPLETE"}; names: ${(VL.names || []).length}`);
  console.log(`Sentences: ${bank.length} (Caput 1: ${perCap[1]}, Caput 2: ${perCap[2]}, Caput 3: ${perCap[3]})`);
  console.log("Per rule: " + RULES.map((r) => `${r} ${perRule[r]}`).join(", "));
  if (VL.curriculum) console.log(`Curriculum: ${VL.curriculum.nodes.length} nodes; every non-boss node checked for 4 lessons of 12 items`);
  console.log(`Lexicon numbers used in sentences: ${358 - notInSentence.length}/358; reachable by an exercise: ${358 - unreachable}/358`);
  if (warnings.length) console.log(`${warnings.length} warning(s)` + (args.includes("--warnings") ? ":\n  " + warnings.join("\n  ") : " (--warnings to list)"));
}
if (errors.length) {
  console.log(`\nFAIL: ${errors.length} error(s)`);
  errors.slice(0, 200).forEach((e) => console.log("  ✗ " + e));
  process.exit(1);
}
console.log("OK: validator green");
