// T1 Ontleding: the six-step dissection of a sentence, in three modes (SPEC section 8).
(function () {
  "use strict";
  const VL = (window.VL = window.VL || {});
  const { el } = VL.u;
  const M = VL.morph;
  const TE = VL.teach;

  const STEP_NAMES = ["Werkwoord", "Onderwerp", "Lijdend voorwerp", "De rest", "Adjectieven", "Vertaling"];
  const MODES = {
    stap: { icon: "🐣", name: "Stap voor stap" },
    snel: { icon: "🏃", name: "Snel" },
    meester: { icon: "👑", name: "Meester" },
  };
  const FN_CLASS = { PV: "pv", O: "o", LV: "lv", NWD: "nwd", BVB: "bvb", MV: "mv", BWB: "bwb", aanspreking: "aansp", BIJST: "bijst" };
  const STEP_OF = { s1: 1, s2: 2, s3: 3, s4: 4, s5: 5, ref: 5, snel: 1, s6: 6, review: 6 };
  const CASE_OPTS = ["nom", "acc", "gen", "dat", "abl", "voc"]; // school order

  const ruleKey = (s) => s.rules.join("+") || "-";
  function modeFor(s) {
    const sc = VL.store.state.scaffold[ruleKey(s)] || {};
    if ((sc.snel || 0) >= 3) return "meester";
    if ((sc.stap || 0) >= 2) return "snel";
    return "stap";
  }
  function recordRun(s, mode, clean) {
    const st = VL.store.state;
    const k = ruleKey(s);
    st.scaffold[k] = st.scaffold[k] || { stap: 0, snel: 0, meester: 0 };
    if (clean) st.scaffold[k][mode] = (st.scaffold[k][mode] || 0) + 1;
  }

  const fnText = (t, T) => VL.bank.fnLabel(t, T);
  const verbDet = (t) => `${t.pers} ${t.num}. ${M.TIJD_LABEL[t.tijd]}${t.vox === "passief" ? " pass." : ""}`;

  function play(host, item, api) {
    const s = VL.bank.get(item.sid);
    if (!s) { host.append(el("p", null, "Zin niet gevonden.")); return; }
    const T = s.tokens;
    const st = {
      mode: item.mode || modeFor(s), steps: [], si: -1, labels: T.map(() => []), links: [], mistakes: [],
      hints: 0, onTap: null, fellBack: false, orderMisses: 0, finished: false, ran: [],
      passes: 0, pass: null, explain: null,
    };
    st.startMode = st.mode;
    const pvs = T.map((t, i) => (t.pv ? i : -1)).filter((i) => i >= 0);
    const hasPass = pvs.some((i) => T[i].vox === "passief");
    const clauseOrder = [...new Set(pvs.map((i) => T[i].cl))];

    // ---------- DOM ----------
    const dots = el("div", { class: "stepdots" }, STEP_NAMES.map((n, i) => el("span", { "data-s": i + 1, title: n }, `${i + 1} ${n}`)));
    const badge = el("span", { class: "modebadge" });
    const head = el("div", { class: "row" }, badge, el("span", { class: "grow" }), VL.ui.flagButton("T1:" + s.id, () => s.la));
    const sent = el("div", { class: "sentence", role: "group", "aria-label": "Latijnse zin" });
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("class", "links");
    sent.append(svg);
    const chips = T.map((t, i) => {
      const b = el("button", { class: "w", type: "button", "data-i": i, "aria-label": t.t },
        el("span", { class: "t" }, VL.u.laCase(t.t, t.mac)),
        t.gloss ? el("span", { class: "gl" }, t.gloss) : null,
        el("span", { class: "labs" }),
        el("span", { class: "tick", "aria-hidden": "true" }, "✓"));
      b.addEventListener("click", () => { if (st.onTap) st.onTap(i, b); });
      sent.append(el("span", { class: "wtok" }, t.pre ? el("span", { class: "punct" }, t.pre) : null, b, t.post ? el("span", { class: "punct" }, t.post) : null));
      return b;
    });
    const q = el("p", { class: "question" });
    const panel = el("div", { class: "panel" });
    const fbBox = el("div", { "aria-live": "polite" });
    const hintBtn = el("button", { class: "btn ghost small hintbtn", type: "button", "aria-label": "Hint" }, el("span", { class: "ic", "aria-hidden": "true" }, "💡"), el("span", { class: "lbl" }, "Hint"));
    const primary = el("button", { class: "btn primary", type: "button", disabled: true }, "Controleer");
    const passBtn = VL.ui.passButton(() => pass());
    const actions = el("div", { class: "actions" }, hintBtn, passBtn, primary);
    const root = el("div", { class: "ont" }, head, dots, sent, q, panel, fbBox, actions);
    // Test hook: perform the correct action for the current step (used by tools/qa_*.py).
    VL.ex = VL.ex || {};
    VL.ex._solve = () => { if (st.solve) st.solve(); };
    // Test hook: give a wrong answer in the current step.
    VL.ex._wrong = () => {
      const k = st.steps[st.si];
      const opts = [...panel.querySelectorAll(".opt:not([disabled])")];
      if (opts.length && st.wrongValue) { const b = opts.find((x) => x.dataset.v !== st.wrongValue); if (b) return b.click(); }
      const pickTok = (pred) => T.findIndex((t, i) => pred(t, i) && !st.labels[i].length);
      let i = -1;
      if (k === "s1") i = pickTok((t) => !t.pv);
      else if (k === "s2") i = pickTok((t) => t.fn !== "O" && !t.pv);
      else if (k === "s3") i = pickTok((t) => t.fn !== "LV" && t.fn !== "O" && !t.pv);
      else if (k === "s5") i = pickTok((t) => !t.adj);
      if (i >= 0 && st.onTap) return st.onTap(i, chips[i]);
      if (st.solve) st.solve();
    };
    host.append(root);
    VL.ui.setPrimary(primary);
    let primaryFn = null;
    primary.addEventListener("click", () => { if (primaryFn) primaryFn(); });
    hintBtn.addEventListener("click", () => { st.hints++; showFb("info", { title: "Hint", line: hintText() }); });
    const ro = window.ResizeObserver ? new ResizeObserver(() => drawLinks()) : null;
    if (ro) ro.observe(sent);

    // ---------- helpers ----------
    function setPrimary(label, fn, enabled) {
      primary.textContent = label;
      primaryFn = fn;
      primary.disabled = !enabled;
      primary.classList.toggle("hidden", !fn);
    }
    function showFb(kind, opts) { fbBox.innerHTML = ""; fbBox.append(VL.ui.feedback(kind, opts)); }
    function clearFb() { fbBox.innerHTML = ""; }
    function addLabel(i, text, cls) { st.labels[i].push({ text, cls }); renderLabels(); }
    function setLabels(i, arr) { st.labels[i] = arr; renderLabels(); }
    function renderLabels() {
      chips.forEach((b, i) => {
        const box = b.querySelector(".labs");
        box.innerHTML = "";
        st.labels[i].forEach((l) => box.append(el("span", { class: "lab " + (l.cls || "") }, l.text)));
        b.classList.toggle("t-pv", st.labels[i].some((l) => l.cls === "pv"));
      });
      drawLinks();
    }
    function drawLinks() {
      while (svg.firstChild) svg.removeChild(svg.firstChild);
      const box = sent.getBoundingClientRect();
      st.links.forEach(([a, b]) => {
        const A = chips[a].getBoundingClientRect(), B = chips[b].getBoundingClientRect();
        const x1 = A.left + A.width / 2 - box.left, y1 = A.bottom - box.top - 2;
        const x2 = B.left + B.width / 2 - box.left, y2 = B.bottom - box.top - 2;
        const my = Math.max(y1, y2) + 16;
        const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
        p.setAttribute("d", `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`);
        p.setAttribute("stroke", "var(--c-adj)");
        p.setAttribute("stroke-width", "3");
        p.setAttribute("fill", "none");
        p.setAttribute("stroke-linecap", "round");
        svg.appendChild(p);
      });
    }
    function miss(stepKey, rule, line, node, title) {
      st.mistakes.push({ step: stepKey, rule: rule || null });
      VL.sound.play("bad");
      VL.ui.shake(node);
      // Second miss on the same question: open the most specific reference of the hint.
      const qk = st.si + "|" + q.textContent;
      if (st.missQ === qk) st.missN++; else { st.missQ = qk; st.missN = 1; }
      showFb("bad", { title: title || "Nog niet juist.", rule, line, autoOpen: st.missN >= 2 });
    }
    function good(msg) {
      if (st.pass && !st.pass.held) return showPass(st.pass, msg);
      VL.sound.play("good"); showFb("good", { title: msg || "Juist!" });
    }
    // "Weet ik niet": the step solves itself (st.solve), so the answer appears on the sentence; the
    // box gives the answer in words, the reason and a tip. The step goes on after "Verder" (see later()).
    // A step can need two actions (tap the verb, then determine it): solve until the step waits.
    function pass() {
      const k = st.steps[st.si];
      if (st.finished || st.pass || waiting || !st.solve || !st.explain || k === "review") return;
      const told = st.explain();
      if (!told) return; // nothing is asked right now
      const info = Object.assign({}, told);
      (info.rules && info.rules.length ? info.rules : [info.rule || null]).forEach((r) => st.mistakes.push({ step: k, rule: r || null }));
      st.passes++;
      st.pass = info;
      passBtn.classList.add("hidden");
      for (let n = 0; n < 6 && st.pass === info && !info.held && st.solve; n++) st.solve();
      if (!info.shown) showPass(info, null);
      if (st.pass === info && !info.held) { st.pass = null; passBtn.classList.remove("hidden"); }
    }
    function showPass(p, msg) {
      p.shown = true;
      showFb("pass", { title: VL.ui.PASS_TITLE, answer: p.answer || VL.ui.answerIn(msg), rule: p.rule, line: p.line, more: p.more, tip: TE.tip(p.tip || st.steps[st.si]) });
    }
    function focus(idxs) { chips.forEach((b, i) => b.classList.toggle("focus", idxs.includes(i))); }
    function updateDots() {
      const cur = STEP_OF[st.steps[st.si]] || 6;
      dots.querySelectorAll("span").forEach((d) => {
        const n = +d.dataset.s;
        const active = st.steps.some((k) => STEP_OF[k] === n || (k === "snel" && n <= 3));
        d.classList.toggle("on", n === cur || (st.steps[st.si] === "snel" && n <= 3));
        d.classList.toggle("done", n < cur && active);
        d.classList.toggle("hidden", !active && n < cur);
      });
      badge.textContent = `${MODES[st.mode].icon} ${MODES[st.mode].name}`;
      hintBtn.classList.toggle("hidden", st.mode !== "stap" || st.steps[st.si] === "review");
      passBtn.classList.toggle("hidden", st.steps[st.si] === "review");
    }

    function next() {
      st.si++;
      st.onTap = null;
      st.solve = null;
      st.explain = null;
      st.pass = null;
      st.wrongValue = null;
      panel.innerHTML = "";
      focus([]);
      chips.forEach((b) => b.classList.remove("sel"));
      VL.ui.setOptions([]);
      setPrimary("Controleer", null, false);
      if (st.si >= st.steps.length) return finish();
      updateDots();
      const k = st.steps[st.si];
      const ran = STEPS[k]();
      if (ran !== false && k !== "review") st.ran.push(k);
      if (ran === false) next();
    }
    const FAST = window.VL_TEST_FAST ? 0.02 : 1; // test-only speed-up (tools/qa_*.py)
    let waiting = 0;
    const later = (fn, ms) => {
      // After a pass the student reads the explanation first: go on with "Verder".
      if (st.pass && st.pass.shown && !st.pass.held) {
        st.pass.held = true;
        const tap = st.onTap; // no taps on the sentence while the explanation is open
        st.onTap = null;
        return setPrimary("Verder", () => {
          st.pass = null;
          if (!st.onTap) st.onTap = tap;
          clearFb();
          setPrimary("Controleer", null, false);
          passBtn.classList.toggle("hidden", st.steps[st.si] === "review");
          if (!st.finished) fn();
        }, true);
      }
      waiting++; // a right answer is on screen: "Weet ik niet" has nothing to pass
      return setTimeout(() => { waiting--; if (!st.finished) fn(); }, (ms == null ? 650 : ms) * FAST);
    };
    // Advance once from the current step, however often it is scheduled.
    const goNext = (ms) => { const at = st.si; later(() => { if (st.si === at) next(); }, ms); };
    const lockPanel = () => panel.querySelectorAll("button").forEach((b) => { b.disabled = true; });

    // Fill the labels of steps that were skipped (fallback or review).
    function autoFill(upTo) {
      T.forEach((t, i) => {
        const labs = [];
        if (upTo >= 1 && t.pv) labs.push({ text: "PV " + verbDet(t), cls: "pv" });
        if (upTo >= 2 && t.fn === "O") labs.push({ text: "O", cls: "o" });
        if (upTo >= 3 && t.fn === "LV") labs.push({ text: "LV", cls: "lv" });
        if (upTo >= 4 && t.cas && !t.adj && t.fn && t.fn !== "O" && t.fn !== "LV") {
          labs.push({ text: `${M.CASE_LABEL[t.cas]} ${t.num}.`, cls: FN_CLASS[t.fn] });
          labs.push({ text: fnText(t, T), cls: FN_CLASS[t.fn] });
          const kw = TE.keyWord(t, T);
          if (kw) labs.push({ text: kw, cls: "key" });
        }
        if (upTo >= 5 && t.adj) labs.push({ text: "adj.", cls: "adj" });
        if (upTo >= 5 && t.ref != null) labs.push({ text: "→ " + (typeof t.ref === "number" ? T[t.ref].t : t.ref), cls: "ref" });
        st.labels[i] = labs;
      });
      if (upTo >= 2) clauseOrder.forEach((c) => {
        if (!T.some((t) => t.cl === c && t.fn === "O")) {
          const p = pvs.find((i) => T[i].cl === c);
          st.labels[p].push({ text: "O: " + TE.subjectPronoun(T[p].pers, T[p].num), cls: "o" });
        }
      });
      if (upTo >= 5) st.links = T.map((t, i) => (t.adj ? [i, t.bij] : null)).filter(Boolean);
      renderLabels();
    }

    function hintText() {
      const k = st.steps[st.si];
      const t = st.curTok != null ? T[st.curTok] : null;
      switch (k) {
        case "s1": return "Zoek een woord met een persoonsuitgang: -o/-m, -s, -t, -mus, -tis, -nt. Passief: -r, -ris, -tur, -mur, -mini, -ntur.";
        case "s2": return "Zoek een nominatief met hetzelfde getal als de persoonsvorm. Geen nominatief? Dan zit het onderwerp in de uitgang.";
        case "s3": return "Zoek een accusatief (-am, -em, -um, -os, -as, -es, onzijdig -a) zonder voorzetsel ervoor.";
        case "s4": return t ? TE.caseLine(t) : "Zoek eerst de genitief in je woordenlijst: die zegt welke klasse het is.";
        case "s5": return "Een adjectief hoort bij het substantief met dezelfde naamval, hetzelfde getal en hetzelfde genus." + (t ? ` ${t.t} = ${M.CASE_LABEL[t.cas]} ${t.num}.` : "");
        case "ref": return "Kaart 3: se en suus wijzen naar het onderwerp. eius, eum, eos naar iemand anders: kijk naar genus en getal.";
        case "s6": return "Begin met het onderwerp en de persoonsvorm. Elk Latijns woord moet een vinkje krijgen.";
        case "snel": return "Sleep PV, O en LV naar de woorden. Geen onderwerp in de zin? Dan zet je geen O.";
        default: return "";
      }
    }

    // ---------- steps ----------
    const STEPS = {};

    STEPS.s1 = () => {
      const left = pvs.slice();
      const explainPv = (i) => () => {
        const t = T[i];
        return { answer: `${t.t} = ${M.determineVerb({ vox: t.vox, tijd: t.tijd, pers: t.pers, num: t.num, lemma: t.noLemma ? null : t.lemma })}`,
          rule: t.tijd === "perf" ? "R9" : t.tijd === "fs" || ["esse", "posse"].includes(t.lemma) ? "R10" : "R3", line: TE.verbLine(t) };
      };
      const ask = () => {
        st.curTok = null;
        st.explain = explainPv(left[0]);
        q.innerHTML = "";
        q.append(el("span", null, pvs.length > 1 ? `Stap 1 · Tik op een persoonsvorm (nog ${left.length}).` : "Stap 1 · Tik op de persoonsvorm."));
        panel.innerHTML = "";
        st.solve = () => determine(left[0], chips[left[0]]);
        st.onTap = (i, b) => {
          if (left.includes(i)) return determine(i, b);
          if (st.labels[i].some((l) => l.cls === "pv")) return;
          const t = T[i];
          const line = t.inf ? `${t.t} is een infinitief (-re): die heeft geen persoonsuitgang.` : `${t.t} is geen persoonsvorm. Een persoonsvorm eindigt op -o/-m, -s, -t, -mus, -tis, -nt (passief -r, -ris, -tur, -mur, -mini, -ntur).`;
          miss("s1", "R3", line, b, "Dit is geen persoonsvorm.");
        };
      };
      const determine = (i, b) => {
        st.onTap = null;
        st.curTok = i;
        st.explain = explainPv(i);
        const t = T[i];
        chips.forEach((c) => c.classList.remove("sel"));
        b.classList.add("sel");
        clearFb();
        q.innerHTML = "";
        q.append("Bepaal ", el("span", { class: "lat" }, t.t), ":");
        panel.innerHTML = "";
        const pick = {};
        const rows = [
          ["tijd", "Tijd", [["praes", "praes."], ["imperf", "imperf."], ["fs", "F.S."], ["perf", "perf."]].concat(pvs.some((k) => T[k].tijd === "plqperf") ? [["plqperf", "plqperf."]] : [])],
          ["pers", "Persoon", [[1, "1ste"], [2, "2de"], [3, "3de"]]],
          ["num", "Getal", [["enk", "enk."], ["mv", "mv."]]],
        ];
        // School order (grammar sheets): vorm – wijs – tijd – persoon – getal. Wijs is always ind. here.
        if (hasPass) rows.unshift(["vox", "Vorm", [["actief", "actief"], ["passief", "passief"]]]);
        rows.splice(hasPass ? 1 : 0, 0, ["wijs", "Wijs", [["ind", "ind."]]]);
        const segs = {};
        rows.forEach(([key, lab, opts]) => {
          const seg = el("div", { class: "seg", role: "group", "aria-label": lab }, el("span", { class: "lab" }, lab));
          segs[key] = opts.map(([v, txt]) => {
            const bb = el("button", { type: "button", "data-v": v }, txt);
            bb.addEventListener("click", () => {
              segs[key].forEach((x) => x.classList.remove("sel", "wrong"));
              bb.classList.add("sel");
              pick[key] = v;
              setPrimary("Controleer", check, rows.every(([k]) => pick[k] != null));
            });
            seg.append(bb);
            return bb;
          });
          panel.append(seg);
        });
        setPrimary("Controleer", check, false);
        st.solve = () => {
          const want = { pers: t.pers, num: t.num, tijd: t.tijd, vox: t.vox, wijs: "ind" };
          rows.forEach(([k]) => { const bb = segs[k].find((x) => String(x.dataset.v) === String(want[k])); if (bb) bb.click(); });
          check();
        };
        function check() {
          const want = { pers: t.pers, num: t.num, tijd: t.tijd, vox: t.vox, wijs: "ind" };
          const fits = (w) => rows.every(([k]) => String(pick[k]) === String(w[k]));
          // Without context occidit / incendit / venit are praes. and perf.: both are right (grammar sheet 'goed leren').
          const macOn = !!(VL.store && VL.store.state && VL.store.state.settings.macrons);
          const other = t.id && M.analyse(t.form || t.t).find((r) => r.id === t.id && r.tijd && (!macOn || !t.mac || r.mac === t.mac) && fits(Object.assign({ wijs: "ind" }, r)));
          const wrong = other ? [] : rows.map(([k]) => k).filter((k) => String(pick[k]) !== String(want[k]));
          if (!wrong.length) {
            rows.forEach(([k]) => segs[k].forEach((x) => { if (x.classList.contains("sel")) x.classList.add("right"); }));
            addLabel(i, "PV " + verbDet(t), "pv");
            b.classList.remove("sel");
            left.splice(left.indexOf(i), 1);
            const det = M.determineVerb({ vox: t.vox, tijd: t.tijd, pers: t.pers, num: t.num, lemma: t.noLemma ? null : t.lemma });
            good(`Juist: ${t.t} = ${det}` + (other && !fits(want) ? ` Ook goed: zonder tekst kan het ook ${M.determineVerb(Object.assign({}, other, { lemma: null }))} zijn; de zin bepaalt het.` : ""));
            setPrimary("Controleer", null, false);
            return later(() => (left.length ? ask() : next()), 900);
          }
          wrong.forEach((k) => segs[k].forEach((x) => { if (x.classList.contains("sel")) { x.classList.remove("sel"); x.classList.add("wrong"); } delete pick[k]; }));
          let rule = "R3";
          if (wrong.includes("num")) rule = "R3";
          else if (wrong.includes("tijd")) rule = t.tijd === "perf" || pick.tijd === "perf" ? "R9" : "R10";
          else if (wrong.includes("vox")) rule = "R8";
          miss("s1", rule, TE.verbLine(t), panel, "Kijk nog eens naar de uitgang.");
          setPrimary("Controleer", check, false);
        }
      };
      ask();
    };

    function clausePv(c) { return pvs.find((i) => T[i].cl === c); }

    STEPS.s2 = () => {
      let ci = 0;
      const ask = () => {
        if (ci >= clauseOrder.length) return goNext(500);
        const c = clauseOrder[ci];
        const pv = T[clausePv(c)];
        const need = T.map((t, i) => (t.cl === c && t.fn === "O" ? i : -1)).filter((i) => i >= 0);
        q.innerHTML = "";
        q.append(`Stap 2 · Wie of wat `, el("span", { class: "lat" }, pv.t), `? Tik op het onderwerp.`);
        panel.innerHTML = "";
        const none = el("button", { class: "btn ghost", type: "button" }, "Geen nominatief: hij/zij");
        panel.append(none);
        VL.ui.setOptions([none]);
        st.solve = () => { if (need.length) st.onTap(need[0], chips[need[0]]); else none.click(); };
        st.explain = () => (need.length
          ? { answer: `${T.filter((t) => t.cl === c && t.fn === "O").map((t) => t.t).join(" + ")} is het onderwerp van ${pv.t}`, rule: "R1", line: TE.caseLine(T[need[0]]) }
          : { answer: `geen nominatief: het onderwerp zit in de uitgang van ${pv.t} ('${TE.subjectPronoun(pv.pers, pv.num)}')`, rule: "R4" });
        none.addEventListener("click", () => {
          if (none.disabled) return;
          if (!need.length) {
            none.disabled = true;
            addLabel(clausePv(c), "O: " + TE.subjectPronoun(pv.pers, pv.num), "o");
            good(`Juist: geen nominatief. Het onderwerp zit in de uitgang van ${pv.t}: '${TE.subjectPronoun(pv.pers, pv.num)}'.`);
            ci++;
            st.onTap = null;
            return later(ask);
          }
          miss("s2", "R1", `Er staat wel een nominatief bij ${pv.t}. Zoek een woord in de nominatief met hetzelfde getal (${pv.num}.).`, none, "Er is wel een onderwerp.");
        });
        st.onTap = (i, b) => {
          if (need.includes(i)) {
            need.splice(need.indexOf(i), 1);
            addLabel(i, "O", "o");
            if (need.length) return good("Juist! Er is nog een onderwerp.");
            good(`Juist: ${T.filter((t) => t.cl === c && t.fn === "O").map((t) => t.t).join(" + ")} is het onderwerp van ${pv.t}.`);
            none.disabled = true;
            ci++;
            st.onTap = null;
            return later(ask);
          }
          if (st.labels[i].some((l) => l.cls === "o")) return;
          const t = T[i];
          const noSubj = !T.some((u) => u.cl === c && u.fn === "O");
          const line = t.cas === "acc" ? `${t.t} is een accusatief (${M.CASE_LABEL[t.cas]} ${t.num}.): dat is het LV, niet het onderwerp.`
            : t.cas ? TE.caseLine(t) : `${t.t} is geen nominatief.`;
          miss("s2", noSubj ? "R4" : "R1", line, b, noSubj ? "Dit is niet het onderwerp." : "Dit is niet het onderwerp.");
        };
      };
      ask();
    };

    STEPS.s3 = () => {
      let ci = 0;
      const ask = () => {
        if (ci >= clauseOrder.length) return goNext(500);
        const c = clauseOrder[ci];
        const pv = T[clausePv(c)];
        const need = T.map((t, i) => (t.cl === c && t.fn === "LV" ? i : -1)).filter((i) => i >= 0);
        // Name every verb of the clause (t2-09: incitatur ... abducit) and ask neutrally: "Wie of wat wordt
        // sunt?" made no sense for esse or a passive, where there is no LV.
        const verbs = pvs.filter((k) => T[k].cl === c).map((k) => T[k].t);
        q.innerHTML = "";
        q.append("Stap 3 · Zoek het lijdend voorwerp bij ", el("span", { class: "lat" }, verbs.join(" / ")), ". Is er geen? Kies dan Geen LV.");
        panel.innerHTML = "";
        const none = el("button", { class: "btn ghost", type: "button" }, "Geen LV");
        panel.append(none);
        VL.ui.setOptions([none]);
        st.solve = () => { if (need.length) st.onTap(need[0], chips[need[0]]); else none.click(); };
        const why = pv.vox === "passief" ? ` (${pv.t} is passief: het onderwerp ondergaat de handeling)` : ["esse", "posse"].includes(pv.lemma) ? ` (${pv.t} is een vorm van ${pv.lemma})` : "";
        st.explain = () => (need.length
          ? { answer: `${T.filter((t) => t.cl === c && t.fn === "LV").map((t) => t.t).join(" + ")} is het lijdend voorwerp`, rule: "R1", line: TE.caseLine(T[need[0]]) }
          : { answer: `geen lijdend voorwerp${why}`, line: `Kaart 1, stap 2: ${TE.CARD1_FN.acc}.` });
        none.addEventListener("click", () => {
          if (none.disabled) return;
          if (!need.length) {
            none.disabled = true;
            good(`Juist: geen lijdend voorwerp${why}.`); ci++; st.onTap = null; return later(ask);
          }
          miss("s3", "R1", `Er staat een accusatief zonder voorzetsel bij ${verbs.join(" / ")}.`, none, "Er is wel een LV.");
        });
        st.onTap = (i, b) => {
          if (need.includes(i)) {
            need.splice(need.indexOf(i), 1);
            addLabel(i, "LV", "lv");
            if (need.length) return good("Juist! Er is nog een LV.");
            good("Juist!");
            none.disabled = true;
            ci++;
            st.onTap = null;
            return later(ask);
          }
          if (st.labels[i].some((l) => l.cls === "lv" || l.cls === "o")) return;
          const t = T[i];
          const prep = t.prep != null ? T[t.prep] : null;
          if (prep && t.cas === "acc") return miss("s3", ["in", "sub"].includes(prep.lemma) ? "R5" : "R1", `${t.t} staat na het voorzetsel ${prep.t}: dan is het geen LV maar een BWB.`, b, "Dit is geen LV.");
          miss("s3", "R1", t.cas ? TE.caseLine(t) : `${t.t} is geen accusatief.`, b, "Dit is geen LV.");
        };
      };
      ask();
    };

    function fnPool(t) {
      const others = T.filter((u, j) => j !== T.indexOf(t) && u.cas && !u.adj && (u.pos === "subst" || u.pos === "naam") && u !== T[t.bij]);
      switch (t.cas) {
        case "nom": return ["O", "NWD", "aanspreking", "LV"].concat(t.fn === "BIJST" ? [] : []);
        case "gen": return ["MV", "LV", "BWB van middel"].concat(others.slice(0, 2).map((u) => `BVB bij ${u.lemma}`));
        case "dat": return ["LV", "BWB van middel", "BVB", "O"];
        case "acc": return t.prep != null ? ["BWB van richting", "BWB van plaats", "BWB van tijdsduur", "BWB van tijdstip", "BWB van oorzaak", "LV"] : ["LV", "MV", "BWB van richting", "O"];
        case "abl": return ["BWB van middel", "BWB van wijze", "BWB van oorzaak", "BWB van tijdstip", "BWB van plaats", "BWB van handelend persoon", "BWB van begeleiding", "BWB van verwijdering"];
        case "voc": return ["O", "LV", "NWD"];
        default: return ["O", "LV", "MV"];
      }
    }

    STEPS.s4 = () => {
      const groups = T.map((t, i) => (t.cas && !t.adj && t.fn && t.fn !== "O" && t.fn !== "LV" ? i : -1)).filter((i) => i >= 0);
      if (!groups.length) return false;
      let gi = 0;
      const ask = () => {
        if (gi >= groups.length) return goNext(500);
        const i = groups[gi];
        const t = T[i];
        st.curTok = i;
        const grp = [i].concat(t.prep != null ? [t.prep] : []).concat(T.map((u, j) => (u.adj && u.bij === i ? j : -1)).filter((j) => j >= 0));
        focus(grp);
        q.innerHTML = "";
        q.append(`Stap 4 · De rest (${gi + 1}/${groups.length}) · Welke naamval heeft `, el("span", { class: "lat" }, t.t), "?");
        panel.innerHTML = "";
        st.solve = () => { const b = panel.querySelector(`.opt[data-v="${t.cas}"]`); if (b && !b.disabled) b.click(); };
        st.explain = () => {
          const m = TE.caseMistake(t, null, T), f2 = TE.fnMistake(t, T), kw = TE.keyWord(t, T);
          return { answer: `${t.t} = ${M.CASE_LABEL[t.cas]} ${t.num}., ${fnText(t, T)}`, rule: m.rule || f2.rule, line: m.line, more: f2.line + (kw ? ` In het Nederlands: '${kw}'.` : "") };
        };
        st.wrongValue = t.cas;
        VL.ui.options(panel, CASE_OPTS.map((c) => ({ label: M.CASE_NAME[c], value: c })), (v, b) => {
          if (v === t.cas) {
            lockPanel();
            b.classList.add("right");
            return askFn(i, t);
          }
          b.classList.add("wrong");
          b.disabled = true;
          const m = TE.caseMistake(t, v, T);
          miss("s4", m.rule, m.line, b, `${t.t} is geen ${M.CASE_NAME[v]}.`);
        });
      };
      const askFn = (i, t) => {
        clearFb();
        const correct = fnText(t, T);
        const pool = VL.u.uniq(fnPool(t).filter((x) => x !== correct));
        const opts = VL.u.shuffle([correct].concat(VL.u.shuffle(pool).slice(0, 3)));
        q.innerHTML = "";
        q.append(`${M.CASE_NAME[t.cas]} ${t.num}. · Welke functie heeft `, el("span", { class: "lat" }, t.t), "?");
        panel.innerHTML = "";
        st.solve = () => { const b = [...panel.querySelectorAll(".opt")].find((x) => x.dataset.v === correct); if (b && !b.disabled) b.click(); };
        st.explain = () => { const f2 = TE.fnMistake(t, T), kw = TE.keyWord(t, T); return { answer: `${t.t} = ${correct}`, rule: f2.rule, line: f2.line, more: kw ? `In het Nederlands: '${kw}'.` : null, tip: "fn" }; };
        st.wrongValue = correct;
        VL.ui.options(panel, opts.map((o) => ({ label: o, value: o })), (v, b) => {
          if (v === correct) {
            lockPanel();
            b.classList.add("right");
            const kw = TE.keyWord(t, T);
            setLabels(i, st.labels[i].concat([{ text: `${M.CASE_LABEL[t.cas]} ${t.num}.`, cls: FN_CLASS[t.fn] }, { text: correct, cls: FN_CLASS[t.fn] }], kw ? [{ text: kw, cls: "key" }] : []));
            good(kw ? `Juist! In het Nederlands: '${kw}'.` : "Juist!");
            gi++;
            return later(ask, 900);
          }
          b.classList.add("wrong");
          b.disabled = true;
          const m = TE.fnMistake(t, T);
          miss("s4", m.rule, m.line, b, `${t.t} is geen ${v}.`);
        }, { cols: 1 });
      };
      ask();
    };

    STEPS.s5 = () => {
      const adjs = T.map((t, i) => (t.adj ? i : -1)).filter((i) => i >= 0);
      if (!adjs.length) return false;
      const left = adjs.slice();
      let sel = null;
      const ask = () => {
        st.curTok = null;
        sel = null;
        chips.forEach((c) => c.classList.remove("sel"));
        q.innerHTML = "";
        q.append(`Stap 5 · Tik op een adjectief (nog ${left.length}).`);
      };
      st.solve = () => { if (!left.length) return; if (sel == null) st.onTap(left[0], chips[left[0]]); else st.onTap(T[sel].bij, chips[T[sel].bij]); };
      st.explain = () => {
        if (!left.length) return null;
        const a = T[sel != null ? sel : left[0]], n = T[a.bij];
        return { answer: `${a.t} hoort bij ${n.t}`, rule: "R2", line: `${a.t} en ${n.t} zijn allebei ${M.CASE_LABEL[n.cas]} ${n.num}.` };
      };
      st.onTap = (i, b) => {
        if (sel == null) {
          if (left.includes(i)) {
            sel = i;
            st.curTok = i;
            b.classList.add("sel");
            q.innerHTML = "";
            q.append("Bij welk substantief hoort ", el("span", { class: "lat" }, T[i].t), "?");
            return;
          }
          if (adjs.includes(i)) return;
          return miss("s5", "R2", `${T[i].t} is geen adjectief. Een adjectief zegt iets over een substantief (bv. magnus, pulcher, fortis, hic, meus).`, b, "Kies eerst een adjectief.");
        }
        if (i === sel) return ask();
        const a = T[sel];
        if (i === a.bij) {
          st.links.push([sel, i]);
          addLabel(sel, "adj.", "adj");
          left.splice(left.indexOf(sel), 1);
          const n = T[i];
          good(`Juist: ${a.t} en ${n.t} zijn allebei ${M.CASE_LABEL[n.cas]} ${n.num}.`);
          if (!left.length) { st.onTap = null; return goNext(900); }
          return st.pass ? later(ask, 0) : ask(); // after a pass: read first, then the next adjective
        }
        const n = T[i];
        const g = n.id && M.byId(n.id);
        const line = `${a.t} = ${M.CASE_LABEL[a.cas]} ${a.num}.` + (n.cas ? ` ${n.t} = ${M.CASE_LABEL[n.cas]} ${n.num}.${g && g.genus ? " " + M.GENUS_LABEL[g.genus] : ""}` : "") + " Zoek dezelfde naamval, hetzelfde getal en genus.";
        miss("s5", "R2", line, b, "Dit past niet.");
      };
      ask();
    };

    STEPS.ref = () => {
      const refs = T.map((t, i) => (t.ref != null ? i : -1)).filter((i) => i >= 0);
      if (!refs.length) return false;
      let ri = 0;
      const ask = () => {
        if (ri >= refs.length) return goNext(400);
        const i = refs[ri];
        const t = T[i];
        focus([i]);
        const name = (u) => `${u.t} (${(VL.morph.byId(u.id) || {}).nl ? [].concat(VL.morph.byId(u.id).nl)[0] : u.lemma})`;
        const nouns = T.filter((u, j) => j !== i && u.cas && !u.adj && ["subst", "naam"].includes(u.pos));
        let correct, opts;
        if (typeof t.ref === "number") {
          correct = name(T[t.ref]);
          opts = [correct].concat(nouns.filter((u) => u !== T[t.ref]).map(name)).concat(["iemand buiten de zin"]);
        } else {
          correct = t.ref;
          opts = [correct].concat(nouns.map(name));
        }
        opts = VL.u.shuffle(VL.u.uniq(opts).slice(0, 4));
        if (!opts.includes(correct)) opts[0] = correct;
        q.innerHTML = "";
        q.append("Naar wie verwijst ", el("span", { class: "lat" }, t.t), "?");
        panel.innerHTML = "";
        st.solve = () => { const b = [...panel.querySelectorAll(".opt")].find((x) => x.dataset.v === correct); if (b && !b.disabled) b.click(); };
        st.explain = () => ({ answer: `${t.t} verwijst naar ${correct}`, rule: "R11",
          line: t.refl ? `${t.t} is reflexief: het wijst naar het onderwerp van de zin.` : `${t.t} is niet-reflexief: het wijst naar iemand anders dan het onderwerp. Kijk naar genus en getal (Kaart 3).` });
        VL.ui.options(panel, opts.map((o) => ({ label: o, value: o })), (v, b) => {
          if (v === correct) {
            lockPanel();
            b.classList.add("right");
            addLabel(i, "→ " + (typeof t.ref === "number" ? T[t.ref].t : t.ref), "ref");
            good(t.refl ? `Juist: ${t.t} is reflexief en wijst naar het onderwerp.` : `Juist: ${t.t} is niet-reflexief.`);
            ri++;
            return later(ask, 900);
          }
          b.classList.add("wrong");
          b.disabled = true;
          const line = t.refl ? `${t.t} is reflexief: het wijst naar het onderwerp van de zin.` : `${t.t} is niet-reflexief: het wijst naar iemand anders dan het onderwerp. Kijk naar genus en getal (Kaart 3).`;
          miss("ref", "R11", line, b, "Kijk nog eens.");
        }, { cols: 1 });
      };
      ask();
    };

    STEPS.snel = () => {
      q.innerHTML = "";
      q.append("Stap 1-3 · Sleep PV, O en LV naar de juiste woorden.");
      const placed = T.map(() => new Set());
      let armed = null;
      const pal = el("div", { class: "palette" });
      const chipsL = ["PV", "O", "LV"].map((lab) => {
        const c = el("button", { class: "chip " + lab.toLowerCase(), type: "button" }, lab);
        c.addEventListener("click", () => { armed = armed === lab ? null : lab; chipsL.forEach((x) => x.classList.toggle("sel", x.textContent === armed)); });
        dragify(c, lab);
        pal.append(c);
        return c;
      });
      panel.append(pal, el("p", { class: "small muted" }, "Tik op een label en daarna op een woord, of sleep het. Tik op een label op een woord om het weg te halen. Geen onderwerp? Dan zet je geen O."));
      const render = () => {
        T.forEach((_, i) => {
          st.labels[i] = [...placed[i]].map((l) => ({ text: l, cls: l.toLowerCase() + " removable" }));
        });
        renderLabels();
        setPrimary("Controleer", check, placed.some((p) => p.size));
      };
      const put = (i, lab) => {
        if (placed[i].has(lab)) placed[i].delete(lab); else placed[i].add(lab);
        render();
      };
      st.onTap = (i) => {
        if (armed) return put(i, armed);
        if (placed[i].size) { placed[i].clear(); render(); }
      };
      function dragify(c, lab) {
        c.addEventListener("pointerdown", (ev) => {
          const ghost = el("div", { class: "chip ghost " + lab.toLowerCase() }, lab);
          let moved = false;
          const move = (e) => {
            if (!moved && Math.hypot(e.clientX - ev.clientX, e.clientY - ev.clientY) < 6) return;
            if (!moved) { moved = true; document.body.append(ghost); }
            ghost.style.left = e.clientX - 30 + "px";
            ghost.style.top = e.clientY - 22 + "px";
          };
          const up = (e) => {
            document.removeEventListener("pointermove", move);
            document.removeEventListener("pointerup", up);
            if (!moved) return;
            ghost.remove();
            const target = document.elementFromPoint(e.clientX, e.clientY);
            const w = target && target.closest && target.closest(".w");
            if (w && sent.contains(w)) put(+w.dataset.i, lab);
          };
          document.addEventListener("pointermove", move);
          document.addEventListener("pointerup", up);
        });
      }
      st.solve = () => {
        T.forEach((t, i) => { placed[i] = new Set([t.pv ? "PV" : null, t.fn === "O" ? "O" : null, t.fn === "LV" ? "LV" : null].filter(Boolean)); });
        render();
        check();
      };
      st.explain = () => {
        const names = (pred, none) => T.filter(pred).map((t) => t.t).join(", ") || none;
        return { answer: `PV: ${names((t) => t.pv, "geen")} · O: ${names((t) => t.fn === "O", "geen nominatief (hij/zij)")} · LV: ${names((t) => t.fn === "LV", "geen")}`, rule: "R1",
          line: "Kaart 3, stappenplan stap 1 tot 3: eerst de persoonsvorm, dan de nominatief (O), dan de accusatief zonder voorzetsel (LV)." };
      };
      function check() {
        const want = T.map((t) => new Set([t.pv ? "PV" : null, t.fn === "O" ? "O" : null, t.fn === "LV" ? "LV" : null].filter(Boolean)));
        let first = null;
        T.forEach((t, i) => {
          [...placed[i]].forEach((lab) => {
            if (!want[i].has(lab)) {
              placed[i].delete(lab);
              if (!first) {
                let rule = lab === "PV" ? "R3" : "R1";
                if (lab === "O" && !T.some((u) => u.cl === t.cl && u.fn === "O")) rule = "R4";
                first = { i, rule, line: lab === "PV" ? `${t.t} is geen persoonsvorm.` : t.cas ? TE.caseLine(t) : `${t.t} is geen ${lab === "O" ? "onderwerp" : "lijdend voorwerp"}.`, title: `${t.t} is geen ${lab}.` };
              }
            }
          });
        });
        if (!first) {
          const missing = T.map((t, i) => [...want[i]].filter((l) => !placed[i].has(l)).map((l) => [i, l])).flat();
          if (missing.length) {
            const [i, lab] = missing[0];
            first = { i, rule: lab === "PV" ? "R3" : "R1", line: `Er ontbreekt nog een ${lab}.`, title: `Er ontbreekt nog een ${lab}.`, noShake: true };
          }
        }
        if (first) {
          render();
          return miss("snel", first.rule, first.line, first.noShake ? panel : chips[first.i], first.title);
        }
        good("Juist: PV, O en LV staan goed.");
        setPrimary("Controleer", null, false);
        st.onTap = null;
        autoFill(3); goNext(800);
      }
      render();
    };

    STEPS.s6 = () => {
      const tiles = [];
      const key = (w) => VL.u.norm(w);
      const rightTexts = new Set(s.nl.map((c) => key(c.w)));
      s.nl.forEach((c, ci) => {
        tiles.push({ w: c.w, src: c.src, chunk: ci });
        // A wrong tile that looks exactly like a right one would be a trap nobody can see: leave it out.
        (c.alt || []).filter((a) => !rightTexts.has(key(a.w))).forEach((a) => tiles.push({ w: a.w, src: c.src, chunk: null, err: a.err }));
      });
      const order = VL.u.shuffle(tiles.map((_, i) => i));
      const placedIdx = [];
      q.innerHTML = "";
      q.append(st.mode === "meester" ? "👑 Vertaal de zin." : "Stap 6 · Bouw de vertaling. Elk Latijns woord krijgt een vinkje.");
      const line = el("div", { class: "answer-line", "data-empty": "Tik op de tegels hieronder." });
      const bank = el("div", { class: "tile-bank" });
      panel.append(line, bank);
      const tileBtns = order.map((ti) => {
        const b = el("button", { class: "tile", type: "button" }, tiles[ti].w);
        b.addEventListener("click", () => { placedIdx.push(ti); render(); });
        bank.append(b);
        return [ti, b];
      });
      const render = () => {
        line.innerHTML = "";
        placedIdx.forEach((ti, k) => {
          const b = el("button", { class: "tile" + (tiles[ti].bad ? " wrong" : ""), type: "button" }, tiles[ti].w);
          b.addEventListener("click", () => { placedIdx.splice(k, 1); tiles[ti].bad = false; render(); });
          line.append(b);
        });
        tileBtns.forEach(([ti, b]) => b.classList.toggle("used", placedIdx.includes(ti)));
        const ticked = new Set(placedIdx.flatMap((ti) => tiles[ti].src));
        chips.forEach((c, i) => c.classList.toggle("ticked", ticked.has(i)));
        setPrimary("Controleer", check, T.every((_, i) => ticked.has(i)));
      };
      st.solve = () => {
        placedIdx.length = 0;
        s.nl.forEach((_, ci) => placedIdx.push(tiles.findIndex((x) => x.chunk === ci)));
        render();
        check();
      };
      // A pass on the translation is a miss on every rule the sentence trains.
      st.explain = () => ({ answer: s.nlFull, rules: s.rules, rule: s.rules[0] || null, line: "Kaart 3, stappenplan stap 6: elk Latijns woord krijgt een vinkje en de zin is goed Nederlands." });
      function check() {
        const alt = placedIdx.find((ti) => tiles[ti].chunk == null);
        if (alt != null) {
          const tl = tiles[alt];
          tl.bad = true;
          render();
          const rr = VL.ruleById[tl.err];
          if (st.mode === "meester" && !st.fellBack && rr && rr.step < 6) return fallBack(tl);
          return miss("s6", tl.err, `'${tl.w}' klopt niet. Haal die tegel weg en kies een betere.`, line, "Bijna!");
        }
        const chunksPlaced = placedIdx.map((ti) => tiles[ti].chunk);
        // Compare the words, not the tile numbers: t2-04 has three tiles 'noch'; any of them may go first.
        const said = placedIdx.map((ti) => key(tiles[ti].w)).join("|");
        const okOrder = chunksPlaced.length === s.nl.length && s.orders.some((o) => o.map((ci) => key(s.nl[ci].w)).join("|") === said);
        if (okOrder) {
          chips.forEach((c) => c.classList.add("ticked"));
          good("Juist vertaald!");
          setPrimary("Controleer", null, false);
          return goNext(700);
        }
        st.orderMisses++;
        const extra = new Set(chunksPlaced).size !== chunksPlaced.length ? "Je gebruikt een tegel twee keer." : "Kijk naar de Nederlandse woordvolgorde.";
        const show = st.orderMisses >= 2 ? ` Zo kan het: ${s.nlFull}` : "";
        miss("s6", null, `Kaart 3, stappenplan stap 6: is het goed Nederlands? ${extra}${show}`, line, "De volgorde klopt nog niet.");
      }
      function fallBack(tl) {
        const rule = tl.err;
        const start = Math.max(1, VL.ruleById[rule].step);
        st.mistakes.push({ step: "s6", rule });
        st.fellBack = true;
        VL.sound.play("bad");
        VL.ui.shake(line);
        st.mode = "stap";
        const seq = ["s1", "s2", "s3", "s4", "s5", "ref", "s6", "review"];
        const from = seq.findIndex((k) => STEP_OF[k] === start);
        st.steps = st.steps.slice(0, st.si + 1).concat(seq.slice(from));
        autoFill(start - 1);
        chips.forEach((c) => c.classList.remove("ticked"));
        showFb("bad", { title: `'${tl.w}' klopt niet. We gaan terug naar stap ${start}: ${STEP_NAMES[start - 1]}.`, rule });
        setPrimary("Controleer", null, false);
        goNext(1800);
      }
      render();
    };

    STEPS.review = () => {
      autoFill(5);
      q.innerHTML = "";
      q.append("Bekijk je ontleding nog even.");
      clearFb();
      const nlBox = el("div", { class: "card" }, el("h3", null, "Vertaling"), el("p", { style: "font-size:1.15rem" }, s.nlFull),
        el("p", { class: "small muted", "data-refhost": "" }, "Regels in deze zin: ", s.rules.map((r) => VL.refs.chip(r))));
      const laBox = el("div", { class: "card" }, el("h3", null, "Latijn"), el("p", { class: "lat", style: "font-size:1.2rem" }, s.la));
      const timer = el("div", { class: "timer" }, el("i"));
      panel.append(el("div", { class: "review" }, laBox, nlBox), timer);
      setPrimary("Verder", () => finish(), false);
      st.solve = () => { if (!primary.disabled) primary.click(); };
      const bar = timer.firstChild;
      bar.style.transition = `width ${3 * FAST}s linear`;
      requestAnimationFrame(() => { bar.style.width = "100%"; });
      later(() => { primary.disabled = false; }, 3000);
    };

    function finish() {
      if (st.finished) return;
      st.finished = true;
      if (ro) ro.disconnect();
      const rules = VL.u.uniq(st.mistakes.map((m) => m.rule).filter(Boolean));
      const clean = st.mistakes.length === 0 && !st.fellBack;
      const missed = new Set(st.mistakes.map((m) => STEP_OF[m.step]));
      const ran = new Set(st.ran.map((k) => STEP_OF[k]));
      if (st.ran.includes("snel")) [1, 2, 3].forEach((n) => ran.add(n));
      const cleanSteps = [...ran].filter((n) => !missed.has(n) && !(st.ran.includes("snel") && n <= 3 && st.mistakes.some((m) => m.step === "snel"))).sort();
      recordRun(s, st.startMode, clean);
      if (api && api.done) api.done({ firstTry: clean, rules, trained: s.rules, topics: ["ontleding"].concat(s.topics), mode: st.startMode, hints: st.hints, fellBack: st.fellBack, cleanSteps, passes: st.passes });
    }

    st.steps = st.mode === "stap" ? ["s1", "s2", "s3", "s4", "s5", "ref", "s6", "review"]
      : st.mode === "snel" ? ["snel", "s4x", "s6", "review"].filter((k) => k !== "s4x")
        : ["s6", "review"];
    if (st.mode === "meester") autoFill(0);
    next();
  }

  VL.ontleding = { play, modeFor, ruleKey, MODES, STEP_NAMES };
})();
