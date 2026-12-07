// Lesson runner, result screen, boss fights and the Proefexamen.
(function () {
  "use strict";
  const VL = (window.VL = window.VL || {});
  const { el } = VL.u;
  const G = () => VL.game;
  VL.screens = VL.screens || {};

  // Plays a list of item ids. opts: { title, ids, nodeId, k, mode, modes ({ id: ontleding mode }), timer (seconds),
  //   banner(id, index) -> node shown above the item, onEnd(summary) }
  function runner(body, opts) {
    const queue = opts.ids.map((id) => ({ id, repeat: false }));
    const sum = { nodeId: opts.nodeId || null, k: opts.k == null ? null : opts.k, total: 0, firstTry: 0, passed: 0, xpGained: 0, mistakes: [], badges: [], perRule: {}, items: [] };
    let idx = 0;
    const bar = el("div", { class: "progress", role: "progressbar", "aria-valuemin": 0, "aria-valuemax": queue.length }, el("i", { style: "width:0%" }));
    const combo = el("span", { class: "pill hidden" });
    const clock = el("span", { class: "pill hidden" });
    const quit = el("button", { class: "iconbtn", type: "button", "aria-label": "Stop de les" }, "✕");
    quit.addEventListener("click", () => VL.ui.modal(el("p", null, "Wil je stoppen? Je XP blijft bewaard."), [{ label: "Verder oefenen", ghost: true }, { label: "Stoppen", onClick: () => { location.hash = opts.back || "#/home"; } }]));
    const head = el("div", { class: "ex-head" }, quit, bar, clock, combo);
    const host = el("div");
    body.append(head, host);
    let ended = false;
    let t0 = Date.now();
    let iv = null;
    if (opts.timer) {
      clock.classList.remove("hidden");
      const tick = () => {
        const left = Math.max(0, opts.timer - Math.round((Date.now() - t0) / 1000));
        clock.textContent = `⏱ ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
        if (!document.body.contains(clock)) clearInterval(iv);
        else if (left <= 0) { clearInterval(iv); finish(true); }
      };
      tick();
      iv = setInterval(tick, 1000);
    }
    const next = () => {
      if (ended) return;
      const firstPass = queue.filter((q) => !q.repeat).length;
      bar.firstChild.style.width = Math.round((100 * Math.min(idx, queue.length)) / queue.length) + "%";
      bar.setAttribute("aria-valuenow", idx);
      if (idx >= queue.length) return finish(false);
      const q = queue[idx];
      const item = VL.ex.fromId(q.id);
      host.innerHTML = "";
      if (!item) { idx++; return next(); }
      if (item.type === "T1") item.mode = (opts.modes && opts.modes[q.id]) || opts.mode || VL.ontleding.modeFor(VL.bank.get(item.key));
      const banner = opts.banner && !q.repeat ? opts.banner(q.id, idx) : null;
      if (banner) host.append(banner);
      if (q.repeat) host.append(VL.ui.feedback("info", { title: "Herkansing: deze vraag ging eerder fout." }));
      VL.ex.play(host, item, {
        done(res) {
          const out = G().recordItem(item, res, { repeat: q.repeat });
          sum.xpGained += out.xp;
          if (!q.repeat) {
            sum.total++;
            if (res.passes) sum.passed++;
            if (res.firstTry) sum.firstTry++;
            else { sum.mistakes.push({ id: q.id, rules: res.rules, desc: item.desc }); if (!opts.noRepeat) queue.push({ id: q.id, repeat: true }); }
            (res.trained || item.rules || []).forEach((r) => { const pr = (sum.perRule[r] = sum.perRule[r] || { n: 0, ok: 0 }); pr.n++; if (!res.rules.includes(r)) pr.ok++; });
            sum.items.push({ id: q.id, firstTry: res.firstTry, passed: !!res.passes, rules: res.rules, res });
          }
          sum.badges.push(...out.badges);
          combo.classList.toggle("hidden", out.combo < 3);
          combo.textContent = `🔥 ${out.combo}${out.mult > 1 ? " ×" + out.mult : ""}`;
          if (out.combo === 5 || out.combo === 10) VL.sound.play("combo");
          VL.ui.toast(`+${out.xp} XP${out.hydra === "cut" ? " · Hydra-kop afgehakt!" : ""}`, 1100);
          if (opts.onItem) opts.onItem(item, res, sum);
          idx++;
          if (opts.stopWhen && opts.stopWhen()) return finish(false);
          next();
        },
      });
    };
    function finish(timeout) {
      if (ended) return;
      ended = true;
      if (iv) clearInterval(iv);
      sum.seconds = Math.round((Date.now() - t0) / 1000);
      sum.timeout = timeout;
      opts.onEnd(sum);
    }
    next();
    return { finish: () => finish(false) };
  }

  function resultScreen(body, sum, r, opts) {
    body.innerHTML = "";
    VL.sound.play(r.stars >= 2 ? "win" : "good");
    const starRow = el("div", { style: "font-size:2.6rem;text-align:center;letter-spacing:6px", "aria-label": `${r.stars} sterren` }, [1, 2, 3].map((i) => el("span", { style: i <= r.stars ? "" : "opacity:.2;filter:grayscale(1)" }, "⭐")));
    const card = el("div", { class: "card pop", style: "text-align:center" },
      VL.ui.lupa(r.stars === 3 ? "cheer" : r.stars >= 1 ? "happy" : "encourage", 96), el("h2", null, r.stars === 3 ? "Perfect!" : r.stars === 2 ? "Heel goed!" : r.stars === 1 ? "Goed gedaan!" : "Les klaar: oefening baart kunst!"),
      starRow,
      el("p", null, `${sum.firstTry}/${sum.total} in één keer juist${sum.passed ? ` · ${sum.passed} keer 'Weet ik niet'` : ""}`),
      el("p", null, `⭐ +${sum.xpGained + r.bonus} XP${r.bonus ? ` (waarvan ${r.bonus} bonus voor een foutloze les)` : ""} · 🪙 +${r.denarii} denarii`),
      r.fireLit ? el("p", null, `🔥 Het vuur van Vesta brandt: ${VL.store.state.streak.count} dag(en)!`) : null,
      r.rankUp ? el("p", { style: "font-weight:800;color:var(--terra-d)" }, `Nieuwe rang: ${r.rankUp}!`) : null);
    body.append(card);
    const badges = VL.u.uniq(sum.badges.concat(r.badges));
    if (badges.length) {
      body.append(el("div", { class: "card" }, el("h3", null, "Nieuwe insignes"), el("div", { class: "badges" }, badges.map((id) => {
        const b = G().BADGES.find((x) => x.id === id);
        return el("div", { class: "badge pop" }, el("span", { class: "bi" }, b.icon), b.name);
      }))));
    }
    if (sum.mistakes.length) {
      body.append(el("div", { class: "card" }, el("h3", null, "Je fouten (ze gaan naar de Hydra)"),
        sum.mistakes.map((m) => el("div", { class: "lexrow", "data-refhost": "" }, m.rules.map((x) => VL.refs.chip(x)), " ", el("span", { class: "lat" }, m.desc || m.id)))));
    }
    body.append(el("div", { class: "row" },
      opts.again ? el("a", { class: "btn", href: opts.again }, opts.againLabel || "Volgende les") : null,
      el("a", { class: "btn ghost", href: opts.back || "#/home" }, "Terug naar de kaart")));
  }

  // ---------------------------------------------------------------------------
  // Lesson screen: #/les/<node>/<k> · #/les/hydra · #/les/regel/R5 · #/les/arena · #/les/orakel
  // ---------------------------------------------------------------------------
  VL.screens.les = {
    chrome(args) {
      const n = VL.curriculum.byId[args[0]];
      const t = n ? `${n.name} · les ${+args[1] + 1}${+args[1] === 3 ? " (controle)" : ""}` : args[0] === "hydra" ? "Hydra" : args[0] === "regel" ? `Oefen ${args[1]}` : args[0] === "orakel" ? "Orakel van de dag" : "Arena";
      return { title: t, noTabs: true, back: "#/home" };
    },
    render(body, args) {
      let ids = [], opts = {};
      const node = VL.curriculum.byId[args[0]];
      if (node) {
        const k = Math.max(0, Math.min(3, +args[1] || 0));
        ids = VL.lessons.compose(node, k);
        opts = { nodeId: node.id, k, back: "#/knoop/" + node.id, again: k < 3 ? `#/les/${node.id}/${k + 1}` : null };
      } else if (args[0] === "hydra") {
        ids = G().hydraDue().slice(0, 12);
        opts = { back: "#/hydra", noRepeat: false };
        if (!ids.length) { body.append(VL.ui.feedback("good", { title: "Geen koppen te verslaan vandaag. De Hydra slaapt." }), el("a", { class: "btn", href: "#/hydra" }, "Terug")); return; }
      } else if (args[0] === "regel") {
        ids = VL.lessons.ruleItems(args[1], 10, String(Date.now()));
        opts = { back: "#/arena" };
      } else if (args[0] === "orakel") {
        const q = G().ensureQuests();
        ids = ["T1:" + q.oracle.sid];
        opts = { mode: "meester", back: "#/home", noRepeat: true, oracle: true };
      } else {
        ids = VL.lessons.arenaMix(String(Date.now()));
        opts = { back: "#/arena", again: "#/les/arena?" + Date.now(), againLabel: "Nog een mix" };
      }
      runner(body, Object.assign({ ids }, opts, {
        onEnd(sum) {
          if (opts.oracle) {
            const q = VL.store.state.quests;
            if (sum.firstTry === sum.total && !q.oracle.done) {
              q.oracle.done = true;
              VL.store.state.xp += 30; VL.store.state.denarii += 10;
              if (!VL.store.state.badges.oracle) { VL.store.state.badges.oracle = VL.u.today(); sum.badges.push("oracle"); }
              VL.ui.toast("Het orakel spreekt: +30 XP, +10 denarii!");
            }
          }
          const r = G().finishLesson(sum);
          resultScreen(body, sum, r, opts);
        },
      }));
    },
  };

  // ---------------------------------------------------------------------------
  // Boss fight: passage questions (T19), then six heads = the six steps
  // ---------------------------------------------------------------------------
  VL.screens.boss = {
    chrome(args) { const n = VL.curriculum.byId[args[0]]; return { title: n ? n.name : "Baas", noTabs: true, back: "#/home" }; },
    render(body, args) {
      const node = VL.curriculum.byId[args[0]];
      if (!node || !node.boss) { body.append(el("p", null, "Onbekende baas.")); return; }
      const b = node.boss;
      const plan = VL.lessons.bossPlan(node);
      let sentences = plan.sentences.length ? plan.sentences : VL.bank.all().filter((s) => !s.text).map((s) => s.id).slice(0, 6);
      // Prefer unseen sentences, but always include sentences that exercise all six steps,
      // so every head can be cut.
      const rich = (id) => { const s = VL.bank.get(id); return s && s.tokens.some((t) => t.adj) && s.tokens.some((t) => t.cas && !t.adj && t.fn && t.fn !== "O" && t.fn !== "LV"); };
      const seen = (id) => !!VL.store.state.items["T1:" + id];
      const ordered = sentences.filter((id) => !seen(id) && rich(id))
        .concat(sentences.filter((id) => seen(id) && rich(id)).slice(0, 2))
        .concat(sentences.filter((id) => !seen(id) && !rich(id)));
      sentences = VL.u.uniq(ordered.length ? ordered : sentences).slice(0, 6);
      const cut = new Set();
      const headsEl = el("div", { class: "scylla", "aria-label": "koppen" });
      const drawHeads = () => {
        headsEl.innerHTML = "";
        VL.ontleding.STEP_NAMES.forEach((n, i) => headsEl.append(el("span", { class: cut.has(i + 1) ? "cut" : "", title: `kop ${i + 1}: ${n}` }, b.icon)));
      };
      drawHeads();
      const intro = el("div", { class: "card", style: "text-align:center" },
        el("div", { style: "font-size:3.5rem" }, b.icon), el("h2", null, node.name), headsEl,
        el("p", null, b.text ? "Eerst beantwoord je vragen over de tekst. Daarna ontleed je zinnen. Elke foutloze stap (1 tot 6) hakt een kop af." : "Ontleed de zinnen. Elke foutloze stap (1 tot 6) hakt een kop af."),
        el("p", { class: "small muted" }, VL.ontleding.STEP_NAMES.map((n, i) => `${i + 1} ${n}`).join(" · ")));
      const start = el("button", { class: "btn wide", type: "button" }, "Ten strijde!");
      body.append(intro, start);
      VL.ui.setPrimary(start);
      start.addEventListener("click", () => {
        body.innerHTML = "";
        const top = el("div", { class: "card", style: "padding:8px" }, headsEl);
        body.append(top);
        const inner = el("div");
        body.append(inner);
        const all = plan.questions.concat(sentences.map((id) => "T1:" + id));
        runner(inner, {
          ids: all, mode: "stap", noRepeat: true, back: "#/home",
          stopWhen: () => cut.size === 6, // all heads cut: the fight is over
          onItem(item, res) {
            if (item.type === "T1") (res.cleanSteps || []).forEach((n) => cut.add(n));
            drawHeads();
            if (cut.size === 6) { VL.sound.play("level"); }
          },
          onEnd(sum) {
            const won = cut.size === 6;
            const st = VL.store.state;
            const badge = "boss-" + node.region;
            if (won) { st.xp += 100; st.denarii += 30; if (!st.badges[badge]) { st.badges[badge] = VL.u.today(); sum.badges.push(badge); } }
            // Only a won fight marks the boss as beaten.
            const r = G().finishLesson(Object.assign({}, sum, { nodeId: won ? node.id : null, k: 0 }));
            resultScreen(inner, sum, r, { back: "#/home", again: won ? null : "#/boss/" + node.id + "?" + Date.now(), againLabel: "Opnieuw vechten" });
            inner.prepend(VL.ui.feedback(won ? "good" : "info", { title: won ? `${b.monster} is verslagen! +100 XP, +30 denarii.` : `${b.monster} heeft nog ${6 - cut.size} kop(pen). Probeer opnieuw!` }));
          },
        });
      });
    },
  };

  // ---------------------------------------------------------------------------
  // Proefexamen: 20 minutes, score out of 20, report per rule
  // ---------------------------------------------------------------------------
  VL.screens.examen = {
    chrome() { return { title: "Proefexamen", noTabs: true, back: "#/arena" }; },
    render(body, args) {
      if (args[0] === "rapport") return report(body, VL.store.state.exams[VL.store.state.exams.length - 1]);
      const P = VL.lessons.EXAM_PARTS;
      const intro = el("div", { class: "card" }, el("h2", null, "🎓 Proefexamen"),
        el("p", null, "20 vragen in 20 minuten, verdeeld zoals de punten op je examen. Elke vraag die je in één keer juist hebt, is 1 punt."),
        el("ol", { class: "examparts" }, P.map((p) => el("li", null, el("b", null, p.title), ` · ${p.n} vragen (${p.n * 5}%)`))),
        el("p", { class: "small" }, "Weet je een antwoord niet? Tik op ", el("b", null, "🤷 Weet ik niet"), ": je krijgt het antwoord met uitleg en een tip. Je krijgt dan geen punt voor die vraag."),
        el("p", { class: "small muted" }, "Fouten kosten niets: ze gaan naar de Hydra. Daarna krijg je een rapport per deel en per regel."),
        el("p", { class: "small muted" }, `De behandelde tekst is ${VL.lessons.EXAM_TEXTS.map((g) => g.name).join(", ").replace(/, ([^,]*)$/, " of $1")}. De Iphigenia en De Aeneae fuga zitten nog niet in de app: oefen die met je werkboek.`));
      const go = el("button", { class: "btn wide", type: "button" }, "Start (20:00)");
      body.append(intro, go);
      VL.ui.setPrimary(go);
      go.addEventListener("click", () => {
        body.innerHTML = "";
        const plan = VL.lessons.exam(String(Date.now()));
        const ids = plan.ids;
        const partOf = (id) => plan.parts.findIndex((p) => p.ids.includes(id));
        runner(body, {
          ids, modes: plan.modes, timer: 20 * 60, noRepeat: true, back: "#/arena",
          banner(id, i) {
            const k = partOf(id), p = plan.parts[k];
            return p ? el("p", { class: "exampart" }, el("b", null, `Deel ${k + 1}/${plan.parts.length} · ${p.title}`), p.note ? `: ${p.note}` : "", el("span", { class: "muted" }, ` · vraag ${i + 1}/${ids.length}`)) : null;
          },
          onEnd(sum) {
            const perRule = {};
            sum.items.forEach((x) => {
              const it = VL.ex.fromId(x.id);
              (it ? it.rules : []).forEach((r) => { const pr = (perRule[r] = perRule[r] || { n: 0, ok: 0 }); pr.n++; if (!x.rules.includes(r)) pr.ok++; });
            });
            const score = sum.firstTry;
            const parts = plan.parts.map((p) => ({ key: p.key, title: p.title, note: p.note, n: p.ids.length, ok: sum.items.filter((x) => x.firstTry && p.ids.includes(x.id)).length }));
            const exam = { date: new Date().toISOString(), score, total: ids.length, answered: sum.total, passed: sum.passed, seconds: sum.seconds, timeout: sum.timeout, perRule, parts };
            VL.store.state.exams.push(exam);
            if (score >= 14 && !VL.store.state.badges["exam-14"]) VL.store.state.badges["exam-14"] = VL.u.today();
            G().finishLesson(Object.assign({}, sum, { nodeId: null }));
            VL.store.save(true);
            location.hash = "#/examen/rapport";
          },
        });
      });
    },
  };

  function report(body, ex) {
    if (!ex) { body.append(el("p", null, "Nog geen proefexamen.")); return; }
    const mins = Math.floor(ex.seconds / 60), secs = ex.seconds % 60;
    body.append(el("div", { class: "card", style: "text-align:center" }, VL.ui.lupa(ex.score >= 16 ? "cheer" : ex.score >= 10 ? "happy" : "encourage", 90),
      el("h2", null, `${ex.score}/${ex.total || 20}`), el("p", null, `${ex.answered} vragen in ${mins}:${String(secs).padStart(2, "0")}${ex.timeout ? " (tijd om)" : ""}${ex.passed ? ` · ${ex.passed} keer 'Weet ik niet'` : ""}`)));
    // Per part of the exam (exams from before the parts existed have none).
    if (ex.parts && ex.parts.length) {
      const WHERE = { tekst: ["#/kaarten/teksten", "Lees de teksten opnieuw"], cultuur: ["#/kaarten/cultuur", "Lees de cultuur opnieuw"], taal: ["#/les/arena", "Oefen gemengd"], nieuw: ["#/les/orakel", "Vertaal een nieuwe zin"] };
      const pc = el("div", { class: "card bars" }, el("h3", null, "Rapport per deel"));
      ex.parts.forEach((p) => {
        const pct = p.n ? Math.round((100 * p.ok) / p.n) : 0;
        pc.append(el("div", { class: "barrow wide" }, el("span", { class: "small" }, p.title + (p.note ? `: ${p.note}` : "")), el("span", { class: "b" }, el("i", { style: `width:${pct}%;background:${pct < 70 ? "var(--bad)" : "var(--olive)"}` })), el("span", null, `${p.ok}/${p.n}`)));
        if (pct < 70 && WHERE[p.key]) pc.append(el("div", { style: "margin:2px 0 8px 0" }, el("a", { class: "btn small", href: WHERE[p.key][0] }, WHERE[p.key][1])));
      });
      body.append(pc);
    }
    const rows = Object.entries(ex.perRule).sort((a, b) => +a[0].slice(1) - +b[0].slice(1));
    const card = el("div", { class: "card bars" }, el("h3", null, "Rapport per regel"));
    rows.forEach(([r, v]) => {
      const pct = Math.round((100 * v.ok) / v.n);
      card.append(el("div", { class: "barrow", "data-refhost": "" }, el("span", null, VL.refs.chip(r)), el("span", { class: "b" }, el("i", { style: `width:${pct}%;background:${pct < 70 ? "var(--bad)" : "var(--olive)"}` })), el("span", null, pct + "%")));
      if (pct < 70) card.append(el("div", { style: "margin:2px 0 8px 0" }, el("a", { class: "btn small", href: "#/les/regel/" + r }, `Oefen dit: ${VL.ruleById[r].short}`)));
    });
    if (!rows.length) card.append(el("p", { class: "muted" }, "Geen regels gemeten."));
    body.append(card, el("div", { class: "row" }, el("a", { class: "btn", href: "#/examen" }, "Nog een proefexamen"), el("a", { class: "btn ghost", href: "#/arena" }, "Naar de Arena")));
  }

  VL.lessonRunner = { runner, resultScreen, report };
})();
