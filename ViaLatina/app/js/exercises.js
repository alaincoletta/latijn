// Exercise framework (frame, widgets, registry) and types T2-T10 (SPEC section 9).
(function () {
  "use strict";
  const VL = (window.VL = window.VL || {});
  const { el, uniq, shuffle, sample, pick, norm } = VL.u;
  const M = VL.morph;
  const TE = VL.teach;
  const D = (mac) => VL.u.la(M.strip(mac), mac);
  const TYPES = {};
  const reg = (id, def) => { TYPES[id] = Object.assign({ id }, def); };

  // ---------------------------------------------------------------------------
  // Lexicon helpers
  // ---------------------------------------------------------------------------
  const LEX = () => VL.lexicon;
  function inScope(e, opts) {
    opts = opts || {};
    if (VL.store.state && !VL.store.state.settings.caput3 && /^3\./.test(e.sec) && !opts.ignoreCaput) return false;
    if (opts.secs && !opts.secs.includes(e.sec)) return false;
    if (opts.maxCap && parseInt(e.sec, 10) > opts.maxCap) return false; // Oraculum nodes: Caput 1 words only
    if (opts.nrMin != null && !(e.nr != null && e.nr >= opts.nrMin)) return false;
    if (opts.nrMax != null && !(e.nr != null && e.nr <= opts.nrMax)) return false;
    if (opts.ids && !opts.ids.includes(e.id)) return false;
    if (opts.klasse && e.pos === "subst" && e.klasse !== opts.klasse) return false;
    if (opts.pos && e.pos !== opts.pos) return false;
    if (opts.kader && !e.kader) return false;
    return true;
  }
  const lexPool = (opts, pred) => LEX().filter((e) => pred(e) && inScope(e, opts));
  function nlStr(e) {
    if (!e || !e.nl) return "";
    if (Array.isArray(e.nl)) return e.nl.join("; ");
    const parts = Object.entries(e.nl);
    if (parts.length === 1) return `${parts[0][1].join("; ")} (+ ${parts[0][0]}.)`;
    return parts.map(([c, v]) => `+ ${c}.: ${v.join("; ")}`).join(" · ");
  }
  // Translations the grammar sheets use next to the word list (IMG_9285-9287).
  const EXTRA_NL = { se: ["zichzelf"], tuus: ["je"], suus: ["zijn eigen", "haar eigen", "hun eigen"] };
  // "zegt hij/zij" -> "zegt hij", "zegt zij"; "a / b" -> "a", "b".
  function slashes(v) {
    if (/\s\/\s/.test(v)) return v.split(/\s\/\s/).flatMap(slashes);
    const m = v.match(/(\S+)\/(\S+)/);
    return m ? [v.replace(m[0], m[1]), v.replace(m[0], m[2])].flatMap(slashes) : [v];
  }
  // Accepted Dutch answers. "zo ... mogelijk" stays whole (norm drops the dots), and only nouns
  // lose their article: alius "een andere" and alter "de andere" must stay apart.
  function nlVariants(e) {
    const raw = (Array.isArray(e.nl) ? e.nl : Object.values(e.nl).flat()).concat(EXTRA_NL[e.la] || []);
    const out = new Set();
    const add = (v) => {
      const n = norm(v);
      if (!n) return;
      out.add(n);
      if (e.pos === "subst") out.add(n.replace(/^(de|het|een) /, ""));
    };
    raw.forEach((m) => m.split(/[;,]/).forEach((p) => {
      const base = p.trim();
      [base, base.replace(/\(([^)]*)\)/g, "$1"), base.replace(/\([^)]*\)/g, "")].forEach((v) => slashes(v).forEach(add));
    }));
    return out;
  }
  function lexLine(e) {
    const nr = e.nr != null ? `#${e.nr}` : `kader ${e.sec}`;
    return `Woordenlijst ${nr}: ${D(e.head || e.mac)} – ${nlStr(e)}${e.note ? `. ${e.note}` : ""}`;
  }
  let groups = null;
  function confusables(la) {
    if (!groups) {
      groups = (VL.seeds.Cstudy || []).map((row) => ({
        line: row[0].replace(/<[^>]+>/g, ""),
        words: row[0].replace(/<[^>]+>/g, "").split("·").map((seg) => M.plain(seg.trim().split(/[\s,(]/)[0].replace(/[←]/g, ""))).filter(Boolean),
        all: M.plain(row[0].replace(/<[^>]+>/g, "")),
      }));
    }
    return groups.filter((g) => g.words.includes(M.plain(la)) || new RegExp(`\\b${M.plain(la)}\\b`).test(g.all));
  }
  function similar(e, n, pred) {
    const conf = new Set(confusables(e.la).flatMap((g) => g.words));
    const cands = LEX().filter((x) => x.id !== e.id && x.la !== e.la && inScope(x) && pred(x) && nlStr(x) !== nlStr(e));
    const scored = cands.map((x) => ({ x, s: (conf.has(x.la) ? 6 : 0) + (x.la.slice(0, 2) === e.la.slice(0, 2) ? 2 : 0) + (x.sec === e.sec ? 1 : 0) + VL.u.rand() * 2 }));
    scored.sort((a, b) => b.s - a.s);
    return scored.slice(0, n).map((z) => z.x);
  }
  const isSmall = (e) => ["bijw", "voegw", "ontk", "vnw", "voorz", "tussenw"].includes(e.pos);

  // ---------------------------------------------------------------------------
  // Frame and widgets
  // ---------------------------------------------------------------------------
  function frame(host, item, api) {
    const T = TYPES[item.type];
    const head = el("div", { class: "ex-head" }, el("span", { class: "ex-type" }, `${item.type} · ${T.name}`), el("span", { class: "grow" }), VL.ui.flagButton(item.id, () => item.desc || item.id));
    const body = el("div", { class: "ex-body" });
    const fb = el("div", { "aria-live": "polite" });
    const primary = el("button", { class: "btn primary", type: "button", disabled: true }, "Controleer");
    const passBtn = VL.ui.passButton(() => f.pass());
    const actions = el("div", { class: "actions" }, passBtn, primary);
    host.append(head, body, fb, actions);
    VL.ui.setPrimary(primary);
    let pfn = null;
    primary.addEventListener("click", () => { if (pfn && !primary.disabled) pfn(); });
    const f = {
      item, body, fb, mistakes: [], ended: false, passes: 0, _qn: 0, _missQ: -1, _missN: 0, _pass: null,
      // Without a main button (multiple choice) the bar holds only "Weet ik niet": it then stays in the
      // page, under the options, instead of floating over them.
      setPrimary(label, fn, enabled) { primary.textContent = label; pfn = fn; primary.disabled = !enabled; primary.classList.toggle("hidden", !fn); actions.classList.toggle("solo", !fn); },
      // A new question starts: "Weet ik niet" is available again.
      _q() { f._qn++; f._pass = null; VL.ex._pass = null; VL.ex._explain = null; passBtn.classList.remove("hidden"); },
      passOff() { passBtn.classList.add("hidden"); },
      // "Weet ik niet": counts as a mistake, then shows the answer in place (the widget solves itself),
      // the reason and a tip. The widget's own continuation waits for "Verder" (see after()).
      pass() {
        if (f.ended || f._pass || f._wait) return;
        if (typeof VL.ex._pass === "function") return VL.ex._pass();
        if (typeof VL.ex._solve !== "function") return;
        let info = {};
        try { info = Object.assign({}, typeof VL.ex._explain === "function" ? VL.ex._explain() : null); } catch (e) { /* the answer still shows */ }
        f.notePass(info.rule);
        f._pass = info;
        VL.ex._solve();
        if (!info.shown) f.showPass(info);
        // The widget did not continue by itself: the question stays open, so the button comes back.
        if (f._pass === info) { f._pass = null; passBtn.classList.remove("hidden"); }
      },
      notePass(rule) { f.mistakes.push(rule || null); f.passes++; f.passOff(); },
      // info: { answer, rule, line, more, tip }
      showPass(info) {
        info.shown = true;
        fb.innerHTML = "";
        fb.append(VL.ui.feedback("pass", { title: VL.ui.PASS_TITLE, answer: info.answer, rule: info.rule, line: info.line, more: info.more && info.more !== info.line ? info.more : null,
          tip: TE.tip(info.tip || item.type) }));
      },
      // Continue after a right answer: at once (finish), after a short pause, or, after a pass, when
      // the student has read the explanation and taps "Verder".
      after(fn, ms) {
        if (!fn) return f.finish();
        if (f._pass) {
          f._pass = null;
          return f.setPrimary("Verder", () => { f.clear(); fn(); }, true);
        }
        f._wait = true; // a right answer is on screen: "Weet ik niet" has nothing to pass
        return setTimeout(() => { f._wait = false; fn(); }, ms);
      },
      miss(rule, line, node, title) {
        f.mistakes.push(rule || null);
        VL.sound.play("bad");
        VL.ui.shake(node);
        // Second miss on the same question: open the most specific reference of the hint.
        if (f._missQ === f._qn) f._missN++; else { f._missQ = f._qn; f._missN = 1; }
        fb.innerHTML = "";
        fb.append(VL.ui.feedback("bad", { title: title || "Nog niet juist.", rule, line, autoOpen: f._missN >= 2 }));
      },
      good(title, line) {
        if (f._pass) return f.showPass(Object.assign(f._pass, { answer: f._pass.answer || VL.ui.answerIn(title), more: f._pass.more || line }));
        VL.sound.play("good"); fb.innerHTML = ""; fb.append(VL.ui.feedback("good", { title: title || "Juist!", line }));
      },
      info(title, line) { fb.innerHTML = ""; fb.append(VL.ui.feedback("info", { title, line })); },
      clear() { fb.innerHTML = ""; },
      stage(title, latin) {
        if (f.ended) return el("div");
        f._q();
        body.innerHTML = "";
        const box = el("div", { class: "stage pop" });
        if (title) box.append(el("p", { class: "question" }, title));
        if (latin) box.append(el("div", { class: "big-lat" }, latin));
        body.append(box);
        return box;
      },
      finish(extra) {
        if (f.ended) return;
        f.ended = true;
        f._pass = null;
        f.passOff();
        VL.ex._solve = null;
        VL.ex._wrong = null;
        VL.ex._pass = null;
        VL.ex._explain = null;
        f.setPrimary("Verder", () => api.done({
          firstTry: f.mistakes.length === 0, rules: uniq(f.mistakes.filter(Boolean)), trained: item.rules || [], topics: item.topics || [],
          word: item.word || null, extra: extra || null, passes: f.passes,
        }), true);
        VL.ui.setOptions([]);
      },
      // Multiple choice. spec: { into, q, lat, options: [{label, value}], correct, wrong(v) -> {rule, line, title}, cols, then,
      //   passRule (the rule of a pass when wrong(v) depends on the chosen option), passLine (the reason
      //   given after a pass, when the line of a wrong answer does not fit), tip (key of TE.TIPS) }
      mc(spec) {
        if (f.ended) return el("div");
        f._q();
        const box = spec.into || f.stage(spec.q, spec.lat);
        if (spec.into && spec.q) box.append(el("p", { class: "question" }, spec.q));
        let locked = false;
        const isRight = (v) => (Array.isArray(spec.correct) ? spec.correct.includes(v) : v === spec.correct);
        const btns = VL.ui.options(box, spec.options, (v, b) => {
          if (locked) return;
          if (isRight(v)) {
            locked = true;
            b.classList.add("right");
            btns.forEach((x) => { x.disabled = true; });
            f.good(spec.rightTitle || "Juist!", spec.rightLine);
            return f.after(spec.then, spec.delay == null ? 700 : spec.delay);
          }
          b.classList.add("wrong");
          b.disabled = true;
          const w = spec.wrong ? spec.wrong(v) : {};
          f.miss(w.rule, w.line, b, w.title);
        }, { cols: spec.cols });
        f.setPrimary("Controleer", null, false);
        VL.ex._explain = () => {
          const right = spec.options.find((o) => isRight(o.value));
          // The reason is the line of a wrong answer; a word without look-alikes has one option only.
          const other = spec.options.find((o) => !isRight(o.value)) || right;
          const w = (spec.wrong && other ? spec.wrong(other.value) : null) || {};
          return { answer: right ? right.label || el("span", { html: right.html || "" }).textContent : null, rule: "passRule" in spec ? spec.passRule : w.rule, line: spec.passLine || w.line, tip: spec.tip };
        };
        VL.ex._solve = () => { const b = btns.find((x) => isRight(x.dataset.v) || isRight(+x.dataset.v)); if (b) b.click(); };
        VL.ex._wrong = () => { const b = btns.find((x) => !x.disabled && !isRight(x.dataset.v) && !isRight(+x.dataset.v)); if (b) b.click(); };
        return btns;
      },
      // Typed answer. spec: { into, q, lat, answers: [..], accept(v) -> bool, placeholder, wrong(v) -> {...}, reveal, then }
      typed(spec) {
        if (f.ended) return el("div");
        f._q();
        const box = spec.into || f.stage(spec.q, spec.lat);
        if (spec.into && spec.q) box.append(el("p", { class: "question" }, spec.q));
        const inp = el("input", { class: "typed", type: "text", autocomplete: "off", autocapitalize: "off", spellcheck: "false", placeholder: spec.placeholder || "Typ je antwoord", "aria-label": spec.q || "antwoord" });
        box.append(inp);
        let tries = 0;
        const ok = (v) => (spec.accept ? spec.accept(v) : (spec.answers || []).some((a) => norm(a) === norm(v)));
        const check = () => { if (check.solved) return;
          const v = inp.value;
          if (!v.trim()) return;
          if (check.solved) return;
          if (ok(v)) {
            check.solved = true;
            inp.classList.remove("wrong"); inp.classList.add("right"); inp.disabled = true;
            f.good("Juist!", spec.rightLine);
            f.setPrimary("Controleer", null, false);
            return f.after(spec.then, 700);
          }
          tries++;
          inp.classList.add("wrong");
          const w = spec.wrong ? spec.wrong(v) : {};
          const reveal = tries >= 2 ? ` Juist is: ${spec.answers[0]}. Typ het over.` : "";
          f.miss(w.rule, (w.line || "") + reveal, inp, w.title);
          inp.select();
        };
        inp.addEventListener("input", () => { inp.classList.remove("wrong"); f.setPrimary("Controleer", check, !!inp.value.trim()); });
        f.setPrimary("Controleer", check, false);
        setTimeout(() => { try { inp.focus({ preventScroll: true }); } catch (e) { /* */ } }, 50);
        VL.ex._explain = () => { const w = (spec.wrong ? spec.wrong("") : null) || {}; return { answer: spec.answers[0], rule: "passRule" in spec ? spec.passRule : w.rule, line: w.line, tip: spec.tip }; };
        VL.ex._solve = () => { inp.value = spec.answers[0]; inp.dispatchEvent(new Event("input")); check(); };
        VL.ex._wrong = () => { inp.value = "qqqq"; inp.dispatchEvent(new Event("input")); check(); };
        return inp;
      },
      // Segmented rows. spec: { into, q, rows: [[key, label, [[value, text]...]]], check(pick) -> {ok, wrongKeys, rule, line}, then,
      //   explain() -> {answer, rule, line} for a pass }
      seg(spec) {
        if (f.ended) return el("div");
        f._q();
        const box = spec.into || f.stage(spec.q, spec.lat);
        const pickd = {};
        const segs = {};
        spec.rows.forEach(([key, lab, opts]) => {
          const row = el("div", { class: "seg", role: "group", "aria-label": lab }, el("span", { class: "lab" }, lab));
          segs[key] = opts.map(([v, txt]) => {
            const b = el("button", { type: "button", "data-v": v }, txt);
            b.addEventListener("click", () => {
              segs[key].forEach((x) => x.classList.remove("sel", "wrong"));
              b.classList.add("sel");
              pickd[key] = v;
              f.setPrimary("Controleer", check, spec.rows.every(([k]) => pickd[k] != null));
            });
            row.append(b);
            return b;
          });
          box.append(row);
        });
        const check = () => { if (check.solved) return;
          const r = spec.check(Object.assign({}, pickd));
          if (r.ok) {
            check.solved = true;
            Object.values(segs).flat().forEach((b) => { if (b.classList.contains("sel")) b.classList.add("right"); b.disabled = true; });
            f.good(r.title || "Juist!", r.line);
            f.setPrimary("Controleer", null, false);
            return f.after(spec.then, 800);
          }
          (r.wrongKeys || Object.keys(segs)).forEach((k) => segs[k].forEach((b) => { if (b.classList.contains("sel")) { b.classList.remove("sel"); b.classList.add("wrong"); } delete pickd[k]; }));
          f.miss(r.rule, r.line, box, r.title || "Kijk nog eens.");
          f.setPrimary("Controleer", check, false);
        };
        f.setPrimary("Controleer", check, false);
        VL.ex._explain = () => {
          if (spec.explain) return spec.explain();
          // The line of a wrong answer: change the first choice and ask the check why it is wrong.
          const want = spec.solution();
          const [k0, , o0] = spec.rows[0];
          const other = o0.map(([v]) => v).find((v) => String(v) !== String(want[k0]));
          const r = spec.check(Object.assign({}, want, { [k0]: other })) || {};
          const words = spec.rows.length <= 4 ? spec.rows.map(([k, , os]) => (os.find(([v]) => String(v) === String(want[k])) || [])[1]).filter(Boolean).join(" · ") : null;
          return { answer: words, rule: r.ok ? (item.rules || [])[0] || null : r.rule || null, line: r.ok ? null : r.line };
        };
        VL.ex._solve = () => {
          const want = spec.solution();
          Object.entries(want).forEach(([k, v]) => { const b = segs[k].find((x) => String(x.dataset.v) === String(v)); if (b) b.click(); });
          check();
        };
        VL.ex._wrong = () => {
          const want = spec.solution();
          const ks = Object.keys(want);
          ks.forEach((k, n) => { const b = segs[k].find((x) => (n === 0 ? String(x.dataset.v) !== String(want[k]) : String(x.dataset.v) === String(want[k]))); if (b) b.click(); });
          check();
        };
      },
    };
    return f;
  }

  // ---------------------------------------------------------------------------
  // Registry API
  // ---------------------------------------------------------------------------
  function make(type, key) {
    const T = TYPES[type];
    if (!T) return null;
    try {
      const it = T.make(key);
      if (!it) return null;
      return Object.assign({ type, key, id: `${type}:${key}`, rules: [], topics: [] }, it);
    } catch (e) { return null; }
  }
  function fromId(id) {
    const i = id.indexOf(":");
    return make(id.slice(0, i), id.slice(i + 1));
  }
  function keys(type, opts) { const T = TYPES[type]; return T && T.keys ? T.keys(opts || {}) : []; }
  function gen(type, opts) {
    const ks = keys(type, opts);
    for (let k = 0; k < 6 && ks.length; k++) {
      const it = make(type, pick(ks, opts && opts.r));
      if (it) return it;
    }
    return null;
  }
  function play(host, item, api) {
    if (item.type === "T1") return VL.ontleding.play(host, { sid: item.key, mode: item.mode }, api);
    const f = frame(host, item, api);
    TYPES[item.type].render(f, item);
    return f;
  }
  function playStandalone(body, type, args) {
    const host = el("div");
    body.append(host);
    const again = () => { host.innerHTML = ""; start(); };
    function start() {
      const item = args && args.length ? make(type, args.join("/")) : gen(type, {});
      if (!item) { host.append(el("p", null, "Geen oefening gevonden.")); return; }
      play(host, item, {
        done(res) {
          if (VL.game && VL.game.recordItem) VL.game.recordItem(item, res);
          VL.store.save();
          host.innerHTML = "";
          host.append(VL.ui.feedback(res.firstTry ? "good" : "info", { title: res.firstTry ? "Foutloos!" : "Klaar. Fouten op: " + (res.rules.join(", ") || "woordkennis") }),
            el("div", { class: "row" }, el("button", { class: "btn", type: "button", onclick: () => { args = []; again(); } }, "Nog een"), el("a", { class: "btn ghost", href: "#/debug" }, "Terug")));
        },
      });
    }
    start();
  }

  VL.ex = { types: TYPES, reg, make, fromId, keys, gen, play, playStandalone, frame, _wrong: null, helpers: { lexPool, nlStr, nlVariants, lexLine, similar, confusables, isSmall, inScope, D }, _solve: null };

  // ---------------------------------------------------------------------------
  // T1 (registered for lessons; played by ontleding.js)
  // ---------------------------------------------------------------------------
  reg("T1", {
    name: "Ontleding",
    keys(opts) {
      return VL.bank.all().filter((s) => {
        if (VL.store.state && !VL.store.state.settings.caput3 && s.cap === 3 && !opts.ignoreCaput) return false;
        if (opts.texts && !opts.texts.includes(s.text)) return false;
        if (!opts.texts && s.text && !opts.withTexts) return false;
        if (opts.klasse && !s.topics.includes("klasse" + opts.klasse)) return false;
        if (opts.rules && !opts.rules.some((r) => s.rules.includes(r))) return false;
        if (opts.topics && !opts.topics.some((t) => s.topics.includes(t))) return false;
        if (opts.cap && s.cap !== opts.cap) return false;
        if (opts.maxCap && s.cap > opts.maxCap) return false;
        if (opts.secs) {
          const nrs = s.tokens.map((t) => t.lexNr).filter((n) => n != null);
          const secOf = (n) => (M.byNr(n) || {}).sec;
          if (!nrs.some((n) => opts.secs.includes(secOf(n)))) return false;
          // No sentences from a later Caput (Woorden 1.0 is not a Caput 3 sentence).
          if (s.cap > Math.max(...opts.secs.map((x) => parseInt(x, 10) || 3))) return false;
        }
        if (opts.maxUnlock && s.unlock > opts.maxUnlock) return false;
        return true;
      }).map((s) => s.id);
    },
    make(key) {
      const s = VL.bank.get(key);
      if (!s) return null;
      return { rules: s.rules, topics: ["ontleding"].concat(s.topics), desc: s.la };
    },
  });

  // ---------------------------------------------------------------------------
  // T2 Woordkaart
  // ---------------------------------------------------------------------------
  const wordBox = (id) => ((VL.store.state.words || {})[id] || {}).box || 0;
  reg("T2", {
    name: "Woordkaart",
    keys(opts) {
      return lexPool(opts, (e) => e.nl && e.pos !== "uitdr").flatMap((e) => [`${e.id}|la`, `${e.id}|nl`]);
    },
    make(key) {
      const [id, dir] = key.split("|");
      const e = M.byId(id);
      if (!e) return null;
      return { word: id, rules: isSmall(e) ? ["R12"] : [], topics: ["woorden", "sec" + e.sec], desc: e.la, e, dir };
    },
    render(f, it) {
      const e = it.e;
      const typedMode = wordBox(e.id) >= 2;
      const line = lexLine(e);
      const wrongRule = () => ({ rule: isSmall(e) ? "R12" : null, line });
      const followUp = () => askLine(f, e, line);
      if (it.dir === "la") {
        const q = "Wat betekent dit woord?";
        if (typedMode) {
          const vars = nlVariants(e);
          return f.typed({ q, lat: D(e.mac), answers: [Array.isArray(e.nl) ? e.nl[0] : nlStr(e)], accept: (v) => vars.has(norm(v)) || (e.pos === "subst" && vars.has(norm(v).replace(/^(de|het|een) /, ""))), placeholder: "Nederlands", wrong: wrongRule, then: followUp });
        }
        const opts = shuffle([e].concat(similar(e, 3, (x) => x.pos === e.pos && x.nl))).map((x) => ({ label: nlStr(x), value: x.id }));
        return f.mc({ q, lat: D(e.mac), options: opts, correct: e.id, cols: 1, wrong: wrongRule, then: followUp });
      }
      const q = `Hoe zeg je '${nlStr(e)}' in het Latijn?`;
      if (typedMode) {
        // Same Dutch prompt, other word (want: enim / nam; maar: at / sed): both are right.
        const same = LEX().filter((x) => x.nl && nlStr(x) === nlStr(e)).flatMap((x) => [x.la.replace(/#.*$/, "")].concat(x.alts || []));
        return f.typed({ q, answers: uniq([e.la].concat(e.alts || [], same)), placeholder: "Latijn", wrong: wrongRule, then: followUp });
      }
      const opts = shuffle([e].concat(similar(e, 3, (x) => x.pos === e.pos && x.nl))).map((x) => ({ label: D(x.mac), value: x.id }));
      return f.mc({ q, options: opts, correct: e.id, wrong: wrongRule, then: followUp });
    },
  });

  // The rest of the line: genitive + genus, stamtijden, or adjective class.
  function askLine(f, e, line) {
    if (e.pos === "subst" && e.gen) {
      const g = e.genMac;
      const st = M.strip(e.gen).replace(/(is|i|ae|us|ei|orum|arum|um)$/, "");
      const fakes = uniq([st + "i", st + "ae", st + "is", st + "us", M.strip(e.mac) + "is", st + "oris", st + "ei", st + "orum"].map((x) => x.toLowerCase())).filter((x) => x !== M.strip(g).toLowerCase());
      const opts = shuffle([{ label: D(g), value: "ok" }].concat(sample(fakes, 3).map((x) => ({ label: x, value: x }))));
      return f.mc({
        q: `En de genitief van ${D(e.mac)}?`, options: opts, correct: "ok", tip: "T4",
        wrong: () => ({ line: "Kaart 1, stap 1: de genitief zegt welke klasse het is. " + line }),
        then: () => askGenus(f, e, line),
      });
    }
    if (e.pos === "ww" && e.stamt && e.perf) {
      const right = `${D(e.perf)}, ${e.sup ? D(e.sup) : "-"}`;
      const others = similar(e, 6, (x) => x.pos === "ww" && x.stamt && x.perf).map((x) => `${D(x.perf)}, ${x.sup ? D(x.sup) : "-"}`);
      const inf = M.strip(e.mac);
      const reg1 = inf.replace(/(are|ere|ire)$/, "") + "avi, " + inf.replace(/(are|ere|ire)$/, "") + "atum";
      const opts = shuffle([right].concat(sample(uniq(others.concat([reg1])).filter((x) => x !== right), 3))).map((x) => ({ label: x, value: x }));
      return f.mc({ q: `Wat zijn de stamtijden van ${D(e.mac)}? (perfectum, participium perfectum)`, options: opts, correct: right, wrong: () => ({ rule: "R9", line }), cols: 1, tip: "T3" });
    }
    if (e.pos === "adj" && !e.pl) {
      const right = e.klasse === 1 ? "1e klasse (zoals bonus, -a, -um)" : "2e klasse (zoals fortis, -e)";
      const opts = ["1e klasse (zoals bonus, -a, -um)", "2e klasse (zoals fortis, -e)"].map((x) => ({ label: x, value: x }));
      return f.mc({ q: `Tot welke klasse behoort ${D(e.mac)}? (${D(e.head)})`, options: opts, correct: right, wrong: () => ({ rule: "R2", line }), cols: 1 });
    }
    f.finish();
  }
  function askGenus(f, e, line) {
    const opts = [["m", "m."], ["v", "v."], ["o", "o."]].concat(e.genus === "m/v" ? [["m/v", "m./v."]] : []).map(([v, l]) => ({ label: l, value: v }));
    f.mc({
      q: `Welk genus heeft ${D(e.mac)}?`, options: opts, correct: e.genus, tip: "T23",
      wrong: () => ({ rule: "R2", line: `${line}. Het genus heb je nodig voor de congruentie.` }),
    });
  }

  // ---------------------------------------------------------------------------
  // T3 Stamtijd terug
  // ---------------------------------------------------------------------------
  reg("T3", {
    name: "Stamtijd terug",
    keys(opts) {
      return lexPool(opts, (e) => e.pos === "ww" && e.stamt && e.perf && !e.impers).flatMap((e) => [`${e.id}|perf`].concat(e.sup ? [`${e.id}|sup`] : []));
    },
    make(key) {
      const [id, which] = key.split("|");
      const e = M.byId(id);
      if (!e) return null;
      return { word: id, rules: ["R9"], topics: ["stamtijden", "sec" + e.sec], e, which, desc: which === "perf" ? e.perf : e.sup };
    },
    render(f, it) {
      const e = it.e;
      const form = D(it.which === "perf" ? e.perf : e.sup);
      const line = lexLine(e);
      const q = `Van welk werkwoord is dit de ${it.which === "perf" ? "2e" : "3e"} stamtijd?`;
      // tentum is the 3rd stamtijd of tenere and of tendere: never offer the twin as wrong.
      const part = (x) => M.plain((it.which === "perf" ? x.perf : x.sup) || "");
      const twins = LEX().filter((x) => x.pos === "ww" && x.id !== e.id && x.stamt && part(x) && part(x) === part(e));
      const meaning = () => {
        const opts = shuffle([e].concat(similar(e, 3, (x) => x.pos === "ww"))).map((x) => ({ label: nlStr(x), value: x.id }));
        f.mc({ q: `Wat betekent ${D(e.mac)}?`, options: opts, correct: e.id, cols: 1, wrong: () => ({ rule: "R9", line }) });
      };
      if (wordBox(e.id) >= 2) return f.typed({ q: q + " Typ de infinitief.", lat: form, answers: [e.la].concat(twins.map((x) => x.la)), placeholder: "infinitief", wrong: () => ({ rule: "R9", line }), then: meaning });
      const opts = shuffle([e].concat(similar(e, 3, (x) => x.pos === "ww" && x.la !== e.la && !twins.includes(x)))).map((x) => ({ label: D(x.mac), value: x.id }));
      f.mc({ q, lat: form, options: opts, correct: e.id, wrong: () => ({ rule: "R9", line }), then: meaning });
    },
  });

  // ---------------------------------------------------------------------------
  // T4 Genitief en genus
  // ---------------------------------------------------------------------------
  reg("T4", {
    name: "Genitief en genus",
    keys(opts) { return lexPool(opts, (e) => e.pos === "subst" && e.gen).map((e) => e.id); },
    make(key) {
      const e = M.byId(key);
      if (!e || !e.gen) return null;
      return { word: key, rules: ["R2"], topics: ["genitief-genus", "klasse" + e.klasse, "sec" + e.sec], e, desc: e.la };
    },
    render(f, it) {
      const e = it.e;
      const line = lexLine(e);
      f.typed({
        q: e.pl ? `Geef de genitief (meervoud: altijd mv.!) van` : "Geef de genitief enkelvoud van", lat: D(e.mac), answers: [e.gen], placeholder: "genitief",
        wrong: () => ({ line: "Kaart 1, stap 1: de genitief zegt welke klasse het is. " + line }),
        then: () => askGenus(f, e, line),
      });
    },
  });

  // ---------------------------------------------------------------------------
  // T5 Grondwoord
  // ---------------------------------------------------------------------------
  function readingLabel(r) { return r.tijd ? M.determineVerb(r) : r.inf ? "infinitief" : `${M.CASE_LABEL[r.cas]} ${r.num}.` + (r.genus && r.pos !== "subst" ? " " + M.GENUS_LABEL[r.genus] : ""); }
  reg("T5", {
    name: "Grondwoord",
    keys(opts) {
      const out = [];
      lexPool(opts, (e) => ["subst", "adj", "ww"].includes(e.pos) && !e.defect).forEach((e) => {
        const fs = uniq(M.formsOf(e).filter((x) => x.cas !== "voc" && !x.inf && M.plain(x.form) !== M.plain(e.la)).map((x) => M.plain(x.form)));
        sample(fs, 3).forEach((form) => out.push(`${e.id}|${form}`));
      });
      return out;
    },
    make(key) {
      const [id, form] = key.split("|");
      const e = M.byId(id);
      if (!e) return null;
      const rs = M.analyse(form).filter((r) => r.id === id);
      if (!rs.length) return null;
      const rules = rs.some((r) => r.tijd === "perf") ? ["R9"] : rs.some((r) => r.tijd === "fs") ? ["R10"] : rs.every((r) => r.num === "mv") && e.pos === "ww" ? ["R3"] : [];
      return { word: id, rules, topics: ["grondwoord"], e, form, rs, desc: form };
    },
    render(f, it) {
      const e = it.e;
      const mac = it.rs[0].mac;
      const why = `${D(mac)} = ${uniq(it.rs.map(readingLabel)).join(" / ")} van ${D(e.head || e.mac)}.`;
      const end = e.klasse && e.pos !== "ww" ? TE.ending(e.klasse, it.form, { entry: e }) : null;
      // servo, amicis, vincit: the form also belongs to another word; that word is right too.
      const owners = LEX().filter((x) => x.id !== e.id && M.analyse(it.form).some((r) => r.id === x.id));
      const line = why + (end ? ` Kaart 1: -${end.end} = ${end.meaning}` : e.pos === "ww" ? " " + TE.verbLine(Object.assign({ t: it.form, form: it.form, lemma: e.la, id: e.id }, it.rs[0])) : "");
      const q = "Wat is het grondwoord (de vorm uit de woordenlijst)?";
      if (wordBox(e.id) >= 3) return f.typed({ q, lat: D(mac), answers: [e.la].concat(owners.map((x) => x.la.replace(/#.*$/, ""))), wrong: () => ({ rule: it.rules[0], line }), rightLine: why });
      const opts = shuffle([e].concat(similar(e, 3, (x) => ["subst", "adj", "ww"].includes(x.pos) && !owners.includes(x)))).map((x) => ({ label: D(x.mac), value: x.id }));
      f.mc({ q, lat: D(mac), options: opts, correct: e.id, wrong: () => ({ rule: it.rules[0], line }), rightLine: why });
    },
  });

  // ---------------------------------------------------------------------------
  // T6 Uitgangenradar
  // ---------------------------------------------------------------------------
  const CASES5 = ["nom", "acc", "gen", "dat", "abl"]; // school order (grammar sheets): nom-acc-gen-dat-abl
  function nounReadings(t) {
    return uniq(M.analyse(t.form).filter((r) => r.id === t.id && r.cas && r.cas !== "voc").map((r) => `${r.cas}.${r.num}`));
  }
  reg("T6", {
    name: "Uitgangenradar",
    keys(opts) {
      const out = [];
      VL.bank.active().forEach((s) => s.tokens.forEach((t, i) => {
        if (!t.cas || t.adj || !["subst", "naam"].includes(t.pos) || !t.id) return;
        const e = M.byId(t.id);
        if (!e || !inScope(e, Object.assign({}, opts, { secs: null }))) return;
        if (opts.secs && !opts.secs.includes(e.sec)) return;
        if (opts.klasse && e.klasse !== opts.klasse) return;
        if (opts.ids && !opts.ids.includes(e.id)) return;
        if (nounReadings(t).length >= 2) out.push(`${s.id}|${i}`);
      }));
      return out;
    },
    make(key) {
      const [sid, i] = key.split("|");
      const s = VL.bank.get(sid);
      const t = s && s.tokens[+i];
      if (!t) return null;
      const rs = nounReadings(t);
      const m = TE.caseMistake(t, null, s.tokens);
      return { rules: m.rule ? [m.rule] : [], topics: ["uitgangen", "naamvallen"], s, t, i: +i, rs, desc: t.t };
    },
    render(f, it) {
      const { s, t, rs } = it;
      const e = M.byId(t.id);
      const end = TE.ending(e.klasse, t.form);
      const head = D(e.head || `${e.mac}, ${e.genMac || e.gen || ""}`); // names have no head line
      const line = `Kaart 1: ${head} → ${e.klasse}e klasse${end ? `; -${end.end} = ${end.meaning}` : ""}`;
      const box = f.stage("Uitgangenradar: duid ALLE naamvallen aan die deze vorm kan zijn.", VL.u.la(t.t.toLowerCase(), t.mac && t.mac.toLowerCase()));
      box.append(el("p", { class: "small muted" }, `Grondwoord: ${head}`));
      const grid = el("div", { class: "tablewrap" });
      const tbl = el("table", { class: "t" }, el("tr", null, el("th", null, ""), el("th", null, "enkelvoud"), el("th", null, "meervoud")));
      const sel = new Set();
      const btns = {};
      CASES5.forEach((c) => {
        const tr = el("tr", null, el("th", null, M.CASE_NAME[c]));
        ["enk", "mv"].forEach((n) => {
          const k = `${c}.${n}`;
          const b = el("button", { class: "opt", type: "button", style: "padding-left:12px;min-height:44px;width:100%" }, "·");
          b.addEventListener("click", () => { if (sel.has(k)) { sel.delete(k); b.classList.remove("sel"); b.textContent = "·"; } else { sel.add(k); b.classList.add("sel"); b.textContent = "✓"; } f.setPrimary("Controleer", check, sel.size > 0); });
          btns[k] = b;
          tr.append(el("td", null, b));
        });
        tbl.append(tr);
      });
      grid.append(tbl);
      box.append(grid);
      const check = () => { if (check.solved) return;
        const missing = rs.filter((k) => !sel.has(k));
        const extra = [...sel].filter((k) => !rs.includes(k));
        if (!missing.length && !extra.length) {
          Object.values(btns).forEach((b) => { b.disabled = true; if (b.classList.contains("sel")) b.classList.add("right"); });
          check.solved = true;
          f.good("Juist: " + rs.map((k) => k.replace(".", ". ") + ".").join(" / "));
          f.setPrimary("Controleer", null, false);
          return f.after(phase2, 900);
        }
        extra.forEach((k) => btns[k].classList.add("wrong"));
        f.miss(it.rules[0], `${line}. ${missing.length ? `Je mist er ${missing.length}.` : ""}${extra.length ? ` ${extra.length} klopt niet.` : ""}`, grid, "Nog niet volledig.");
      };
      f.setPrimary("Controleer", check, false);
      VL.ex._explain = () => ({ rule: it.rules[0] || null, line });
      VL.ex._solve = () => { Object.entries(btns).forEach(([k, b]) => { if (rs.includes(k) !== sel.has(k)) b.click(); }); check(); };
      VL.ex._wrong = () => { const k = Object.keys(btns).find((x) => !rs.includes(x)); btns[k].click(); check(); };
      const phase2 = () => {
        const b2 = f.stage("En in deze zin? Welke naamval past hier?");
        b2.append(el("p", { class: "lat", style: "font-size:1.3rem", html: s.tokens.map((u, j) => VL.u.esc(u.pre + u.t + u.post).replace(VL.u.esc(u.t), j === it.i ? `<b><u>${VL.u.esc(u.t)}</u></b>` : VL.u.esc(u.t))).join(" ") }));
        const right = `${t.cas}.${t.num}`;
        f.mc({
          into: b2, options: rs.map((k) => ({ label: k.replace(".", ". ") + ".", value: k })), correct: right, passRule: it.rules[0] || null, tip: "T12",
          wrong: (v) => { const m = TE.caseMistake(t, v.split(".")[0], s.tokens); return { rule: m.rule, line: m.line }; },
          rightLine: `${t.t} = ${M.CASE_LABEL[t.cas]} ${t.num}.: ${VL.bank.fnLabel(t, s.tokens) || ""}`,
        });
      };
    },
  });

  // ---------------------------------------------------------------------------
  // T7 Verbuigingstabel
  // ---------------------------------------------------------------------------
  const T7_ADJ_SKIP = new Set(["dives", "vetus", "celer", "solus", "totus", "nullus", "alius", "alter"]);
  reg("T7", {
    name: "Verbuigingstabel",
    keys(opts) {
      // Not in a table to fill in until the teacher confirms they are taught (see the teacher report):
      // i-stems (urbium, civium), vis, the exceptions dives / vetus / celer and the -ius adjectives.
      const nouns = lexPool(opts, (e) => e.pos === "subst" && !e.pl && (e.gen || e.la === "vis") && !e.istem && !e.sgOnly);
      const adjs = LEX().filter((e) => e.pos === "adj" && !e.pl && !T7_ADJ_SKIP.has(e.la) && inScope(e, { ignoreCaput: false }));
      const out = opts.pair ? [] : nouns.map((e) => e.id);
      if (opts.single) return out;
      nouns.forEach((n, k) => { const a = adjs[(k * 7) % adjs.length]; if (a) out.push(`${a.id}+${n.id}`); });
      return out;
    },
    make(key) {
      const [a, n] = key.includes("+") ? key.split("+") : [null, key];
      const noun = M.byId(n);
      const adj = a ? M.byId(a) : null;
      if (!noun) return null;
      return { word: n, rules: adj ? ["R2"] : [], topics: ["verbuiging", "klasse" + noun.klasse].concat(adj ? ["congruentie", "adj" + adj.klasse] : []), noun, adj, desc: (adj ? adj.la + " + " : "") + noun.la };
    },
    render(f, it) {
      const { noun, adj } = it;
      const nt = M.decline(noun);
      // m./v. nouns (dies, coniunx): masculine and feminine agreement are both right.
      const gs = noun.genus === "m/v" ? ["m", "v"] : [noun.genus];
      const ad = adj ? M.decline(adj) : null;
      const cellForms = (num, c) => {
        const ns = nt[num][c] || [];
        if (!adj) return ns;
        return uniq(gs.flatMap((g) => (ad[g][num][c] || []).flatMap((x) => ns.map((y) => `${x} ${y}`))));
      };
      const box = f.stage(adj ? `Vul de tabel in: ${D(adj.mac)} + ${D(noun.mac)} (${M.GENUS_LABEL[noun.genus]})` : `Vul de tabel in: ${D(noun.head)}`);
      const given = new Set(["enk.nom"].concat(adj ? [] : ["enk.gen"]));
      const tbl = el("table", { class: "t" }, el("tr", null, el("th", null, ""), el("th", null, "enkelvoud"), el("th", null, "meervoud")));
      const inputs = {};
      CASES5.forEach((c) => {
        const tr = el("tr", null, el("th", null, M.CASE_LABEL[c]));
        ["enk", "mv"].forEach((num) => {
          const k = `${num}.${c}`;
          const forms = cellForms(num, c);
          if (given.has(k) || !forms.length) { tr.append(el("td", { class: "lat" }, forms.length ? D(forms[0]) : "—")); return; }
          const inp = el("input", { class: "cellin", type: "text", autocomplete: "off", autocapitalize: "off", spellcheck: "false", "aria-label": `${M.CASE_NAME[c]} ${num}` });
          inp.addEventListener("input", () => { inp.classList.remove("wrong", "right"); });
          inputs[k] = { inp, forms };
          tr.append(el("td", null, inp));
        });
        tbl.append(tr);
      });
      box.append(el("div", { class: "tablewrap" }, tbl));
      let tries = 0;
      const check = () => { if (check.solved) return;
        let wrong = 0, firstWrong = null;
        Object.entries(inputs).forEach(([k, { inp, forms }]) => {
          const ok = forms.some((x) => norm(x) === norm(inp.value));
          inp.classList.toggle("right", ok);
          inp.classList.toggle("wrong", !ok);
          if (ok) inp.disabled = true;
          else { wrong++; if (!firstWrong) firstWrong = [k, forms]; }
        });
        if (!wrong) { check.solved = true; f.good("De hele tabel klopt!"); return f.finish(); }
        tries++;
        const [k, forms] = firstWrong;
        const [num, c] = k.split(".");
        const end = TE.ending(noun.klasse, M.strip(nt[num][c][0] || ""), { entry: noun, cas: c, num });
        let line = `Kaart 1: ${D(noun.head)} → ${noun.klasse}e klasse.${end ? ` ${M.CASE_LABEL[c]} ${num}.: -${end.end}.` : ""}`;
        if (tries >= 2) line += ` Juist is bv.: ${D(forms[0])}.`;
        f.miss(adj ? "R2" : null, `${wrong} vak(ken) nog niet juist. ${line}`, tbl, "Bijna.");
      };
      f.setPrimary("Controleer", check, true);
      VL.ex._explain = () => ({ rule: adj ? "R2" : null, line: `Kaart 1: ${D(noun.head)} → ${noun.klasse}e klasse.${adj ? ` ${D(adj.mac)} volgt het genus van ${D(noun.mac)}: ${M.GENUS_LABEL[gs[0]]}` : ""}` });
      VL.ex._solve = () => { Object.values(inputs).forEach(({ inp, forms }) => { inp.value = M.strip(forms[0]); }); check(); };
      VL.ex._wrong = () => check();
    },
  });

  // ---------------------------------------------------------------------------
  // T8 Determineer and T10 Kies of maak de vorm share verb items
  // ---------------------------------------------------------------------------
  // Verbs whose 1st/2nd person passive is natural Dutch ("ik word geholpen"); others only in the 3rd person.
  const PERSON_PASSIVE = new Set(["portare", "rogare", "amare", "monere", "audire", "capere", "ducere", "ferre", "trahere",
    "rapere", "appellare", "iuvare", "movere", "tenere", "abdere", "cogere", "mittere", "defendere", "videre", "occidere",
    "vexare", "metuere", "vincere", "invenire", "corripere", "damnare", "vincire", "deserere", "quaerere", "tangere",
    "conspicere", "interficere", "servare", "relinquere", "tradere", "reperire", "accipere", "recipere", "timere"]);
  const macOn = () => !!(VL.store && VL.store.state && VL.store.state.settings.macrons);
  // Every reading of a shown form: with macrons off, occidit is praes. and perf. (and vincit is vincere and vincīre).
  function verbReadings(r) {
    return M.analyse(r.form).filter((x) => x.pos === "ww" && x.tijd && (!macOn() || x.mac === r.mac));
  }
  function verbKeys(opts, needDutch, needSplit) {
    const out = [];
    lexPool(opts, (e) => e.pos === "ww" && !e.defect && !e.impers && (!needDutch || e.nlv)).forEach((e) => {
      M.TIJDEN.forEach((tijd) => ["actief", "passief"].forEach((vox) => {
        if (vox === "passief" && (!M.canPassive(e) || tijd === "perf")) return;
        if (opts.tijd && tijd !== opts.tijd) return;
        if ((opts.maxCap === 1 || opts.noPerf) && tijd === "perf") return; // the perfectum comes in Caput 2
        if (opts.vox && vox !== opts.vox) return;
        const rows = M.conjugate(e, tijd, vox);
        if (!rows) return;
        rows.forEach((r, i) => {
          if (!r || r.form.includes(" ")) return;
          if (needSplit && (!r.split || r.split.length < 2)) return;
          const [pers, num] = M.PERSONS[i];
          if (vox === "passief" && pers !== 3 && !PERSON_PASSIVE.has(e.la)) return;
          // T9: skip forms that split two ways (defend-i-t praes. / defend-it perf.).
          if (needSplit && M.analyse(r.form).some((x) => x.lemma === e.la && x.split && x.split.join("-") !== r.split.join("-"))) return;
          out.push(`${e.id}|${tijd}|${vox}|${pers}|${num}`);
        });
      }));
    });
    return out;
  }
  function verbItem(key) {
    const [id, tijd, vox, pers, num] = key.split("|");
    const e = M.byId(id);
    if (!e) return null;
    const rows = M.conjugate(e, tijd, vox);
    const k = M.PERSONS.findIndex(([p, n]) => p === +pers && n === num);
    const r = rows && rows[k];
    if (!r) return null;
    const rules = [];
    if (num === "mv" && +pers === 3) rules.push("R3");
    if (tijd === "perf") rules.push("R9");
    if (tijd === "fs" || ["esse", "posse", "prodesse"].includes(e.la)) rules.push("R10");
    if (vox === "passief") rules.push("R8");
    return { word: id, e, tijd, vox, pers: +pers, num, r, rules, topics: [tijd, vox === "passief" ? "passief" : "actief", "werkwoorden"], desc: r.form };
  }
  const verbTok = (it) => ({ t: it.r.form, form: it.r.form, lemma: it.e.la, id: it.e.id, tijd: it.tijd, vox: it.vox, pers: it.pers, num: it.num });

  reg("T8", {
    name: "Determineer",
    keys: (opts) => verbKeys(opts, false, false),
    make: verbItem,
    render(f, it) {
      const det = M.determineVerb({ vox: it.vox, tijd: it.tijd, pers: it.pers, num: it.num, lemma: it.e.la });
      const box = f.stage("Determineer deze vorm.", D(it.r.mac));
      f.seg({
        into: box,
        rows: [
          ["vox", "Vorm", [["actief", "actief"], ["passief", "passief"]]],
          ["tijd", "Tijd", [["praes", "praes."], ["imperf", "imperf."], ["fs", "F.S."], ["perf", "perf."]]],
          ["pers", "Persoon", [[1, "1ste"], [2, "2de"], [3, "3de"]]],
          ["num", "Getal", [["enk", "enk."], ["mv", "mv."]]],
        ],
        solution: () => ({ vox: it.vox, tijd: it.tijd, pers: it.pers, num: it.num }),
        explain: () => ({ answer: det, rule: it.rules[0] || null, line: TE.verbLine(verbTok(it)) }),
        check(p) {
          const want = { vox: it.vox, tijd: it.tijd, pers: it.pers, num: it.num };
          const fits = (w) => Object.keys(want).every((k) => String(p[k]) === String(w[k]));
          const other = verbReadings(it.r).find((x) => x.lemma === it.e.la && fits(x));
          if (fits(want)) return { ok: true, title: "Juist!" };
          if (other) return { ok: true, title: "Juist!", line: `Ook goed: zonder tekst is ${it.r.form} zowel ${M.determineVerb(want)} als ${M.determineVerb(other)}.` };
          const wrongKeys = Object.keys(want).filter((k) => String(p[k]) !== String(want[k]));
          let rule = "R3";
          if (wrongKeys.includes("tijd")) rule = it.tijd === "perf" || p.tijd === "perf" ? "R9" : "R10";
          else if (wrongKeys.includes("vox")) rule = "R8";
          return { ok: false, wrongKeys, rule, line: TE.verbLine(verbTok(it)).replace(/ = .*$/, "") };
        },
        then: () => {
          const b2 = f.stage("Van welk werkwoord? Typ de infinitief.", D(it.r.mac));
          const nl = VL.dutch.verb(it.e, it.tijd, it.vox, it.pers, it.num);
          const infs = [...new Set([it.e.la].concat(verbReadings(it.r).map((x) => x.lemma.replace(/#.*$/, ""))))];
          f.typed({ into: b2, answers: infs, placeholder: "infinitief", wrong: () => ({ line: lexLine(it.e) }), rightLine: `${det}${nl ? ` = ${nl}` : ""}` });
        },
      });
    },
  });

  // ---------------------------------------------------------------------------
  // T9 Splits
  // ---------------------------------------------------------------------------
  reg("T9", {
    name: "Splits",
    keys: (opts) => verbKeys(opts, false, true),
    make(key) { const it = verbItem(key); return it && it.r.split ? it : null; },
    render(f, it) {
      const form = it.r.form;
      const box = f.stage("Splits de vorm: tik tussen de letters (stam - bindklinker - kenletter - uitgang).");
      const want = new Set();
      let pos = 0;
      it.r.split.slice(0, -1).forEach((p) => { pos += p.length; want.add(pos); });
      const cuts = new Set();
      const word = el("div", { class: "splitword", "aria-label": form });
      const cutBtns = [];
      for (let i = 0; i < form.length; i++) {
        word.append(el("span", { class: "ch" }, form[i]));
        if (i < form.length - 1) {
          const at = i + 1;
          const b = el("button", { class: "cut", type: "button", "aria-label": `knip na ${form.slice(0, at)}` });
          b.addEventListener("click", () => { if (cuts.has(at)) cuts.delete(at); else cuts.add(at); b.classList.toggle("on"); f.setPrimary("Controleer", check, true); });
          cutBtns.push([at, b]);
          word.append(b);
        }
      }
      box.append(word, el("p", { class: "small muted", style: "text-align:center" }, `${it.e.mac ? D(it.e.mac) : ""}`));
      let tries = 0;
      const check = () => { if (check.solved) return;
        const ok = want.size === cuts.size && [...want].every((x) => cuts.has(x));
        if (ok) {
          check.solved = true;
          f.good(`Juist: ${it.r.split.join("-")}`, M.determineVerb({ vox: it.vox, tijd: it.tijd, pers: it.pers, num: it.num, lemma: it.e.la }));
          return f.finish();
        }
        tries++;
        const rule = it.tijd === "fs" ? "R10" : it.tijd === "perf" ? "R9" : null;
        f.miss(rule, TE.verbLine(verbTok(it)).replace(/ [a-z]+(-[a-z]+)+\./, "") + (tries >= 2 ? ` Juist is: ${it.r.split.join("-")}.` : ""), word, "Niet helemaal.");
      };
      f.setPrimary("Controleer", check, true);
      VL.ex._explain = () => ({ answer: it.r.split.join("-"), rule: it.tijd === "fs" ? "R10" : it.tijd === "perf" ? "R9" : null, line: TE.verbLine(verbTok(it)) });
      VL.ex._solve = () => { cutBtns.forEach(([at, b]) => { if (want.has(at) !== cuts.has(at)) b.click(); }); check(); };
      VL.ex._wrong = () => { const c = cutBtns.find(([at]) => !want.has(at)); if (c) c[1].click(); check(); };
    },
  });

  // ---------------------------------------------------------------------------
  // T10 Kies of maak de vorm
  // ---------------------------------------------------------------------------
  reg("T10", {
    name: "Kies of maak de vorm",
    keys: (opts) => verbKeys(opts, true, false),
    make: verbItem,
    render(f, it) {
      const nl = VL.dutch.verb(it.e, it.tijd, it.vox, it.pers, it.num);
      if (!nl) return f.finish();
      const q = "Welke Latijnse vorm hoort bij:";
      const lat = el("div", { class: "big-lat", style: "font-family:var(--sans);font-size:1.5rem" }, nl);
      const rule = (other) => {
        if (!other) return { rule: it.rules[0] || null, line: TE.verbLine(verbTok(it)) };
        if (other.num !== it.num || other.pers !== it.pers) return { rule: "R3", line: TE.verbLine(verbTok(it)) };
        if (other.tijd !== it.tijd) return { rule: it.tijd === "perf" || other.tijd === "perf" ? "R9" : "R10", line: TE.verbLine(verbTok(it)) };
        return { rule: "R8", line: TE.verbLine(verbTok(it)) };
      };
      if (wordBox(it.e.id) >= 3) {
        const box = f.stage(q);
        box.append(lat);
        // An OVT prompt ("hij beminde") also fits the perfectum (amavit).
        const perf = it.tijd === "imperf" && it.vox === "actief" && (M.conjugate(it.e, "perf", "actief") || [])[M.PERSONS.findIndex(([p, n]) => p === it.pers && n === it.num)];
        return f.typed({ into: box, answers: [it.r.form].concat(perf ? [perf.form] : []), placeholder: "Latijnse vorm", wrong: () => rule(null) });
      }
      const cands = [];
      const variants = [
        { tijd: it.tijd, vox: it.vox, pers: it.pers, num: it.num === "enk" ? "mv" : "enk" },
        // No perfectum next to an OVT prompt: both are right (SPEC: accept OVT and VTT for a perfect).
        ...M.TIJDEN.filter((t) => t !== it.tijd && !(it.tijd === "imperf" && t === "perf")).map((t) => ({ tijd: t, vox: it.vox, pers: it.pers, num: it.num })),
        { tijd: it.tijd, vox: it.vox === "actief" ? "passief" : "actief", pers: it.pers, num: it.num },
        { tijd: it.tijd, vox: it.vox, pers: it.pers === 3 ? 1 : 3, num: it.num },
      ];
      variants.forEach((v) => {
        if (v.vox === "passief" && (!M.canPassive(it.e) || v.tijd === "perf")) return;
        const rows = M.conjugate(it.e, v.tijd, v.vox);
        const k = M.PERSONS.findIndex(([p, n]) => p === v.pers && n === v.num);
        const r = rows && rows[k];
        if (r && r.form !== it.r.form && !r.form.includes(" ")) cands.push(Object.assign({ form: r.form, mac: r.mac }, v));
      });
      const picks = shuffle(uniq(cands, (c) => c.form)).slice(0, 3);
      const options = shuffle([{ label: D(it.r.mac), value: it.r.form }].concat(picks.map((c) => ({ label: D(c.mac), value: c.form }))));
      const box = f.stage(q);
      box.append(lat);
      f.mc({ into: box, options, correct: it.r.form, passRule: it.rules[0] || null, wrong: (v) => rule(picks.find((c) => c.form === v)),
        rightLine: M.determineVerb({ vox: it.vox, tijd: it.tijd, pers: it.pers, num: it.num, lemma: it.e.la }) });
    },
  });
})();
