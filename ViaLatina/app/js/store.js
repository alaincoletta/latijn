// Persistence: one versioned localStorage key, plus JSON export and import.
(function () {
  "use strict";
  const VL = (window.VL = window.VL || {});
  const KEY = "vialatina";
  const VERSION = 1;

  function fresh() {
    return {
      v: VERSION,
      profile: null, // { name, examDate, created }
      settings: { macrons: false, sound: true, caput3: true },
      xp: 0,
      denarii: 0,
      streak: { count: 0, last: null, freezes: 0, best: 0 },
      lessons: {}, // nodeId -> { "0": {stars, best, done} ... }
      mastery: { rules: {}, topics: {} }, // id -> 0..100
      hydra: {}, // itemId -> { box, due, rule, added, misses }
      words: {}, // lexicon id -> { box, due, mastered, seen }
      scaffold: {}, // rule key -> { stap, snel }
      ruleRun: {}, // R1 -> current run of correct answers
      badges: {}, // badge id -> date
      quests: { day: null, list: [], oracle: null },
      minutes: {}, // day -> minutes
      flags: [], // { id, item, note, date }
      items: {}, // itemId -> { seen, wrong, last }
      inv: { owned: [], equip: {} },
      exams: [], // { date, score, perRule }
      stats: { answers: 0, firstTry: 0, combo: 0, bestCombo: 0, lessons: 0, sentencesClean: 0 },
    };
  }

  function merge(base, saved) {
    if (!saved || typeof saved !== "object") return base;
    for (const k of Object.keys(base)) {
      if (!(k in saved)) continue;
      const b = base[k], s = saved[k];
      if (b && typeof b === "object" && !Array.isArray(b) && s && typeof s === "object" && !Array.isArray(s)) base[k] = Object.assign(b, s);
      else base[k] = s;
    }
    return base;
  }

  function migrate(saved) {
    if (!saved || typeof saved !== "object") return fresh();
    // v1 is the first version; later versions add their steps here.
    return merge(fresh(), saved);
  }

  let timer = null;
  const store = {
    KEY, VERSION,
    state: fresh(),
    load() {
      try {
        const raw = localStorage.getItem(KEY);
        store.state = raw ? migrate(JSON.parse(raw)) : fresh();
      } catch (e) {
        store.state = fresh();
      }
      return store.state;
    },
    save(now) {
      clearTimeout(timer);
      const write = () => { try { localStorage.setItem(KEY, JSON.stringify(store.state)); } catch (e) { /* storage full or blocked */ } };
      if (now) write(); else timer = setTimeout(write, 150);
      if (VL.app && VL.app.refresh) VL.app.refresh();
    },
    reset() { store.state = fresh(); store.save(true); },
    exportJson() { return JSON.stringify({ app: "Via Latina", exported: new Date().toISOString(), state: store.state }, null, 1); },
    download() {
      const blob = new Blob([store.exportJson()], { type: "application/json" });
      const a = document.createElement("a");
      const name = (store.state.profile && store.state.profile.name || "voortgang").toLowerCase().replace(/[^a-z0-9]+/g, "-");
      a.href = URL.createObjectURL(blob);
      a.download = `via-latina-${name}-${VL.u.today()}.json`;
      document.body.append(a);
      a.click();
      setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    },
    importJson(text) {
      const data = JSON.parse(text);
      const st = data && data.state ? data.state : data;
      if (!st || typeof st !== "object" || !("xp" in st) || !("settings" in st)) throw new Error("Dit is geen Via Latina-bestand.");
      store.state = migrate(st);
      store.save(true);
      return store.state;
    },
  };
  VL.store = store;
})();
