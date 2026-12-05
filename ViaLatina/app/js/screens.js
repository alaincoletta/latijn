// Screens (SPEC section 13): welcome, home map, node, Hydra, Arena, Kaarten, Winkel,
// Instellingen, Ouders. Lesson, boss and exam screens are in lesson.js.
(function () {
  "use strict";
  const VL = (window.VL = window.VL || {});
  const { el } = VL.u;
  const G = () => VL.game;
  VL.screens = VL.screens || {};
  const S = () => VL.store.state;
  const pct = (v) => Math.max(0, Math.min(100, Math.round(v || 0)));

  // ---------------------------------------------------------------------------
  // ---------------------------------------------------------------------------
  // Home (#/): what this is, then "Start hier" (known name) or the name form (new device).
  // #/welkom is the old address of the name form and shows the same page.
  // ---------------------------------------------------------------------------
  function intro() {
    return el("div", { class: "card home-intro" },
      el("div", { class: "row", style: "align-items:center;gap:14px" }, VL.ui.lupa("happy", 84),
        el("div", { class: "grow" }, el("h1", null, "Latijn met Lupa"),
          el("p", null, "Alles voor je examen Latijn op één plek: Caput 1 ", el("i", null, "Oraculum"), ", Caput 2 ", el("i", null, "Troia"), " en Caput 3 ", el("i", null, "Itinera"), "."))),
      el("ol", { class: "home-steps" },
        el("li", null, el("b", null, "📖 Studeren"), " – je woordenlijst, de grammatica, de teksten en de cultuur. Lees, leer en duid aan wat je al kent."),
        el("li", null, el("b", null, "⚔️ Oefenen"), " – korte lessen op de kaart, de Hydra die je fouten terugbrengt, en de Arena met het proefexamen.")),
      el("p", { class: "small muted" }, "🃏 Overhoor (flashcards) vind je in allebei. Je voortgang blijft op dit toestel; met 💾 neem je hem mee naar een ander toestel."));
  }
  function nameForm(body) {
    const name = el("input", { class: "typed", type: "text", placeholder: "Je voornaam", "aria-label": "Je voornaam", style: "font-family:var(--sans)", id: "nm" });
    const def = VL.u.addDays(VL.u.today(), 10);
    const date = el("input", { class: "typed", type: "date", value: def, "aria-label": "Datum van je examen", style: "font-family:var(--sans)" });
    const c3 = el("input", { type: "checkbox", checked: true, id: "c3" });
    const go = el("button", { class: "btn wide", type: "button" }, "Ave! We beginnen");
    const file = el("input", { type: "file", accept: "application/json,.json", class: "hidden", "aria-label": "Back-up kiezen" });
    file.addEventListener("change", () => {
      const f = file.files[0];
      if (!f) return;
      const rd = new FileReader();
      rd.onload = () => VL.sync.confirmLoad(String(rd.result));
      rd.readAsText(f);
    });
    body.append(
      el("div", { class: "card" },
        el("h2", null, "Eerst even kennismaken"),
        el("label", { for: "nm" }, el("b", null, "Hoe heet je?")), name,
        el("p", null), el("label", null, el("b", null, "Wanneer is je examen Latijn?")), date,
        el("p", { class: "row" }, c3, el("label", { for: "c3" }, "Caput 3 hoort bij mijn examen"))),
      go,
      el("p", { class: "small", style: "text-align:center" }, "Heb je al een bestand van een ander toestel? ", el("button", { class: "flag", type: "button", onclick: () => file.click() }, "Laad je voortgang"), file));
    VL.ui.setPrimary(go);
    go.addEventListener("click", () => {
      const st = S();
      st.profile = { name: name.value.trim() || "Leerling", examDate: date.value || def, created: new Date().toISOString() };
      st.settings.caput3 = c3.checked;
      VL.store.save(true);
      G().ensureQuests();
      location.hash = "#/app";
    });
  }
  VL.screens.start = {
    chrome: () => ({}),
    render(body) {
      const st = S();
      body.append(intro());
      if (!st.profile) return nameForm(body);
      const go = el("a", { class: "btn wide", href: "#/app", id: "start-here" }, `Start hier, ${st.profile.name} →`);
      body.append(go);
      VL.ui.setPrimary(go);
    },
  };
  VL.screens.welkom = VL.screens.start;

  // #/app: the choice after "Start hier": Studeren or Oefenen.
  VL.screens.app = {
    chrome: () => ({ title: "Wat wil je doen?" }),
    render(body) {
      const st = S();
      const days = G().daysToExam();
      const fc = VL.overhoor ? VL.overhoor.counts(VL.overhoor.deck({ kind: "", cap: "" })).due.length : 0;
      body.append(el("div", { class: "choices" },
        el("a", { class: "choice ll-note ll-blue", href: "#/studeren", id: "go-studeren" },
          el("b", null, "📖 Studeren"), el("small", null, "Woorden, grammatica, teksten en cultuur"), el("span", { class: "ll-go", "aria-hidden": "true" }, "→")),
        el("a", { class: "choice ll-note ll-yellow", href: "#/oefenen", id: "go-oefenen" },
          el("b", null, "⚔️ Oefenen"), el("small", null, "Lessen op de kaart, Hydra en Arena"), el("span", { class: "ll-go", "aria-hidden": "true" }, "→"))),
        el("div", { class: "card small" },
          days != null && days >= 0 ? el("p", null, days > 1 ? `Nog ${days} dagen tot je examen.` : days === 1 ? "Morgen is je examen!" : "Vandaag is je examen. Succes!") : null,
          el("p", null, el("a", { href: "#/overhoor" }, "🃏 Overhoor"), fc ? `: ${fc} kaart${fc === 1 ? "" : "en"} om te herhalen.` : ": flashcards met geheugen."),
          st.settings && !st.settings.caput3 ? el("p", { class: "muted" }, "Caput 3 staat uit (Instellingen).") : null));
    },
  };
  // Short addresses for the two parts.
  VL.screens.studeren = { chrome: (args) => VL.screens.kaarten.chrome(["woorden"]), render: (body) => VL.screens.kaarten.render(body, ["woorden"]) };
  VL.screens.oefenen = { chrome: () => VL.screens.home.chrome(), render: (body) => VL.screens.home.render(body) };

  // ---------------------------------------------------------------------------
  function nodeCard(n, suggested) {
    const s = G().nodeStatus(n);
    const L = S().lessons[n.id] || {};
    const starTxt = n.kind === "boss" ? (S().badges["boss-" + n.region] ? "verslagen ✓" : "⚔️ baas") : `${"★".repeat(Math.min(3, Math.round(s.starSum / 4)))}${"☆".repeat(3 - Math.min(3, Math.round(s.starSum / 4)))} ${s.done}/4`;
    const href = n.kind === "boss" ? "#/boss/" + n.id : "#/knoop/" + n.id;
    return el("a", { class: `node${s.gold ? " gold" : ""}${n.kind === "boss" ? " boss" : ""}`, href, "aria-label": n.name },
      suggested ? el("span", { class: "sug" }, "volgende") : null,
      el("div", { style: "font-size:1.4rem" }, n.icon || (n.kind === "words" ? "📖" : n.kind === "boss" ? n.boss.icon : "📘")),
      el("div", { class: "nm" }, n.name),
      el("div", { class: "st" }, starTxt),
      n.kind === "boss" ? null : el("div", { class: "bar", title: `meesterschap ${s.avg}%` }, el("i", { style: `width:${pct(s.avg)}%` })));
  }

  VL.screens.home = {
    chrome: () => ({ title: "Oefenen" }),
    render(body) {
      const st = S();
      const q = G().ensureQuests();
      const r = G().rank(st.xp);
      const days = G().daysToExam();
      const today = G().lessonsToday();
      const examLine = days == null ? "" : days > 1 ? `Nog ${days} dagen tot je examen.` : days === 1 ? "Morgen is je examen!" : days === 0 ? "Vandaag is je examen. Succes!" : "Je examen is voorbij. Blijf oefenen!";
      const goal = days != null && days > 0 && days <= 7 ? 2 : 1;
      body.append(el("div", { class: "card hero" }, VL.ui.lupa(today >= goal ? "happy" : "think", 76),
        el("div", { class: "grow" }, el("h1", null, `Salve, ${st.profile ? st.profile.name : "discipula"}!`), el("p", null, examLine),
          el("p", { class: "small" }, `Dagdoel: ${Math.min(today, goal)}/${goal} les${goal > 1 ? "sen" : ""} ${today >= goal ? "✓" : ""}`))));
      const fireOn = st.streak.last === VL.u.today();
      body.append(el("div", { class: "stats" },
        el("div", { class: "stat" }, el("b", null, `🔥 ${st.streak.count}`), fireOn ? "vuur brandt" : st.streak.count ? "doe 1 les!" : "vuur van Vesta"),
        el("div", { class: "stat" }, el("b", null, r.name), r.next ? `nog ${r.toNext} XP tot ${r.next}` : "hoogste rang"),
        el("div", { class: "stat" }, el("b", null, `🪙 ${st.denarii}`), "denarii")));
      const qc = el("div", { class: "card" }, el("h3", null, "Dagopdrachten"));
      q.list.forEach((x) => qc.append(el("div", { class: "quest" }, el("span", null, x.done ? "✅" : "📜"), el("span", { class: "grow small" }, x.text), el("span", { class: "qbar" }, el("i", { style: `width:${pct((100 * x.progress) / x.target)}%` })), el("span", { class: "small" }, `${Math.min(x.progress, x.target)}/${x.target}`))));
      qc.append(el("div", { class: "quest" }, el("span", null, q.oracle.done ? "✅" : "🔮"), el("span", { class: "grow small" }, "Orakel van de dag: één nieuwe zin in Meester-modus (+30 XP)"),
        q.oracle.done ? el("span", { class: "small" }, "klaar") : el("a", { class: "btn small", href: "#/les/orakel" }, "Speel")));
      body.append(qc);
      const due = G().hydraDue().length;
      if (due) body.append(el("a", { class: "lessonbtn", href: "#/hydra", style: "margin:8px 0" }, el("span", null, `🐉 De Hydra heeft ${due} kop${due > 1 ? "pen" : ""} die wachten`), el("span", null, "→")));
      // map
      const nodes = VL.curriculum.nodes;
      const sug = nodes.find((n) => n.kind !== "boss" && (st.settings.caput3 || n.region !== "itinera") && G().nodeStatus(n).done < 4);
      VL.curriculum.regions.forEach((reg) => {
        const off = reg.optional && !st.settings.caput3;
        const box = el("section", { class: `region ${reg.id}${off ? " off" : ""}`, "aria-label": reg.name },
          el("h2", null, reg.icon, " ", reg.name, el("span", { class: "small muted" }, " · ", reg.sub)));
        if (off) box.append(el("p", { class: "small" }, "Caput 3 staat uit. Zet het aan bij Instellingen als het bij je examen hoort."));
        else box.append(el("div", { class: "nodes" }, nodes.filter((n) => n.region === reg.id).map((n) => nodeCard(n, n === sug))));
        body.append(box);
      });
      body.append(el("section", { class: "region arena" }, el("h2", null, "⚔️ Arena"), el("p", null, "Gemengd oefenen, het Proefexamen en de eindbaas Scylla."), el("a", { class: "btn", href: "#/arena" }, "Naar de Arena")));
    },
  };

  // ---------------------------------------------------------------------------
  VL.screens.knoop = {
    chrome(args) { const n = VL.curriculum.byId[args[0]]; return { title: n ? n.name : "Knoop", back: "#/home" }; },
    render(body, args) {
      const n = VL.curriculum.byId[args[0]];
      if (!n) { body.append(el("p", null, "Onbekende knoop.")); return; }
      if (n.kind === "boss") { location.hash = "#/boss/" + n.id; return; }
      const s = G().nodeStatus(n);
      const L = S().lessons[n.id] || {};
      const desc = { words: "Leer de hele regel: betekenis, genitief en genus, of de stamtijden. Met zinnen die deze woorden gebruiken.", grammar: "Oefen deze leerstof en pas ze toe in zinnen.", text: "Lees de tekst, beantwoord de vragen en ontleed de zinnen.", culture: "Wat weet je over de cultuur?" }[n.kind];
      body.append(el("div", { class: "card" }, el("div", { style: "font-size:2rem" }, n.icon || "📖"), el("h2", null, n.name), el("p", null, desc),
        el("p", { class: "small" }, s.gold ? "🥇 Deze knoop is goud!" : `Meesterschap: ${s.avg}%. Goud bij 85% op elke regel en elk onderwerp.`)));
      const bars = el("div", { class: "card bars" }, el("h3", null, "Meesterschap"));
      n.rules.forEach((r) => { const v = G().mastery("rules", r); bars.append(el("div", { class: "barrow", "data-refhost": "" }, el("span", null, VL.refs.chip(r)), el("span", { class: "b" }, el("i", { style: `width:${pct(v)}%` })), el("span", null, Math.round(v) + "%"))); });
      (n.topics || []).forEach((t) => { const v = G().mastery("topics", t); bars.append(el("div", { class: "barrow" }, el("span", { class: "small" }, topicName(t)), el("span", { class: "b" }, el("i", { style: `width:${pct(v)}%` })), el("span", null, Math.round(v) + "%"))); });
      body.append(bars);
      const list = el("div", { class: "lessons" });
      for (let k = 0; k < 4; k++) {
        const rec = L[k] || {};
        list.append(el("a", { class: "lessonbtn", href: `#/les/${n.id}/${k}` },
          el("span", null, el("b", null, k < 3 ? `Les ${k + 1}` : "Les 4: controle"), el("span", { class: "small muted" }, k < 3 ? " · ±12 vragen" : " · zonder Hydra")),
          el("span", null, rec.done ? "⭐".repeat(rec.best) + "☆".repeat(3 - rec.best) : "▶")));
      }
      body.append(list);
    },
  };

  const TOPIC_NAMES = { klasse1: "1e klasse", klasse2: "2e klasse", klasse3: "3e klasse", congruentie: "congruentie", functies: "functies", voorzetsels: "voorzetsels", voornaamwoorden: "voornaamwoorden",
    signaalwoorden: "signaalwoorden", praes: "praesens", imperf: "imperfectum", fs: "futurum simplex", passief: "passief", "esse-posse": "esse en posse", perf: "perfectum", stamtijden: "stamtijden",
    "verhalend-mededelend": "verhalend of mededelend", reflexief: "reflexief", "vis-vir": "vis en vir", "cultuur-voorspellen": "cultuur: voorspellen", theorie: "theorie uit je grammatica", genus: "genus: m., v. of o.", t1: "tekst De Paride 1", t1b: "tekst De Paride 2", t3: "tekst De equo Troiano", ontleding: "ontleding", woorden: "woorden" };
  function topicName(t) { return TOPIC_NAMES[t] || (t.startsWith("sec") ? "woorden " + t.slice(3) : t); }

  // ---------------------------------------------------------------------------
  VL.screens.hydra = {
    chrome: () => ({ title: "De Hydra" }),
    render(body) {
      const heads = G().hydraHeads();
      const cutMap = S().hydraCut || {};
      const due = G().hydraDue();
      const open = Object.values(S().hydra).length;
      body.append(el("div", { class: "card", style: "text-align:center" }, el("div", { style: "font-size:3rem" }, "🐉"),
        el("p", null, open ? `Elke fout wordt een kop van de Hydra. Versla een kop door de vraag later opnieuw juist te beantwoorden (na 0, 1, 2, 4 en 7 dagen).` : "De Hydra heeft geen koppen. Fouten maken mag: ze komen hier terecht."),
        el("div", { class: "hydra-heads" }, VL.game.RULES.map((r) => {
          const n = heads[r] || 0;
          const size = n ? Math.min(78, 34 + n * 8) : 30;
          return el("div", { class: "head" + (!n && cutMap[r] ? " cut" : ""), title: VL.ruleById[r].short },
            el("div", { class: "hd", style: `width:${size}px;height:${size}px;${!n && !cutMap[r] ? "opacity:.25" : ""}` }, n ? String(n) : cutMap[r] ? "✂️" : ""), r);
        })),
        due.length ? el("a", { class: "btn", href: "#/les/hydra" }, `Versla de Hydra (${due.length} vandaag)`) : el("p", { class: "small muted" }, open ? "Vandaag geen koppen meer: kom morgen terug." : "")));
      if (open) {
        const list = el("div", { class: "card" }, el("h3", null, "Open fouten"));
        Object.entries(S().hydra).sort((a, b) => a[1].rule.localeCompare(b[1].rule)).slice(0, 40).forEach(([id, e]) => {
          const it = VL.ex.fromId(id);
          const tname = it && VL.ex.types[it.type] ? VL.ex.types[it.type].name.toLowerCase() : "overig";
          list.append(el("div", { class: "lexrow small", "data-refhost": "" }, /^R/.test(e.rule) ? VL.refs.chip(e.rule) : el("span", { class: "rule", style: "background:var(--olive)" }, tname), " ", el("span", { class: "lat" }, it ? it.desc || id : id), el("span", { class: "muted" }, ` · vak ${e.box + 1}/5 · ${e.due <= VL.u.today() ? "vandaag" : e.due}`)));
        });
        body.append(list);
      }
    },
  };

  // ---------------------------------------------------------------------------
  VL.screens.arena = {
    chrome: () => ({ title: "Arena" }),
    render(body) {
      const ex = S().exams;
      body.append(el("div", { class: "lessons" },
        el("a", { class: "lessonbtn", href: "#/les/arena" }, el("span", null, "⚔️ ", el("b", null, "Gemengde oefening"), el("span", { class: "small muted" }, " · uit alle regio's")), el("span", null, "▶")),
        el("a", { class: "lessonbtn", href: "#/examen" }, el("span", null, "🎓 ", el("b", null, "Proefexamen"), el("span", { class: "small muted" }, ` · 20 min, op 20${ex.length ? ` · laatste: ${ex[ex.length - 1].score}/20` : ""}`)), el("span", null, "▶")),
        ex.length ? el("a", { class: "lessonbtn", href: "#/examen/rapport" }, el("span", null, "📋 Rapport van je laatste proefexamen"), el("span", null, "→")) : null,
        el("a", { class: "lessonbtn", href: "#/boss/t-boss" }, el("span", null, "🐍 ", el("b", null, "Eindbaas: Scylla"), el("span", { class: "small muted" }, " · zes koppen, zes stappen")), el("span", null, S().badges["boss-troia"] ? "✓" : "▶")),
        el("a", { class: "lessonbtn", href: "#/les/orakel" }, el("span", null, "🔮 ", el("b", null, "Orakel van de dag")), el("span", null, S().quests.oracle && S().quests.oracle.done ? "✓" : "▶"))));
      const rc = el("div", { class: "card bars" }, el("h3", null, "Oefen één regel"));
      G().RULES.forEach((r) => {
        const v = G().mastery("rules", r);
        rc.append(el("a", { class: "barrow", href: "#/les/regel/" + r, style: "text-decoration:none;color:inherit" }, el("span", null, VL.ui.ruleChip(r)), el("span", { class: "b" }, el("i", { style: `width:${pct(v)}%` })), el("span", null, Math.round(v) + "%")));
      });
      body.append(rc);
      body.append(el("div", { class: "card" }, el("h3", null, "Insignes"), el("div", { class: "badges" }, G().BADGES.map((b) => el("div", { class: "badge" + (S().badges[b.id] ? "" : " off"), title: b.desc }, el("span", { class: "bi" }, b.icon), b.name)))));
    },
  };

  // ---------------------------------------------------------------------------
  // Routes: #/kaarten/k1/hl/<token> (card with a highlight, see js/refs.js), #/kaarten/regels/R5,
  // #/kaarten/paren/hl/3, #/kaarten/cultuur/hl/<topic>~<n>, #/kaarten/teksten/t4/hl/23.24,
  // #/kaarten/woorden/49 (or a lexicon id). The highlighted part scrolls into view.
  // Studeren. The bottom bar picks the section (Woorden, Grammatica, Teksten, Cultuur, Printen);
  // Grammatica has its own row of tabs (Kaart 1-3, 12 regels, Verwarringsparen).
  const GRAMMAR_TABS = [["k1", "Kaart 1"], ["k2", "Kaart 2"], ["k3", "Kaart 3"], ["regels", "12 regels"], ["paren", "Verwarringsparen"]];
  const SECTION_TITLE = { woorden: "Woorden", teksten: "Teksten", cultuur: "Cultuur", bundel: "Printen" };
  VL.screens.kaarten = {
    chrome: (args) => ({ title: SECTION_TITLE[(args || [])[0]] || "Grammatica" }),
    render(body, args) {
      const cur = args[0] || "k1";
      const hl = args[1] === "hl" ? args[2] : args[2] === "hl" ? args[3] : null;
      if (GRAMMAR_TABS.some(([id]) => id === cur)) {
        const tabRow = el("div", { class: "row kaartentabs", style: "margin:6px 0" }, GRAMMAR_TABS.map(([id, lab]) => el("a", { class: "btn small " + (id === cur ? "" : "ghost"), href: "#/kaarten/" + id, "aria-current": id === cur ? "page" : null }, lab)));
        body.append(tabRow);
        // Phone: the tabs are one scrolling row; keep the open tab in view.
        requestAnimationFrame(() => { const on = tabRow.querySelector("[aria-current]"); if (on && tabRow.scrollWidth > tabRow.clientWidth) tabRow.scrollLeft = on.offsetLeft - tabRow.offsetLeft - 12; });
        body.append(el("p", { class: "small", style: "margin:4px 0 0" }, "📄 Alles op een rij: ", el("a", { href: "../../Studieplan/samenvatting.html" }, "de samenvatting (grammatica en woordenschat)"), "."));
      } else if (cur === "woorden") {
        body.append(el("p", { class: "small", style: "margin:4px 0 0" }, "📄 Leren per genus, naamval en woordsoort, met tabbladen: ", el("a", { href: "../../woordenschat.html" }, "het woordenschat-overzicht"), "."));
      }
      const card = el("div", { class: "card cardhtml" });
      body.append(card);
      if (/^k[123]$/.test(cur)) {
        const n = +cur[1];
        const c = VL.seeds.cards[n - 1];
        const dom = VL.refs.cardDom(n);
        card.append(el("h2", null, c.title), el("div", { class: "tablewrap" }, dom));
        const ref = hl ? VL.refs.decode(hl) : null;
        if (ref) VL.refs.highlight(dom, ref);
      } else if (cur === "regels") {
        card.append(el("h2", null, "Jouw 12 klassieke fouten"));
        VL.seeds.rules.forEach((r) => card.append(el("div", { class: "lexrow" + (args[1] === r.id ? " hl-strong" : "") }, VL.ui.ruleChip(r.id), " ", el("span", { html: r.text }), el("div", { class: "small muted", html: "Op je toets: " + r.mistake }))));
      } else if (cur === "paren") {
        card.append(el("h2", null, "Verwarringsparen"));
        VL.seeds.Cstudy.forEach(([g, n], i) => card.append(el("div", { class: "lexrow" + (hl != null && +hl === i ? " hl-strong" : "") }, el("div", { html: g }), n ? el("div", { class: "small muted", html: n }) : null)));
      } else if (cur === "cultuur") {
        card.append(el("h2", null, "Cultuur"));
        const [ht, hi] = String(hl || "").split("~");
        [["voorspellen", "Voorspellen in de oudheid"], ["paris", "Paris en Troje"], ["troje", "Het paard van Troje"], ["odysseus", "Odysseus (Ulixes)"], ["grammatica", "Grammatica (samenvatting)"]].forEach(([t, h]) => {
          card.append(el("h3", { class: ht === t && hi === "-1" ? "hl" : "" }, h), el("ul", null, VL.culture.map((c, i) => (c.topic === t ? el("li", { class: ht === t && +hi === i ? "hl-strong" : "" }, `${c.q} `, el("b", null, c.a)) : null))));
        });
      } else if (cur === "teksten") {
        card.append(el("h2", null, "Teksten"));
        const lines = String(hl || "").split(".").filter(Boolean).map(Number);
        VL.texts.forEach((tx) => {
          const box = el("div", { class: "passage", style: "margin-bottom:10px", id: "tekst-" + tx.id });
          tx.lines.forEach((ln, i) => box.append(el("div", { class: "ln" + (tx.id === args[1] && lines.includes(i + 1) ? " hl" : "") }, el("span", { class: "n" }, String(i + 1)), el("span", null, ln))));
          card.append(el("h3", { class: tx.id === args[1] && !lines.length ? "hl" : "" }, tx.title), box,
            el("p", { class: "glosses" }, "Woordenlijst bij de tekst: ", Object.entries(tx.glosses).map(([k, v]) => `${k} (${v})`).join(", ")));
        });
      } else if (cur === "bundel") {
        card.append(el("h2", null, "Alles om te printen"), el("p", null, "Deze bladen horen bij Via Latina. Print ze en studeer ook op papier."));
        [["../../Studieplan/samenvatting.pdf", "Samenvatting: grammatica en woordenschat (pdf)"], ["../../Studieplan/werkboek.pdf", "Examenwerkboek met oefeningen en sleutel (pdf)"],
          ["../../woordenschat.html", "Woordenschat-overzicht (webpagina)"]].forEach(([href, lab]) => card.append(el("div", { class: "lexrow" }, el("a", { href, target: "_blank", rel: "noopener" }, lab))));
      } else {
        const a = args[1] ? decodeURIComponent(args[1]) : null;
        const focus = a ? (/^\d+$/.test(a) ? VL.morph.byNr(+a) : VL.morph.byId(a)) : null;
        lexicon(card, focus);
      }
      // Bring the highlight into view.
      setTimeout(() => { const h = card.querySelector(".hl-strong") || card.querySelector(".hl"); if (h) h.scrollIntoView({ block: "center", behavior: "auto" }); }, 50);
    },
  };
  // Woordenlijst: search, section and a group filter (genus, word class). With a group
  // chosen the words are sorted and headed per klasse or per vervoeging.
  // Everything on the word's line is searchable: genitive, stamtijden, other forms (atque, neque), derivations.
  const lexHay = (e) => VL.u.norm([e.la.replace(/#.*$/, ""), e.head, e.genMac, e.perf, e.sup, (e.alts || []).join(" "), e.afl, VL.ex.helpers.nlStr(e)].filter(Boolean).join(" "));
  const LEX_GROUPS = [["", "Alles"], ["m", "Mannelijk"], ["v", "Vrouwelijk"], ["o", "Onzijdig"], ["adj", "Adjectieven"], ["ww", "Werkwoorden"],
    ["vnw", "Voornaamwoorden"], ["voorz", "Voorzetsels"], ["klein", "Bijwoorden en voegwoorden"]];
  const WW_MODEL = { amare: "zoals amare (-are, ~o)", monere: "zoals monere (-ere, ~eo)", tegere: "zoals tegere (-ere, ~o)", audire: "zoals audire (-ire, ~io)", capere: "zoals capere (-ere, ~io)", onregelmatig: "onregelmatig" };
  const WW_ORDER = Object.keys(WW_MODEL);
  function lexGroupMatch(e, grp) {
    if (!grp) return true;
    if (["m", "v", "o"].includes(grp)) return e.pos === "subst" && String(e.genus).split("/").includes(grp);
    if (grp === "klein") return ["bijw", "voegw", "ontk", "uitdr", "tussenw"].includes(e.pos);
    return e.pos === grp;
  }
  function lexSub(e) {
    if (e.pos === "subst" || e.pos === "adj") return [e.klasse || 9, e.klasse ? `${e.klasse}e klasse` : ""];
    if (e.pos === "ww") return [WW_ORDER.indexOf(e.model), WW_MODEL[e.model] || ""];
    if (e.pos === "voorz") return [e.regeert.length > 1 ? 2 : e.regeert[0] === "acc" ? 0 : 1, e.regeert.length > 1 ? "+ acc. (richting) en + abl. (plaats)" : `+ ${e.regeert[0]}.`];
    if (e.pos === "voegw") return [e.soort === "nevensch" ? 1 : 2, e.soort === "nevensch" ? "nevenschikkende voegwoorden" : "onderschikkende voegwoorden"];
    if (e.pos === "bijw") return [0, "bijwoorden"];
    return [9, ""];
  }
  function lexicon(card, focus) {
    const q = el("input", { class: "typed", type: "search", placeholder: "Zoek in het Latijn of het Nederlands", "aria-label": "Zoek een woord", style: "font-family:var(--sans)" });
    const secs = VL.u.uniq(VL.lexicon.map((e) => e.sec)).sort((a, b) => a.localeCompare(b, "nl", { numeric: true }));
    const sel = el("select", { class: "typed", "aria-label": "Sectie", style: "font-family:var(--sans);margin-top:6px" }, el("option", { value: "" }, "Alle secties"), secs.map((s) => el("option", { value: s }, "Sectie " + s)));
    const chips = el("div", { class: "row", style: "margin:8px 0;flex-wrap:wrap", role: "group", "aria-label": "Groep" });
    const list = el("div");
    card.append(el("h2", null, "Woordenlijst"), q, sel, chips, list);
    const H = VL.ex.helpers;
    let grp = "";
    const row = (e) => el("div", { class: "lexrow" + (focus && e.id === focus.id ? " hl-strong" : ""), "data-id": e.id },
      el("span", { class: "muted small" }, e.nr != null ? `#${e.nr} · ${e.sec} ` : `kader ${e.sec} `), el("span", { class: "h" }, H.D(e.head || e.mac)), " – ", H.nlStr(e),
      e.pos === "subst" && e.genus ? el("span", { class: "gbadge g-" + String(e.genus).replace("/", "") }, " " + VL.morph.GENUS_LABEL[e.genus]) : null,
      e.note ? el("div", { class: "small muted" }, e.note) : null, e.afl ? el("div", { class: "small muted" }, e.afl) : null);
    const draw = () => {
      const t = VL.u.norm(q.value);
      list.innerHTML = "";
      chips.innerHTML = "";
      LEX_GROUPS.forEach(([id, lab]) => {
        const b = el("button", { class: "btn small " + (id === grp ? "" : "ghost"), type: "button", "aria-pressed": String(id === grp) }, lab);
        b.addEventListener("click", () => { grp = id; draw(); });
        chips.append(b);
      });
      let rows = VL.lexicon.filter((e) => lexGroupMatch(e, grp) && (!sel.value || e.sec === sel.value) && (!t || lexHay(e).includes(t)));
      if (grp) {
        rows = rows.slice().sort((a, b) => lexSub(a)[0] - lexSub(b)[0]);
        list.append(el("p", { class: "small muted" }, `${rows.length} woorden`));
        let cur = null;
        rows.forEach((e) => {
          const sub = lexSub(e)[1];
          if (sub !== cur) { cur = sub; if (sub) list.append(el("h3", null, `${sub} (${rows.filter((x) => lexSub(x)[1] === sub).length})`)); }
          list.append(row(e));
        });
      } else {
        rows.slice(0, 150).forEach((e) => list.append(row(e)));
        if (rows.length > 150) list.append(el("p", { class: "small muted" }, `… en nog ${rows.length - 150}. Zoek verder of kies een groep.`));
      }
      if (!rows.length) list.append(el("p", { class: "muted" }, "Niets gevonden."));
    };
    q.addEventListener("input", draw);
    sel.addEventListener("change", draw);
    if (focus) sel.value = focus.sec; // show the section of the word, with its row highlighted
    draw();
  }

  // ---------------------------------------------------------------------------
  VL.screens.winkel = {
    chrome: () => ({ title: "Winkel" }),
    render(body) {
      const st = S();
      const draw = () => {
        body.innerHTML = "";
        body.append(el("div", { class: "card hero" }, VL.ui.lupa("happy", 76), el("div", null, el("h2", null, `🪙 ${st.denarii} denarii`), el("p", { class: "small" }, `Vestaalse: ${st.streak.freezes} in voorraad. Je verdient denarii met lessen en dagopdrachten.`))));
        body.append(el("div", { class: "shopgrid" }, G().SHOP.map((it) => {
          const owned = st.inv.owned.includes(it.id);
          const on = Object.values(st.inv.equip).includes(it.id);
          const btn = it.kind !== "freeze" && owned
            ? el("button", { class: "btn small " + (on ? "olive" : "ghost"), type: "button", onclick: () => { G().equip(it.id); draw(); } }, on ? "Aan" : "Gebruik")
            : el("button", { class: "btn small", type: "button", disabled: st.denarii < it.price, onclick: () => { if (G().buy(it.id)) { VL.sound.play("win"); VL.ui.toast(`${it.name} gekocht!`); draw(); } } }, `${it.price} 🪙`);
          return el("div", { class: "shopitem" }, el("div", { class: "ico" }, it.icon), el("b", null, it.name), el("p", { class: "small" }, it.desc), btn);
        })));
      };
      draw();
    },
  };

  // ---------------------------------------------------------------------------
  VL.screens.instellingen = {
    chrome: () => ({ title: "Instellingen" }),
    render(body) {
      const st = S();
      const toggle = (key, label, hint) => {
        const c = el("input", { type: "checkbox", checked: st.settings[key], id: "set-" + key });
        c.addEventListener("change", () => { st.settings[key] = c.checked; VL.store.save(true); if (key === "caput3") { VL.lessons.reset(); } VL.ui.toast("Opgeslagen"); });
        return el("div", { class: "row", style: "padding:8px 0;border-bottom:1px solid var(--line)" }, c, el("label", { for: "set-" + key, class: "grow" }, el("b", null, label), hint ? el("div", { class: "small muted" }, hint) : null));
      };
      const name = el("input", { class: "typed", type: "text", value: st.profile ? st.profile.name : "", "aria-label": "Naam", style: "font-family:var(--sans)" });
      const date = el("input", { class: "typed", type: "date", value: st.profile ? st.profile.examDate : "", "aria-label": "Examendatum", style: "font-family:var(--sans)" });
      const saveProf = () => { st.profile = Object.assign(st.profile || {}, { name: name.value.trim() || "Leerling", examDate: date.value }); VL.store.save(true); VL.ui.toast("Opgeslagen"); };
      name.addEventListener("change", saveProf);
      date.addEventListener("change", saveProf);
      const file = el("input", { type: "file", accept: "application/json,.json", class: "hidden" });
      file.addEventListener("change", () => {
        const f = file.files[0];
        if (!f) return;
        const rd = new FileReader();
        rd.onload = () => { file.value = ""; VL.sync.confirmLoad(String(rd.result)); };
        rd.readAsText(f);
      });
      body.append(
        el("div", { class: "card" }, el("h3", null, "Over jou"), el("label", null, "Naam"), name, el("p"), el("label", null, "Datum van je examen"), date),
        el("div", { class: "card" }, el("h3", null, "Weergave"),
          toggle("macrons", "Toon lengtetekens (ā, ē, ī)", "Op je toetsen staan ze niet. Zet ze aan om de uitspraak te leren."),
          toggle("sound", "Geluid", "Klikjes bij elke knop en korte piepjes bij juist en fout."),
          toggle("caput3", "Caput 3 hoort bij mijn examen", "Zet de regio Itinera en de woorden 3.2 en 3.3 aan of uit.")),
        el("div", { class: "card" }, el("h3", null, "Voortgang"),
          el("p", { class: "small" }, "Alles wordt op dit toestel bewaard. Wissel je van toestel? Bewaar je voortgang in een bestand (knop 💾 bovenaan of hier) en laad dat bestand op het andere toestel. Kom je terug, laad dan hier het nieuwste bestand."),
          el("p", { class: "small muted" }, st.backup && st.backup.at ? `Laatste back-up: ${new Date(st.backup.at).toLocaleDateString("nl-BE", { day: "numeric", month: "long" })}${VL.store.unsaved() ? " (er is nieuwe voortgang)" : ""}.` : "Je hebt nog geen back-up gemaakt."),
          el("div", { class: "row" }, el("button", { class: "btn", type: "button", onclick: () => VL.store.download() }, "Bewaar een back-up"), el("button", { class: "btn ghost", type: "button", onclick: () => file.click() }, "Laad een nieuwer bestand"), file),
          el("p"),
          el("button", { class: "btn ghost", type: "button", onclick: () => VL.ui.modal(el("p", null, "Alles wissen? Je XP, sterren en fouten verdwijnen. Bewaar eerst een back-up als je twijfelt."), [{ label: "Annuleer", ghost: true }, { label: "Wis alles", onClick: () => { VL.store.reset(); location.hash = "#/"; } }]) }, "Opnieuw beginnen (reset)")),
        el("div", { class: "card" }, el("a", { href: "#/ouders" }, "👪 Voor ouders"), " · ", el("a", { href: "#/debug" }, "🛠️ Alle oefentypes")));
    },
  };

  // ---------------------------------------------------------------------------
  VL.screens.ouders = {
    chrome: () => ({ title: "Voor ouders", back: "#/instellingen" }),
    render(body) {
      const st = S();
      const totalMin = Object.values(st.minutes).reduce((a, b) => a + b, 0);
      const acc = st.stats.answers ? Math.round((100 * st.stats.firstTry) / st.stats.answers) : 0;
      body.append(el("div", { class: "card" }, el("h2", null, st.profile ? st.profile.name : "Leerling"),
        el("p", null, `Examen: ${st.profile ? st.profile.examDate : "?"} (${G().daysToExam() != null ? G().daysToExam() + " dagen" : "?"}). ${st.stats.lessons} lessen, ${st.stats.answers} vragen, ${acc}% in één keer juist, ${Math.round(totalMin)} ${Math.round(totalMin) === 1 ? "minuut" : "minuten"} geoefend.`),
        el("p", null, `${G().wordsMastered()} woorden volledig gekend · ${Object.keys(st.hydra).length} open fouten in de Hydra · ${st.exams.length} proefexamens${st.exams.length ? ` (laatste ${st.exams[st.exams.length - 1].score}/20)` : ""}.`)));
      const rb = el("div", { class: "card bars" }, el("h3", null, "Meesterschap per regel"));
      G().RULES.forEach((r) => { const v = G().mastery("rules", r); rb.append(el("div", { class: "barrow", "data-refhost": "" }, el("span", null, VL.refs.chip(r)), el("span", { class: "b" }, el("i", { style: `width:${pct(v)}%` })), el("span", null, st.mastery.rules[r] == null ? "–" : Math.round(v) + "%"))); });
      body.append(rb);
      const tb = el("div", { class: "card bars" }, el("h3", null, "Meesterschap per onderwerp"));
      const topics = Object.entries(st.mastery.topics).sort((a, b) => a[1] - b[1]);
      if (!topics.length) tb.append(el("p", { class: "muted" }, "Nog geen gegevens."));
      topics.forEach(([t, v]) => tb.append(el("div", { class: "barrow" }, el("span", { class: "small" }, topicName(t)), el("span", { class: "b" }, el("i", { style: `width:${pct(v)}%` })), el("span", null, Math.round(v) + "%"))));
      body.append(tb);
      const mb = el("div", { class: "card bars" }, el("h3", null, "Minuten per dag (laatste 14 dagen)"));
      const maxM = Math.max(10, ...Object.values(st.minutes));
      for (let i = 13; i >= 0; i--) {
        const d = VL.u.addDays(VL.u.today(), -i);
        const m = st.minutes[d] || 0;
        mb.append(el("div", { class: "barrow" }, el("span", { class: "small" }, d.slice(5)), el("span", { class: "b" }, el("i", { style: `width:${pct((100 * m) / maxM)}%;background:var(--gold)` })), el("span", { class: "small" }, Math.round(m) + "′")));
      }
      body.append(mb);
      const wk = el("div", { class: "card" }, el("h3", null, "De tien zwakste items"));
      const weak = Object.entries(st.items).filter(([, x]) => x.wrong).sort((a, b) => b[1].wrong - a[1].wrong || (b[1].wrong / b[1].seen) - (a[1].wrong / a[1].seen)).slice(0, 10);
      if (!weak.length) wk.append(el("p", { class: "muted" }, "Nog geen fouten."));
      weak.forEach(([id, x]) => { const it = VL.ex.fromId(id); wk.append(el("div", { class: "lexrow small", "data-refhost": "" }, (it ? it.rules : []).map((r) => VL.refs.chip(r)), " ", el("span", { class: "lat" }, it ? it.desc || id : id), el("span", { class: "muted" }, ` · ${x.wrong} fout / ${x.seen} keer · ${id.split(":")[0]}`))); });
      body.append(wk);
      const fl = el("div", { class: "card" }, el("h3", null, `Gemelde items (Klopt dit niet?): ${st.flags.length}`));
      if (!st.flags.length) fl.append(el("p", { class: "muted" }, "Geen meldingen."));
      st.flags.slice().reverse().forEach((f) => fl.append(el("div", { class: "lexrow small" }, el("b", null, f.id), " · ", el("span", { class: "lat" }, f.what || ""), el("div", null, f.note ? `“${f.note}”` : el("span", { class: "muted" }, "(geen toelichting)"), el("span", { class: "muted" }, " · " + f.date.slice(0, 16).replace("T", " "))))));
      if (st.flags.length) fl.append(el("button", { class: "btn small ghost", type: "button", onclick: () => { st.flags = []; VL.store.save(true); location.reload(); } }, "Meldingen wissen"));
      body.append(fl);
    },
  };
})();
