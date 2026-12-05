// Game layer and adaptivity (SPEC sections 11 and 12): XP, combo, ranks, stars, Vesta's fire,
// denarii, quests, badges, mastery (EMA), the Hydra (Leitner queue) and word boxes.
(function () {
  "use strict";
  const VL = (window.VL = window.VL || {});
  const U = VL.u;
  const S = () => VL.store.state;
  const RULES = Array.from({ length: 12 }, (_, i) => "R" + (i + 1));
  const ALPHA = 0.25;
  const LEITNER = [0, 1, 2, 4, 7];

  const RANKS = [
    ["Tiro", 0], ["Miles", 200], ["Decurio", 600], ["Centurio", 1200], ["Tribunus", 2200], ["Legatus", 3500], ["Consul", 5500], ["Imperator", 8000],
  ];
  function rank(xp) {
    let i = 0;
    while (i + 1 < RANKS.length && xp >= RANKS[i + 1][1]) i++;
    const next = RANKS[i + 1];
    return { name: RANKS[i][0], idx: i, next: next ? next[0] : null, toNext: next ? next[1] - xp : 0, from: RANKS[i][1], to: next ? next[1] : RANKS[i][1] };
  }

  const BADGES = RULES.map((r) => ({ id: "rule-" + r, icon: "🏅", name: `${r}: ${VL.ruleById[r].short}`, desc: `10 keer na elkaar juist op ${r}` })).concat([
    { id: "first-lesson", icon: "🌱", name: "Eerste les", desc: "Je eerste les afgewerkt" },
    { id: "first-gold", icon: "🥇", name: "Eerste gouden knoop", desc: "Een knoop op de kaart is goud" },
    { id: "fire-7", icon: "🔥", name: "Zeven dagen vuur", desc: "Het vuur van Vesta brandt 7 dagen" },
    { id: "words-100", icon: "📚", name: "100 woorden", desc: "100 woorden volledig gekend" },
    { id: "boss-castra", icon: "🐂", name: "Minotaurus verslagen", desc: "Baas van de Castra" },
    { id: "boss-oraculum", icon: "🍏", name: "Discordia verslagen", desc: "Baas van het Oraculum" },
    { id: "boss-troia", icon: "🐍", name: "Scylla verslagen", desc: "De eindbaas" },
    { id: "boss-itinera", icon: "👁️", name: "Cycloop verslagen", desc: "Baas van Itinera" },
    { id: "exam-14", icon: "🎓", name: "Proefexamen 14/20", desc: "14 of meer op een proefexamen" },
    { id: "oracle", icon: "🔮", name: "Orakel", desc: "Het orakel van de dag foutloos" },
  ]);

  const SHOP = [
    { id: "freeze", icon: "🕯️", name: "Vestaalse", desc: "Houdt je vuur een dag brandend als je een dag mist.", price: 30, kind: "freeze" },
    { id: "helm", icon: "⛑️", name: "Helm voor Lupa", desc: "Een Romeinse helm met pluim.", price: 50, kind: "hat" },
    { id: "laurier", icon: "🌿", name: "Lauwerkrans", desc: "Voor een overwinnaar.", price: 40, kind: "hat" },
    { id: "toga", icon: "🥼", name: "Toga", desc: "Lupa als senator.", price: 60, kind: "outfit" },
    { id: "sjaal", icon: "🧣", name: "Rode sjaal", desc: "Warm in het kamp.", price: 30, kind: "outfit" },
    { id: "skin-nacht", icon: "🌙", name: "Kaart: nacht", desc: "Een donkere kaart.", price: 80, kind: "skin" },
    { id: "skin-marmer", icon: "🏛️", name: "Kaart: marmer", desc: "Wit marmer.", price: 80, kind: "skin" },
  ];

  // ---------------------------------------------------------------------------
  // Mastery, Hydra, words
  // ---------------------------------------------------------------------------
  function ema(map, key, x) {
    const v = map[key] == null ? 0 : map[key];
    map[key] = Math.round((v + ALPHA * (x * 100 - v)) * 10) / 10;
  }
  const mastery = (kind, key) => (S().mastery[kind][key] == null ? 0 : S().mastery[kind][key]);
  function weakestRules(n) {
    const seen = RULES.filter((r) => S().mastery.rules[r] != null);
    const pool = seen.length >= 3 ? seen : RULES;
    const day = U.today();
    return pool.slice().sort((a, b) => mastery("rules", a) - mastery("rules", b) || U.hash(day + a) - U.hash(day + b)).slice(0, n);
  }
  function hydraAdd(item, res) {
    const h = S().hydra;
    const rule = (res.rules && res.rules[0]) || (item.rules && item.rules[0]) || "overig";
    const prev = h[item.id];
    h[item.id] = { box: 0, due: U.today(), rule, added: prev ? prev.added : U.today(), misses: (prev ? prev.misses : 0) + 1 };
  }
  function hydraReview(id, firstTry) {
    const h = S().hydra;
    const e = h[id];
    if (!e) return null;
    if (firstTry) {
      e.box++;
      if (e.box >= LEITNER.length) {
        delete h[id];
        if (!Object.values(h).some((x) => x.rule === e.rule)) { S().hydraCut = S().hydraCut || {}; S().hydraCut[e.rule] = U.today(); return "cut"; }
        return "done";
      }
      e.due = U.addDays(U.today(), LEITNER[e.box]);
    } else { e.box = 0; e.due = U.today(); e.misses++; }
    return "kept";
  }
  const hydraDue = () => Object.entries(S().hydra).filter(([, e]) => e.due <= U.today()).sort((a, b) => a[1].due.localeCompare(b[1].due)).map(([id]) => id);
  function hydraHeads() {
    const counts = {};
    Object.values(S().hydra).forEach((e) => { counts[e.rule] = (counts[e.rule] || 0) + 1; });
    return counts;
  }
  function wordUpdate(id, firstTry) {
    const w = S().words;
    const e = w[id] || { box: 0, due: U.today(), mastered: false, seen: 0 };
    e.seen++;
    // SPEC: a word is mastered when it keeps being right, not after one lucky answer: box 3 or higher
    // (three right first tries in a row); a mistake takes it back.
    if (firstTry) e.box = Math.min(4, e.box + 1);
    else e.box = 0;
    e.mastered = e.box >= 3;
    e.due = U.addDays(U.today(), LEITNER[e.box]);
    w[id] = e;
  }
  const wordsMastered = () => Object.values(S().words).filter((w) => w.box >= 3).length;

  // ---------------------------------------------------------------------------
  // Recording an answered item
  // ---------------------------------------------------------------------------
  let lastActive = Date.now();
  function tickMinutes() {
    const now = Date.now();
    const d = Math.min(now - lastActive, 120000);
    lastActive = now;
    const day = U.today();
    S().minutes[day] = Math.round(((S().minutes[day] || 0) + d / 60000) * 100) / 100;
  }

  // ctx: { repeat, hydra } ; returns { xp, combo, badges, hydra }
  function recordItem(item, res, ctx) {
    ctx = ctx || {};
    const st = S();
    tickMinutes();
    const out = { xp: 0, combo: st.stats.combo, badges: [], hydra: null };
    st.stats.answers++;
    if (res.firstTry) { st.stats.firstTry++; st.stats.combo++; st.stats.bestCombo = Math.max(st.stats.bestCombo, st.stats.combo); } else st.stats.combo = 0;
    const mult = st.stats.combo >= 10 ? 2 : st.stats.combo >= 5 ? 1.5 : 1;
    out.xp = Math.round((res.firstTry ? 10 : 5) * (res.firstTry ? mult : 1));
    out.combo = st.stats.combo;
    out.mult = mult;
    st.xp += out.xp;
    if (ctx.repeat) return out;
    const it = (st.items[item.id] = st.items[item.id] || { seen: 0, wrong: 0, last: null });
    it.seen++;
    if (!res.firstTry) it.wrong++;
    it.last = U.today();
    // mastery per rule and topic (first answer only)
    const trained = U.uniq((res.trained || item.rules || []).concat(res.rules || []));
    trained.forEach((r) => {
      if (!/^R\d+$/.test(r)) return;
      const ok = !(res.rules || []).includes(r) ? 1 : 0;
      ema(st.mastery.rules, r, ok);
      st.ruleRun[r] = ok ? (st.ruleRun[r] || 0) + 1 : 0;
      if (st.ruleRun[r] >= 10 && !st.badges["rule-" + r]) { st.badges["rule-" + r] = U.today(); out.badges.push("rule-" + r); }
      questProgress(r, ok);
    });
    U.uniq(res.topics || item.topics || []).forEach((t) => ema(st.mastery.topics, t, res.firstTry ? 1 : 0));
    // hydra
    if (st.hydra[item.id]) out.hydra = hydraReview(item.id, res.firstTry);
    else if (!res.firstTry) hydraAdd(item, res);
    // words
    if (item.word) wordUpdate(item.word, res.firstTry);
    if (wordsMastered() >= 100 && !st.badges["words-100"]) { st.badges["words-100"] = U.today(); out.badges.push("words-100"); }
    if (item.type === "T1" && res.firstTry) st.stats.sentencesClean++;
    VL.store.save();
    return out;
  }

  // ---------------------------------------------------------------------------
  // Lessons, stars, streak, gold nodes
  // ---------------------------------------------------------------------------
  function stars(acc) { return acc >= 1 ? 3 : acc >= 0.85 ? 2 : acc >= 0.7 ? 1 : 0; }
  function nodeStatus(node) {
    const keys = node.rules.map((r) => ["rules", r]).concat((node.topics || []).map((t) => ["topics", t]));
    const vals = keys.map(([k, x]) => (S().mastery[k][x] == null ? null : S().mastery[k][x]));
    const known = vals.filter((v) => v != null);
    const avg = known.length ? known.reduce((a, b) => a + b, 0) / keys.length : 0;
    const L = S().lessons[node.id] || {};
    const done = Object.keys(L).filter((k) => L[k].done).length;
    const starSum = Object.values(L).reduce((a, x) => a + (x.best || 0), 0);
    // Gold: every rule of the node at 85 or more, or all four lessons with three stars (some rules
    // come up only a few times per lesson, so their average cannot reach 85 in four lessons).
    const allStars = [0, 1, 2, 3].every((k) => L[k] && L[k].best === 3);
    const gold = keys.length > 0 && (vals.every((v) => v != null && v >= 85) || allStars);
    return { avg: Math.round(avg), done, starSum, gold };
  }
  function streakOnLesson() {
    const st = S().streak;
    const today = U.today();
    if (st.last === today) return false;
    st.count = st.last === U.addDays(today, -1) ? st.count + 1 : Math.max(1, st.count && st.last === today ? st.count : 1);
    st.last = today;
    st.best = Math.max(st.best || 0, st.count);
    return true;
  }
  function streakCheck() {
    const st = S().streak;
    if (!st.last) return;
    const gap = U.daysBetween(st.last, U.today());
    if (gap <= 1) return;
    const missed = gap - 1;
    if (st.freezes >= missed) { st.freezes -= missed; st.last = U.addDays(U.today(), -1); VL.store.save(); return { frozen: missed }; }
    st.count = 0;
    VL.store.save();
    return { out: true };
  }
  // summary: { nodeId, k, total, firstTry, kind }
  function finishLesson(sum) {
    const st = S();
    const acc = sum.total ? sum.firstTry / sum.total : 0;
    const out = { stars: stars(acc), acc, bonus: 0, denarii: 0, badges: [], rankUp: null };
    const before = rank(st.xp - (sum.xpGained || 0));
    if (acc === 1 && sum.total >= 5) { out.bonus = 25; st.xp += 25; }
    out.denarii = 5 + out.stars * 5;
    st.denarii += out.denarii;
    st.stats.lessons++;
    if (sum.nodeId) {
      const L = (st.lessons[sum.nodeId] = st.lessons[sum.nodeId] || {});
      const rec = (L[sum.k] = L[sum.k] || { best: 0, done: false });
      rec.done = true;
      rec.best = Math.max(rec.best, out.stars);
      rec.last = U.today();
      const node = VL.curriculum.byId[sum.nodeId];
      if (node && nodeStatus(node).gold && !st.badges["first-gold"]) { st.badges["first-gold"] = U.today(); out.badges.push("first-gold"); }
    }
    if (!st.badges["first-lesson"]) { st.badges["first-lesson"] = U.today(); out.badges.push("first-lesson"); }
    out.fireLit = streakOnLesson();
    if (st.streak.count >= 7 && !st.badges["fire-7"]) { st.badges["fire-7"] = U.today(); out.badges.push("fire-7"); }
    const after = rank(st.xp);
    if (after.idx > before.idx) out.rankUp = after.name;
    questLesson(out.stars);
    VL.store.save(true);
    return out;
  }
  const lessonsToday = () => Object.values(S().lessons).reduce((n, L) => n + Object.values(L).filter((x) => x.last === U.today()).length, 0);

  // ---------------------------------------------------------------------------
  // Daily quests and the Oracle of the day
  // ---------------------------------------------------------------------------
  function ensureQuests() {
    const q = S().quests;
    if (q.day === U.today()) return q;
    q.day = U.today();
    q.list = weakestRules(3).map((r) => ({ id: "q-" + r, rule: r, target: 5, progress: 0, reward: 15, done: false,
      text: `Maak 5 oefeningen zonder fout op ${r} (${VL.ruleById[r].short})` }));
    const unseen = VL.bank.active().filter((s) => !s.text && !S().items["T1:" + s.id]);
    const pool = unseen.length ? unseen : VL.bank.active().filter((s) => !s.text);
    q.oracle = { sid: pool[U.hash(U.today()) % pool.length].id, done: false };
    VL.store.save();
    return q;
  }
  function questProgress(rule, ok) {
    const q = S().quests;
    if (q.day !== U.today()) return;
    q.list.forEach((x) => {
      if (x.done || x.rule !== rule || !ok) return;
      x.progress++;
      if (x.progress >= x.target) { x.done = true; S().denarii += x.reward; S().xp += 20; if (VL.ui) VL.ui.toast(`Dagopdracht klaar! +${x.reward} denarii`); }
    });
  }
  function questLesson() { /* lesson-level quests could be added here */ }

  // ---------------------------------------------------------------------------
  // Shop
  // ---------------------------------------------------------------------------
  function buy(id) {
    const st = S();
    const it = SHOP.find((x) => x.id === id);
    if (!it || st.denarii < it.price) return false;
    if (it.kind !== "freeze" && st.inv.owned.includes(id)) return false;
    st.denarii -= it.price;
    if (it.kind === "freeze") st.streak.freezes++;
    else st.inv.owned.push(id);
    VL.store.save(true);
    return true;
  }
  function equip(id) {
    const st = S();
    const it = SHOP.find((x) => x.id === id);
    if (!it || !st.inv.owned.includes(id)) return;
    const slot = it.kind;
    st.inv.equip[slot] = st.inv.equip[slot] === id ? null : id;
    VL.store.save(true);
    applySkin();
  }
  function applySkin() {
    const skin = S().inv.equip.skin;
    document.body.dataset.skin = skin ? skin.replace("skin-", "") : "";
    document.body.classList.toggle("ll", !skin); // the standard look is the start page's looseleaf; shop skins replace it
  }

  function onStart() {
    const r = streakCheck();
    if (S().profile) ensureQuests();
    applySkin();
    if (r && r.frozen) setTimeout(() => VL.ui.toast(`Je Vestaalse hield het vuur brandend (${r.frozen} dag).`), 600);
  }
  const daysToExam = () => (S().profile && S().profile.examDate ? U.daysBetween(U.today(), S().profile.examDate) : null);

  VL.game = {
    RANKS, BADGES, SHOP, RULES, rank, mastery, weakestRules, hydraDue, hydraHeads, hydraReview, wordsMastered, recordItem, finishLesson,
    nodeStatus, stars, ensureQuests, buy, equip, applySkin, onStart, tickMinutes, daysToExam, lessonsToday, streakCheck,
  };
})();
