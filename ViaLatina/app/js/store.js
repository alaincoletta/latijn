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
      exams: [], // { date, score, total, perRule, parts: [{ key, title, n, ok }], passed }
      stats: { answers: 0, firstTry: 0, combo: 0, bestCombo: 0, lessons: 0, sentencesClean: 0, flashReviews: 0 },
      flash: {}, // Overhoor: lexicon id -> { step, due, right, wrong, last } (js/flash.js)
      flashDay: { day: null, new: 0, extra: 0 }, // new flashcards seen today
      flashDeck: { kind: "", cap: "" },
      marks: {}, // Studeren: section key -> { m: "ok" | "q", at, note } (js/studie.js)
      backup: { at: null, answers: 0 }, // last export: when, and stats.answers at that moment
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
    // Everything practised: exercise answers plus flashcards turned over.
    progress(st) { st = st || store.state; const s = st.stats || {}; return (s.answers || 0) + (s.flashReviews || 0) + (s.marks || 0); },
    // True when something was practised since the last export.
    unsaved() { return store.progress() > ((store.state.backup && store.state.backup.answers) || 0); },
    markSaved() {
      store.state.backup = { at: new Date().toISOString(), answers: store.progress() };
      store.save(true);
      if (VL.sound && VL.sound.event) VL.sound.event("saved");
    },
    // Saves the back-up file. Resolves true when saved, false when the user cancelled.
    // iPhone and iPad get the share sheet ("Bewaar in Bestanden"): a plain download does not
    // work there when the app runs from the home screen.
    download() {
      const json = store.exportJson();
      const name = (store.state.profile && store.state.profile.name || "voortgang").toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const fileName = `via-latina-${name}-${VL.u.today()}.json`;
      const viaLink = () => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
        a.download = fileName;
        document.body.append(a);
        a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
        store.markSaved();
        return true;
      };
      const nav = typeof navigator !== "undefined" ? navigator : {};
      const ios = /iPad|iPhone|iPod/.test(nav.userAgent || "") || (/Macintosh/.test(nav.userAgent || "") && nav.maxTouchPoints > 1);
      if (ios && nav.canShare && typeof File !== "undefined") {
        const file = new File([json], fileName, { type: "application/json" });
        if (nav.canShare({ files: [file] })) {
          return nav.share({ files: [file], title: "Via Latina back-up" })
            .then(() => { store.markSaved(); return true; })
            .catch((e) => (e && e.name === "AbortError" ? false : viaLink()));
        }
      }
      return Promise.resolve(viaLink());
    },
    // Reads a back-up file without applying it: { state, exported }. Throws on a file that is not ours.
    peek(text) {
      const data = JSON.parse(text);
      const st = data && data.state ? data.state : data;
      if (!st || typeof st !== "object" || !("xp" in st) || !("settings" in st)) throw new Error("Dit is geen Via Latina-bestand.");
      return { state: migrate(st), exported: (data && data.exported) || null };
    },
    importJson(text) {
      const data = JSON.parse(text);
      store.state = store.peek(text).state;
      store.state.backup = { at: (data && data.exported) || store.state.backup.at, answers: store.progress() }; // the imported file is the back-up
      store.save(true);
      if (VL.sound && VL.sound.event) VL.sound.event("saved");
      return store.state;
    },
  };
  VL.store = store;
})();
