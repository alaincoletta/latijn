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

  // Proefexamen: 20 items in her test formats.
  function exam(seed) {
    return withSeed("exam" + seed, () => {
      const plan = [["T12", 4], ["T8", 3], ["T3", 2], ["T4", 2], ["T10", 2], ["T15", 2], ["T22", 1], ["T11", 1], ["T1", 3]];
      const ids = [];
      plan.forEach(([type, n]) => {
        let guard = 0;
        while (ids.filter((x) => x.startsWith(type + ":")).length < n && guard++ < 20) {
          const it = VL.ex.gen(type, type === "T1" ? {} : {});
          if (it && !ids.includes(it.id)) ids.push(it.id);
        }
      });
      return ids;
    });
  }

  VL.lessons = { planNode, compose, ruleItems, arenaMix, bossPlan, exam, LESSON_SIZE, reset() { Object.keys(cache).forEach((k) => delete cache[k]); } };
})(typeof window !== "undefined" ? window : globalThis);
