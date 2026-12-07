// Lesson planning (SPEC sections 10 and 12). No DOM: tools/validate.js uses it to prove that
// every node has four full lessons.
(function (root) {
  "use strict";
  const VL = (root.VL = root.VL || {});
  const U = () => VL.u;
  const LESSON_SIZE = 12;

  function withSeed(seed, fn) {
    U().seed(seed);
    try { return fn(); } finally { U().seed(null); }
  }
  function valid(type, key) { const it = VL.ex.make(type, key); return it ? it.id : null; }

  // Node items for lesson k (0-2 teaching, 3 checkpoint): 12 distinct items, deterministic.
  const cache = {};
  function planNode(node, k) {
    const ck = node.id + "|" + k + "|" + (VL.store && VL.store.state ? VL.store.state.settings.caput3 : "");
    if (cache[ck]) return cache[ck].slice();
    const out = withSeed(node.id + "|mix", () => {
      const ids = [];
      const spare = [];
      (node.mix || []).forEach(([type, n, opts]) => {
        const keys = U().shuffle(VL.ex.keys(type, Object.assign({}, opts || {})));
        if (!keys.length) return;
        const take = k === 3 ? n : n;
        const start = (k * take) % Math.max(1, keys.length);
        let got = 0;
        for (let j = 0; j < keys.length && got < take; j++) {
          const key = keys[(start + j) % keys.length];
          const id = valid(type, key);
          if (id && !ids.includes(id)) { ids.push(id); got++; }
        }
        for (let j = 0; j < Math.min(keys.length, 30); j++) spare.push([type, keys[(start + take + j) % keys.length]]);
      });
      for (const [type, key] of spare) {
        if (ids.length >= LESSON_SIZE) break;
        const id = valid(type, key);
        if (id && !ids.includes(id)) ids.push(id);
      }
      return U().shuffle(ids).slice(0, LESSON_SIZE);
    });
    cache[ck] = out;
    return out.slice();
  }

  // Runtime composition: about 7 node items, 3 due from the Hydra, 2 from the weakest rule.
  function compose(node, k) {
    const base = planNode(node, k);
    if (k === 3 || !VL.game) return base;
    const due = VL.game.hydraDue().filter((id) => !base.includes(id)).slice(0, 3);
    const weak = VL.game.weakestRules(1)[0];
    const weakItems = weak ? ruleItems(weak, 2, "w" + U().today()).filter((id) => !base.includes(id) && !due.includes(id)) : [];
    const nodePart = base.slice(0, LESSON_SIZE - due.length - weakItems.length);
    return nodePart.concat(weakItems, due);
  }

  // Items that train one rule, across types.
  function ruleItems(rule, n, seed) {
    return withSeed("rule" + rule + (seed || ""), () => {
      const pools = [
        ["T1", { rules: [rule] }], ["T12", { rules: [rule] }],
        ...({ R2: [["T7", { pair: true }]], R3: [["T8", {}], ["T10", {}]], R9: [["T3", {}], ["T22", {}], ["T8", { tijd: "perf" }]], R10: [["T8", { tijd: "fs" }], ["T10", { tijd: "fs" }], ["T9", { tijd: "fs" }]],
          R5: [["T14", {}], ["T17", {}]], R8: [["T8", { vox: "passief" }]], R11: [["T15", {}]], R12: [["T18", {}]], R7: [["T13", {}]], R6: [["T13", {}]], R1: [["T6", {}]], R4: [] }[rule] || []),
      ];
      const ids = [];
      let guard = 0;
      while (ids.length < n && guard++ < n * 6) {
        const [type, opts] = pools[guard % pools.length];
        const it = VL.ex.gen(type, opts);
        if (it && !ids.includes(it.id) && (it.rules || []).includes(rule)) ids.push(it.id);
      }
      return ids;
    });
  }

  function arenaMix(seed) {
    return withSeed("arena" + seed, () => {
      const nodes = VL.curriculum.nodes.filter((n) => n.kind !== "boss" && (VL.store.state.settings.caput3 || n.region !== "itinera"));
      const ids = [];
      let guard = 0;
      while (ids.length < LESSON_SIZE && guard++ < 60) {
        const n = U().pick(nodes);
        const list = planNode(n, Math.floor(U().rand() * 4));
        const id = U().pick(list);
        if (id && !ids.includes(id)) ids.push(id);
      }
      return ids;
    });
  }

  // Boss: questions on the passage plus its sentences for the six heads.
  function bossPlan(node) {
    const b = node.boss;
    const tx = b.text ? VL.texts.find((t) => t.id === b.text) : null;
    let questions = [];
    let sentences = [];
    if (tx) {
      questions = tx.questions.map((q, k) => (q.kind === "sort" ? null : `T19:${tx.id}|${k}`)).filter(Boolean).slice(0, 6);
      sentences = (tx.sentences || []).slice();
    } else if (b.sentences && b.sentences.src) {
      sentences = VL.bank.all().filter((s) => s.src === b.sentences.src || (s.id.startsWith("x") && b.sentences.src === "toets")).map((s) => s.id);
    } else if (b.sentences && b.sentences.cap) {
      sentences = VL.bank.all().filter((s) => s.cap === b.sentences.cap && !s.text).map((s) => s.id);
    }
    // Prefer sentences that have adjectives and a step-4 group, so every head can be cut.
    const rich = (id) => { const s = VL.bank.get(id); return s && s.tokens.some((t) => t.adj) && s.tokens.some((t) => t.cas && !t.adj && t.fn && t.fn !== "O" && t.fn !== "LV"); };
    sentences.sort((a, c) => rich(c) - rich(a));
    return { questions, sentences };
  }

  // Proefexamen: 20 questions with the weights of the real exam (the sheet "Examenleerstof"):
  // behandelde tekst 20%, cultuur 10%, woordenlijst en grammatica 50%, niet-behandelde tekst 20%.
  // One question is one point, so the number of questions per part is the weight.
  const EXAM_PARTS = [
    { key: "tekst", title: "Behandelde tekst", n: 4 },
    { key: "cultuur", title: "Cultuur", n: 2 },
    { key: "taal", title: "Woordenlijst en grammatica", n: 10 },
    { key: "nieuw", title: "Niet-behandelde tekst", n: 4 },
  ];
  // The class texts that are in the app, as the exam sheet names them.
  const EXAM_TEXTS = [
    { name: "De Paride", texts: ["t1", "t1b"] },
    { name: "De Paridis iudicio", texts: ["t2"] },
    { name: "De equo Troiano", texts: ["t3"] },
  ];
  // Culture topics per chapter of the exam: 1.1 Voorspellen, 2.1 Troje, 3.1 Reizen.
  const EXAM_CULTURE = [["voorspellen"], ["paris", "troje", "echt-troje"], ["reizen"]];
  const SEEN_TEXTS = EXAM_TEXTS.flatMap((g) => g.texts);

  // Returns { ids, parts: [{ key, title, n, ids, note }], modes: { id: ontleding mode } }.
  function exam(seed) {
    return withSeed("exam" + seed, () => {
      const st = VL.store.state;
      const used = new Set();
      const modes = {};
      const ok = (id) => id && !used.has(id) && VL.ex.fromId(id);
      // n items of one type from a pool of keys; `prefer` puts the best keys first.
      const draw = (out, type, keys, n, prefer) => {
        let pool = U().shuffle(keys);
        if (prefer) pool = pool.filter(prefer).concat(pool.filter((k) => !prefer(k)));
        let got = 0;
        for (const key of pool) {
          if (got >= n) break;
          const id = `${type}:${key}`;
          if (ok(id)) { used.add(id); out.push(id); got++; }
        }
        return got;
      };
      const keys = (type, opts) => VL.ex.keys(type, opts || {});
      const oneOf = (types) => U().shuffle(types);
      const played = (sid) => !!(st.items || {})["T1:" + sid];
      const master = (out, from) => out.slice(from).forEach((id) => { if (id.startsWith("T1:")) modes[id] = "meester"; });

      // 1. Behandelde tekst: one class text; questions on it, a word in it, and one sentence to translate.
      const tekst = [];
      const group = U().pick(EXAM_TEXTS);
      const tq = group.texts.flatMap((t) => keys("T19", { text: t })).filter((k) => !/\|s\|/.test(k));
      const kind = (k) => { const [tid, n] = k.split("|"); return VL.texts.find((t) => t.id === tid).questions[+n].kind; };
      draw(tekst, "T19", tq.filter((k) => ["mc", "word"].includes(kind(k))), 2);
      if (!draw(tekst, "T19", tq.filter((k) => ["case", "det"].includes(kind(k))), 1)) draw(tekst, "T12", keys("T12", { texts: group.texts }), 1);
      draw(tekst, "T1", keys("T1", { texts: group.texts }), 1);
      master(tekst, 0);
      draw(tekst, "T19", tq, 4 - tekst.length);

      // 2. Cultuur: two chapters, one question each.
      const cultuur = [];
      const chapters = U().shuffle(EXAM_CULTURE.filter((_, c) => c < 2 || st.settings.caput3));
      chapters.slice(0, 2).forEach((topics) => draw(cultuur, "T20", keys("T20", { topics }), 1));

      // 3. Woordenlijst en grammatica: five word questions and five grammar questions.
      const taal = [];
      const slot = (types, opts) => { for (const t of oneOf(types)) if (draw(taal, t, keys(t, opts), 1)) return true; return false; };
      slot(["T2"]); slot(["T3"]); slot(["T4"]); slot(["T21", "T5"]);
      // A short loose sentence with the words in it, as on her vocabulary tests.
      draw(taal, "T1", keys("T1"), 1, (sid) => ["toets", "G"].includes(String((VL.bank.get(sid) || {}).src).replace(/[\d.-]+.*$/, "")));
      slot(["T12"]); slot(["T8"]); slot(["T15"]); slot(["T9", "T10"]); slot(["T22", "T14", "T7", "T11"]);
      for (const t of oneOf(["T12", "T8", "T3", "T4", "T10", "T2"])) { if (taal.length >= 10) break; draw(taal, t, keys(t), 1); }

      // 4. Niet-behandelde tekst: a question on a passage she did not study, a pronoun to resolve, and two
      // sentences to translate (Meester), from sentences she has not played yet when there are any.
      const nieuw = [];
      draw(nieuw, "T19", keys("T19", { text: "t4" }).filter((k) => !/\|s\|/.test(k)), 1);
      draw(nieuw, "T15", keys("T15").filter((k) => { const m = k.match(/^ref\|([^|]+)\|/); return m && !SEEN_TEXTS.includes((VL.bank.get(m[1]) || {}).text); }), 1);
      const from = nieuw.length;
      draw(nieuw, "T1", keys("T1"), 4 - nieuw.length, (sid) => !played(sid) && !(VL.bank.get(sid) || {}).src);
      master(nieuw, from);

      const lists = { tekst, cultuur, taal, nieuw };
      const parts = EXAM_PARTS.map((p) => Object.assign({}, p, { ids: lists[p.key], note: p.key === "tekst" ? group.name : null }));
      return { ids: parts.flatMap((p) => p.ids), parts, modes };
    });
  }

  VL.lessons = { planNode, compose, ruleItems, arenaMix, bossPlan, exam, EXAM_PARTS, EXAM_TEXTS, LESSON_SIZE, reset() { Object.keys(cache).forEach((k) => delete cache[k]); } };
})(typeof window !== "undefined" ? window : globalThis);
