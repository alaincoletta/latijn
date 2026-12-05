// Curriculum map (SPEC section 10). Every node is open; the order is only a suggestion.
// mix: [type, items per lesson, filter options]. A lesson has about 12 items.
window.VL = window.VL || {};
(function () {
  // Word nodes only get the exercise types that have words to ask in that section:
  // T4 needs nouns, T3 stamtijden (from Caput 2), T21 derivations, T16 the stamtijden pairs (Caput 2+).
  const inSec = (sec, f) => (window.VL.lexicon || []).some((e) => e.sec === sec && f(e));
  const words = (sec, extra) => ({
    kind: "words", secs: [sec], topics: ["sec" + sec],
    mix: [["T2", 4, { secs: [sec] }],
      inSec(sec, (e) => e.pos === "subst" && e.gen) ? ["T4", 2, { secs: [sec] }] : ["T2", 2, { secs: [sec] }],
      inSec(sec, (e) => e.pos === "ww" && e.stamt && e.perf) ? ["T3", 2, { secs: [sec] }]
        : inSec(sec, (e) => ["subst", "adj", "ww"].includes(e.pos)) ? ["T5", 2, { secs: [sec] }] : ["T2", 2, { secs: [sec] }],
      inSec(sec, (e) => e.afl) ? ["T21", 1, { secs: [sec] }] : null,
      parseInt(sec, 10) >= 2 ? ["T16", 1] : null,
      ["T1", 3, { secs: [sec], withTexts: false }]].filter(Boolean).concat(extra || []),
  });
  const tense = (tijd, topic) => ({
    kind: "grammar", topics: [topic],
    mix: [["T8", 3, { tijd }], ["T9", 2, { tijd }], ["T10", 3, { tijd }], ["T1", 4, { topics: [topic] }]],
  });
  const N = (id, region, name, def) => Object.assign({ id, region, name, rules: [], topics: [] }, def);

  const nodes = [
    // ---- Castra (basis) ----
    N("c-k1", "castra", "1e klasse", { kind: "grammar", topics: ["klasse1"], rules: ["R1"], icon: "🌹",
      mix: [["T7", 2, { klasse: 1, single: true }], ["T4", 2, { klasse: 1 }], ["T6", 2, { klasse: 1 }], ["T5", 2, { klasse: 1, pos: "subst" }], ["T12", 2, { klasse: 1 }], ["T1", 2, { klasse: 1 }]] }),
    N("c-k2", "castra", "2e klasse", { kind: "grammar", topics: ["klasse2"], rules: ["R6"], icon: "👑",
      mix: [["T7", 2, { klasse: 2, single: true }], ["T4", 2, { klasse: 2 }], ["T6", 2, { klasse: 2 }], ["T5", 2, { klasse: 2, pos: "subst" }], ["T12", 2, { klasse: 2 }], ["T1", 2, { klasse: 2 }]] }),
    N("c-k3", "castra", "3e klasse", { kind: "grammar", topics: ["klasse3"], rules: [], icon: "🍎",
      mix: [["T7", 2, { klasse: 3, single: true }], ["T4", 2, { klasse: 3 }], ["T6", 2, { klasse: 3 }], ["T5", 2, { klasse: 3, pos: "subst" }], ["T12", 2, { klasse: 3 }], ["T1", 2, { klasse: 3 }]] }),
    N("c-adj", "castra", "Adjectieven en congruentie", { kind: "grammar", topics: ["congruentie"], rules: ["R2"], icon: "🔗",
      mix: [["T7", 3, { pair: true }], ["T1", 5, { rules: ["R2"] }], ["T2", 2, { pos: "adj" }], ["T5", 2, { pos: "adj" }]] }),
    N("c-fn", "castra", "Functies van de naamvallen", { kind: "grammar", topics: ["functies"], rules: ["R1", "R6", "R7", "R8"], icon: "🧭",
      mix: [["T13", 2], ["T12", 6], ["T1", 4, { rules: ["R6", "R7", "R8"] }]] }),
    N("c-vz", "castra", "Voorzetsels", { kind: "grammar", topics: ["voorzetsels"], rules: ["R5"], icon: "➡️",
      mix: [["T14", 4], ["T17", 4], ["T1", 4, { rules: ["R5"] }]] }),
    N("c-genus", "castra", "Genus: m., v. of o.?", { kind: "grammar", topics: ["genus"], rules: ["R2"], icon: "🎭",
      mix: [["T23", 6], ["T4", 6]] }),
    N("c-theorie", "castra", "Theorie uit je grammatica", { kind: "grammar", topics: ["theorie"], rules: [], icon: "📖",
      mix: [["T20", 12, { topic: "grammatica" }]] }),
    N("c-boss", "castra", "Baas: de Minotaurus", { kind: "boss", boss: { monster: "Minotaurus", icon: "🐂", sentences: { texts: null, src: "toets" } }, rules: ["R1", "R3", "R4"] }),

    // ---- Oraculum (Caput 1) ----
    N("o-w10", "oraculum", "Woorden 1.0", words("1.0")),
    N("o-w12", "oraculum", "Woorden 1.2", words("1.2")),
    N("o-w14", "oraculum", "Woorden 1.4", words("1.4")),
    N("o-w15", "oraculum", "Woorden 1.5", words("1.5", [["T14", 3], ["T17", 2]])),
    N("o-w16", "oraculum", "Woorden 1.6", words("1.6")),
    N("o-w17", "oraculum", "Woorden 1.7", words("1.7")),
    N("o-vnw", "oraculum", "Voornaamwoorden (70-89)", { kind: "grammar", topics: ["voornaamwoorden"], rules: ["R11", "R12"], icon: "👉",
      mix: [["T15", 5], ["T2", 3, { nrMin: 70, nrMax: 89 }], ["T1", 4, { topics: ["voornaamwoorden"] }]] }),
    N("o-sig", "oraculum", "Bijwoorden en voegwoorden (98-135)", { kind: "grammar", topics: ["signaalwoorden"], rules: ["R12"], icon: "🔔",
      mix: [["T18", 6, { nrMin: 98, nrMax: 135 }], ["T2", 3, { nrMin: 98, nrMax: 135 }], ["T1", 3, { rules: ["R12"] }]] }),
    N("o-praes", "oraculum", "Praesens", Object.assign(tense("praes", "praes"), { rules: ["R3"], icon: "⏺️" })),
    N("o-imperf", "oraculum", "Imperfectum", Object.assign(tense("imperf", "imperf"), { rules: ["R3", "R10"], icon: "⏪" })),
    N("o-fs", "oraculum", "Futurum simplex", Object.assign(tense("fs", "fs"), { rules: ["R10"], icon: "⏩" })),
    N("o-pass", "oraculum", "Passief", { kind: "grammar", topics: ["passief"], rules: ["R8"], icon: "🔄",
      mix: [["T8", 3, { vox: "passief" }], ["T10", 3, { vox: "passief" }], ["T9", 2, { vox: "passief" }], ["T1", 4, { topics: ["passief"] }]] }),
    N("o-esse", "oraculum", "Esse en posse", { kind: "grammar", topics: ["esse-posse"], rules: ["R10", "R12"], icon: "🏺",
      mix: [["T8", 4, { ids: ["esse", "posse"], noPerf: true }], ["T10", 4, { ids: ["esse", "posse"], noPerf: true }], ["T1", 4, { topics: ["esse-posse"] }]] }),
    N("o-tekst", "oraculum", "Tekst: De Paride", { kind: "text", topics: ["t1", "t1b"], rules: ["R11"], icon: "📜",
      mix: [["T19", 8, { texts: ["t1", "t1b"] }], ["T12", 2, { texts: ["t1", "t1b"] }], ["T1", 2, { texts: ["t1", "t1b"] }]] }),
    N("o-cult", "oraculum", "Cultuur: voorspellen", { kind: "culture", topics: ["cultuur-voorspellen"], icon: "🦅",
      mix: [["T20", 12, { topic: "voorspellen" }]] }),
    N("o-boss", "oraculum", "Baas: Discordia", { kind: "boss", boss: { monster: "Discordia", icon: "🍏", text: "t2" }, rules: ["R8", "R10"] }),

    // ---- Troia (Caput 2) ----
    N("t-w20", "troia", "Woorden 2.0", words("2.0")),
    N("t-w21", "troia", "Woorden 2.1", words("2.1")),
    N("t-w22", "troia", "Woorden 2.2", words("2.2")),
    N("t-w23", "troia", "Woorden 2.3", words("2.3")),
    N("t-w24", "troia", "Woorden 2.4", words("2.4")),
    N("t-w27", "troia", "Woorden 2.7", words("2.7")),
    N("t-w210", "troia", "Woorden 2.10", words("2.10")),
    N("t-stam", "troia", "Stamtijden", { kind: "grammar", topics: ["stamtijden"], rules: ["R9"], icon: "🏛️",
      mix: [["T3", 8], ["T16", 2], ["T2", 2, { pos: "ww", nrMin: 194 }]] }),
    N("t-perf", "troia", "Perfectum", { kind: "grammar", topics: ["perf"], rules: ["R9"], icon: "✅",
      mix: [["T8", 3, { tijd: "perf" }], ["T10", 3, { tijd: "perf" }], ["T9", 2, { tijd: "perf" }], ["T1", 4, { rules: ["R9"] }]] }),
    N("t-vm", "troia", "Verhalend of mededelend", { kind: "grammar", topics: ["verhalend-mededelend"], rules: ["R9"], icon: "🗣️",
      mix: [["T22", 8], ["T1", 4, { rules: ["R9"] }]] }),
    N("t-refl", "troia", "Reflexief en niet-reflexief", { kind: "grammar", topics: ["reflexief"], rules: ["R11"], icon: "🪞",
      mix: [["T15", 8], ["T1", 4, { rules: ["R11"] }]] }),
    N("t-pref", "troia", "Voorvoegsels com-, pro-, re-", { kind: "words", topics: ["sec2.4"], icon: "🧩",
      mix: [["T2", 4, { nrMin: 298, nrMax: 307 }], ["T3", 3, { nrMin: 298, nrMax: 307 }], ["T21", 1, { nrMin: 298, nrMax: 307 }], ["T16", 2], ["T1", 2, { secs: ["2.4"] }]] }),
    N("t-visvir", "troia", "Vis en vir", { kind: "grammar", topics: ["vis-vir"], icon: "💪",
      mix: [["T7", 2, { ids: ["vis", "vir"], single: true }], ["T5", 4, { ids: ["vis", "vir"] }], ["T16", 2], ["T12", 2, { lemmas: ["vis", "vir"] }], ["T1", 2, { topics: ["vis-vir"] }]] }),
    N("t-tekst", "troia", "Tekst: De equo Troiano", { kind: "text", topics: ["t3"], rules: ["R9"], icon: "🐴",
      mix: [["T19", 6, { texts: ["t3"] }], ["T11", 1, { only: "t3" }], ["T22", 2], ["T12", 1, { texts: ["t3"] }], ["T1", 2, { texts: ["t3"] }]] }),
    N("t-cult", "troia", "Cultuur: Troje", { kind: "culture", topics: ["cultuur-paris", "cultuur-troje", "cultuur-echt-troje"], icon: "🏺",
      mix: [["T20", 12, { topics: ["paris", "troje", "echt-troje"] }]] }),
    N("t-boss", "troia", "Eindbaas: Scylla", { kind: "boss", boss: { monster: "Scylla", icon: "🐍", text: "t4", final: true }, rules: ["R11", "R7", "R9"] }),

    // ---- Itinera (Caput 3) ----
    N("i-w32", "itinera", "Woorden 3.2", words("3.2")),
    N("i-w33", "itinera", "Woorden 3.3", words("3.3")),
    N("i-suf", "itinera", "Achtervoegsels -tor, -or, -ium", { kind: "words", topics: ["sec3.2"], icon: "🏗️",
      mix: [["T2", 5, { secs: ["3.2"], kader: true }], ["T21", 3, { secs: ["3.2"], kader: true }], ["T4", 3, { secs: ["3.2"], kader: true }], ["T1", 1, { secs: ["3.2"] }]] }),
    N("i-cult", "itinera", "Cultuur: reizen", { kind: "culture", topics: ["cultuur-reizen"], icon: "🗺️",
      mix: [["T20", 12, { topic: "reizen" }]] }),
    N("i-boss", "itinera", "Baas: de Cycloop", { kind: "boss", boss: { monster: "Cycloop", icon: "👁️", sentences: { cap: 3 } }, rules: ["R2", "R9"] }),
  ];

  // Oraculum is Caput 1 and Troia Caput 2: their exercises never reach for later words, tenses or sentences.
  const CAP = { oraculum: 1, troia: 2 };
  nodes.forEach((n) => (n.mix || []).forEach((m) => {
    if (!CAP[n.region] || n.kind === "text" || n.id === "o-esse") return; // esse and posse are listed in 2.0
    m[2] = Object.assign({ maxCap: CAP[n.region] }, m[2] || {});
  }));

  window.VL.curriculum = {
    regions: [
      { id: "castra", name: "Castra", sub: "de basis", icon: "⛺" },
      { id: "oraculum", name: "Oraculum", sub: "Caput 1", icon: "🔮" },
      { id: "troia", name: "Troia", sub: "Caput 2", icon: "🐴" },
      { id: "itinera", name: "Itinera", sub: "Caput 3", icon: "🧭", optional: true },
    ],
    nodes,
    byId: Object.fromEntries(nodes.map((n) => [n.id, n])),
  };
})();
