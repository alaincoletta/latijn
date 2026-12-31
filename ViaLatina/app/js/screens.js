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
  // The home page speaks the language chosen there (or in Voor ouders): VL.homeI18n, settings.parentLang.
  const PARENT_LANGS = ["nl", "fr", "en", "es", "ar", "tr", "pl", "ro", "uk"];
  const parentLang = () => { const l = S().settings.parentLang; return VL.parentI18n && VL.parentI18n[l] ? l : "nl"; };
  const homeLang = () => { const l = S().settings.parentLang; return VL.homeI18n && VL.homeI18n[l] ? l : "nl"; };
  const homeT = () => VL.homeI18n ? VL.homeI18n[homeLang()] : null;
  function parentLangChips(active) {
    if (!VL.parentI18n) return null;
    return el("div", { class: "langchips", role: "navigation", "aria-label": "Voor ouders / For parents" },
      PARENT_LANGS.map((l) => {
        const p = VL.parentI18n[l];
        return p ? el("a", { class: "langchip" + (l === active ? " on" : ""), href: "#/ouders/" + l, lang: l, dir: p.dir || "ltr", title: p.title + " (" + p.name + ")" }, p.name) : null;
      }));
  }
  function parentCallout(active) {
    if (!VL.parentI18n) return null;
    const L = active || parentLang();
    const P = VL.parentI18n[L] || VL.parentI18n.nl;
    return el("div", { class: "parent-callout", dir: "ltr" },
      el("div", { class: "pc-head" },
        el("a", { href: "#/ouders/" + L, class: "pc-title", lang: L, dir: P.dir || "ltr" }, "👪 ", P.title),
        el("span", { class: "pc-sub small muted" }, "Pour les parents · For parents · Para los padres · للوالدين · Veliler için")),
      parentLangChips(L));
  }
  function langSelect() {
    const L = homeLang();
    const sel = el("select", { id: "home-lang", "aria-label": "Taal / Language" },
      Object.keys(VL.homeI18n || { nl: 1 }).map((l) => el("option", { value: l, selected: l === L, lang: l }, (VL.parentI18n && VL.parentI18n[l] ? VL.parentI18n[l].name : l))));
    sel.addEventListener("change", () => { S().settings.parentLang = sel.value; VL.store.save(true); VL.app.render(); });
    return el("div", { class: "home-lang" }, el("span", { "aria-hidden": "true" }, "🌐"), sel);
  }
  // News card on top of the home page, with a seasonal greeting:
  //   1-26 December: "Io Saturnalia!" (the Roman midwinter festival, 17-23 December) and a tree with twinkling lights;
  //   27 December - 10 January: "Annum novum faustum felicem!" (the wish Romans wrote on New Year lamps) and Janus.
  const TREE = '<svg viewBox="0 0 64 84" role="presentation">' +
    '<rect x="27" y="68" width="10" height="12" rx="2" fill="#8a5a2b"/>' +
    '<path d="M32 10 L46 32 H18Z" fill="#2f8f4e"/><path d="M32 24 L52 52 H12Z" fill="#278044"/><path d="M32 40 L58 70 H6Z" fill="#1f6f3a"/>' +
    '<path class="star" d="M32 1 L34.6 7.6 L41.5 8 L36.2 12.5 L37.9 19.3 L32 15.5 L26.1 19.3 L27.8 12.5 L22.5 8 L29.4 7.6Z" fill="#ffca16" stroke="#c98f00" stroke-width=".8"/>' +
    [[28, 26, "#ff5d5d"], [37, 30, "#ffd94a"], [24, 42, "#5db7ff"], [33, 38, "#ff8ad1"], [42, 46, "#ff5d5d"], [17, 60, "#ffd94a"],
      [27, 54, "#ff5d5d"], [37, 62, "#5db7ff"], [47, 58, "#ff8ad1"], [22, 66, "#5db7ff"], [50, 66, "#ffd94a"]]
      .map(([x, y, c]) => `<circle class="lt" cx="${x}" cy="${y}" r="3" fill="${c}" style="color:${c}"/>`).join("") + "</svg>";
  // Janus: one stone head with two faces. The left half is drawn once and mirrored; its outline is an open
  // path so that no seam is drawn down the middle. The sparkles twinkle like the tree lights.
  const JANUS_HALF_FILL = "M40 9 C28 9 19 15 17 25 L15 31 L8 38 L14 41 L14 45 L11 47 L15 49 L14 55 C14 62 21 66 28 66 L30 72 L40 72 Z";
  const JANUS_HALF_LINE = "M40 9 C28 9 19 15 17 25 L15 31 L8 38 L14 41 L14 45 L11 47 L15 49 L14 55 C14 62 21 66 28 66 L30 72";
  const JANUS_HALF_FACE = '<path d="' + JANUS_HALF_FILL + '" fill="#e6dccb"/>' +
    '<path d="' + JANUS_HALF_LINE + '" fill="none" stroke="#6b5f4e" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>' +
    '<path d="M17 28 Q21 25 25 27" fill="none" stroke="#6b5f4e" stroke-width="1.6" stroke-linecap="round"/>' +
    '<ellipse cx="21" cy="31" rx="1.8" ry="1.4" fill="#4a3f31"/>' +
    '<path d="M16 54 Q20 58 19 62 M21 53 Q24 58 23 63 M26 52 Q28 57 28 62" fill="none" stroke="#a89a82" stroke-width="1.3" stroke-linecap="round"/>' +
    [[19, 14, -40], [25, 11, -25], [32, 9.5, -10]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="4.2" ry="2.2" fill="#7da142" transform="rotate(${r} ${x} ${y})"/>`).join("");
  const JANUS = '<svg viewBox="0 0 80 88" role="presentation">' +
    JANUS_HALF_FACE + '<g transform="translate(80 0) scale(-1 1)">' + JANUS_HALF_FACE + "</g>" +
    '<ellipse cx="40" cy="8.5" rx="3.2" ry="2" fill="#7da142"/>' +
    '<rect x="26" y="72" width="28" height="7" rx="1.5" fill="#d3c6af" stroke="#6b5f4e" stroke-width="2"/>' +
    '<rect x="18" y="79" width="44" height="7" rx="1.5" fill="#c2b398" stroke="#6b5f4e" stroke-width="2"/>' +
    [[5, 14, "#ffca16"], [74, 18, "#ff8ad1"], [3, 62, "#5db7ff"], [76, 58, "#ffca16"], [40, 1, "#ff5d5d"]]
      .map(([x, y, c]) => `<path class="lt" d="M${x} ${y - 4} L${x + 1.2} ${y - 1.2} L${x + 4} ${y} L${x + 1.2} ${y + 1.2} L${x} ${y + 4} L${x - 1.2} ${y + 1.2} L${x - 4} ${y} L${x - 1.2} ${y - 1.2}Z" fill="${c}" style="color:${c}"/>`).join("") + "</svg>";
  // Which greeting today: "saturnalia", "newyear" or null.
  function season(day) {
    const md = day.slice(5);
    if (md >= "12-01" && md <= "12-26") return "saturnalia";
    if (md >= "12-27" || md <= "01-10") return "newyear";
    return null;
  }
  function news() {
    const t = homeT();
    const day = VL.u.today();
    const when = season(day);
    const prof = S().profile;
    let pic = null;
    if (when) { pic = el("span", { class: "xtree" + (when === "newyear" ? " janus" : ""), "aria-hidden": "true" }); pic.innerHTML = when === "newyear" ? JANUS : TREE; }
    const year = Number(day.slice(0, 4)) + (day.slice(5, 7) === "12" ? 1 : 0);
    const greet = when === "saturnalia"
      ? [el("h2", null, el("span", { class: "lat", lang: "la", dir: "ltr" }, "Io Saturnalia!"), " ", el("small", null, t.saturnalia)),
        el("p", { class: "small muted" }, t.saturnaliaNote)]
      : when === "newyear"
        ? [el("h2", null, el("span", { class: "lat", lang: "la", dir: "ltr" }, "Annum novum faustum felicem!"), " ", el("small", null, t.newYear)),
          el("p", { class: "small muted" }, t.janusNote)]
        : [];
    return el("div", { class: "card home-news", id: "home-news", "data-season": when || "" }, pic,
      el("div", { class: "grow" }, ...greet,
        el("p", null, "📣 ", t.news),
        when === "newyear" && prof ? el("p", null, el("a", { href: "#/app", id: "home-first-toets", class: "firsttoets" },
          t.firstToets.replace("{year}", year).replace("{name}", prof.name))) : null));
  }
  function intro() {
    const t = homeT();
    const L = homeLang();
    const P = VL.parentI18n && VL.parentI18n[L];
    return el("div", null,
      langSelect(),
      news(),
      el("div", { class: "card home-intro" },
        el("div", { class: "row", style: "align-items:center;gap:14px" }, VL.ui.lupa("happy", 84),
          el("div", { class: "grow" }, el("h1", null, "Latijn met Lupa ", el("span", { class: "audience" }, `(${t.audience})`)), el("p", null, t.tagline))),
        el("ol", { class: "home-steps" }, el("li", null, t.study), el("li", null, t.practice)),
        el("p", { class: "small muted" }, t.flash),
        el("ul", { class: "home-badges" },
          el("li", { class: "ll-green" }, "✅ ", t.free),
          el("li", { class: "ll-blue" }, "🔒 ", t.browser),
          el("li", { class: "ll-yellow" }, t.save),
          el("li", { class: "ll-pink" }, el("a", { href: "#/ouders", id: "home-parents" }, "👪 ", t.parents))),
        parentCallout(L),
        t.appDutch ? el("p", { class: "small" }, t.appDutch) : null,
        L !== "nl" && P ? el("p", { class: "small muted warn-ai" }, "🤖 ", P.aiNote) : null));
  }
  function nameForm(body) {
    const t = homeT();
    const name = el("input", { class: "typed", type: "text", placeholder: t.namePh, "aria-label": t.nameQ, style: "font-family:var(--sans)", id: "nm" });
    const def = VL.u.addDays(VL.u.today(), 10);
    const date = el("input", { class: "typed", type: "date", value: def, "aria-label": t.examQ, style: "font-family:var(--sans)" });
    const c3 = el("input", { type: "checkbox", checked: true, id: "c3" });
    const go = el("button", { class: "btn wide", type: "button", id: "start-go" }, t.go);
    const file = el("input", { type: "file", accept: "application/json,.json", class: "hidden", "aria-label": t.load });
    file.addEventListener("change", () => {
      const f = file.files[0];
      if (!f) return;
      const rd = new FileReader();
      rd.onload = () => VL.sync.confirmLoad(String(rd.result));
      rd.readAsText(f);
    });
    body.append(
      el("div", { class: "card" },
        el("h2", null, t.formTitle),
        el("label", { for: "nm" }, el("b", null, t.nameQ)), name,
        el("p", null), el("label", null, el("b", null, t.examQ)), date,
        el("p", { class: "row" }, c3, el("label", { for: "c3" }, t.caput3))),
      go,
      el("p", { class: "small", style: "text-align:center" }, t.loadQ, " ", el("button", { class: "flag", type: "button", onclick: () => file.click() }, t.load), file));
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
      const L = homeLang();
      body.setAttribute("lang", L);
      body.setAttribute("dir", (VL.parentI18n && VL.parentI18n[L] && VL.parentI18n[L].dir) || "ltr");
      body.append(intro());
      if (!st.profile) return nameForm(body);
      const go = el("a", { class: "btn wide", href: "#/app", id: "start-here" }, homeT().start.replace("{name}", st.profile.name));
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
          st.settings && !st.settings.caput3 ? el("p", { class: "muted" }, "Caput 3 staat uit (Instellingen).") : null),
        el("div", { class: "card" }, parentCallout(parentLang())));
    },
  };
  // Short addresses for the two parts.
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
      body.append(el("div", { class: "card hero" }, VL.ui.lupa(today >= goal ? "cheer" : "wink", 76),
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
      body.append(el("div", { class: "card" }, parentCallout(parentLang())));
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
  // Studeren. The bottom bar picks the part: Woorden, Grammatica, Teksten, Cultuur, Printen.
  // Every study section has the marks of js/studie.js (✓ ik ken dit · ? vraag het de leerkracht).
  //   #/kaarten/woorden            index: per hoofdstuk, thema's, alle woorden
  //   #/kaarten/woorden/s/1.2      one section of the word list (tap to reveal)
  //   #/kaarten/woorden/v/genus    per genus en woordsoort (samenvatting 9) · v/alle: search all
  //   #/kaarten/woorden/49         (old address) the section of word #49, highlighted
  //   #/kaarten/gram               Grammatica index · sv/3: samenvatting chapter 3 · k1-k3, regels, paren
  const GRAMMAR = ["gram", "sv", "k1", "k2", "k3", "regels", "paren", "theorie"];
  const SECTION_TITLE = { woorden: "Woorden", teksten: "Teksten", cultuur: "Cultuur", bundel: "Printen" };
  const ST = () => VL.studie;
  // Previous / next within a group of study sections.
  function pager(key, group) {
    const list = ST().sections().filter((x) => x.group === group);
    const i = list.findIndex((x) => x.key === key);
    if (i < 0) return null;
    const prev = list[i - 1], next = list[i + 1];
    return el("div", { class: "pager row" },
      prev ? el("a", { class: "btn ghost small", href: prev.href }, "← " + prev.label) : el("span"),
      el("span", { class: "grow" }),
      next ? el("a", { class: "btn ghost small", href: next.href }, next.label + " →") : null);
  }
  const wrapTables = (root) => root.querySelectorAll("table").forEach((t) => { if (!t.parentElement.classList.contains("tablewrap")) { const w = el("div", { class: "tablewrap" }); t.replaceWith(w); w.append(t); } });

  function wordsIndex(card) {
    const secs = ST().wordSecs();
    const n = (sec) => VL.lexicon.filter((e) => e.sec === sec && e.nl && e.pos !== "naam").length;
    card.append(el("h2", null, "Woorden"),
      el("p", { class: "small" }, "Leer je woordenlijst per stuk. Verberg het Nederlands of het Latijn en test jezelf; duid daarna aan of je het kent."),
      el("h3", null, "Per hoofdstuk"),
      el("div", { class: "seclist" }, secs.map((sec) => el("a", { class: "secitem", href: "#/kaarten/woorden/s/" + sec }, ST().badge("w:" + sec) || el("span", { class: "mk mk-none" }, "·"), el("span", null, `Woorden ${sec}`), el("span", { class: "small muted" }, ` · ${n(sec)} woorden`)))),
      el("h3", null, "Anders geordend"),
      el("div", { class: "seclist" },
        el("a", { class: "secitem", href: "#/kaarten/woorden/v/genus" }, ST().badge("w:genus") || el("span", { class: "mk mk-none" }, "·"), el("span", null, "Per genus en woordsoort (uit de samenvatting)")),
        el("a", { class: "secitem", href: "#/kaarten/woorden/v/alle" }, el("span", { class: "mk mk-none" }, "🔎"), el("span", null, "Alle woorden: zoeken en filteren")),
        el("a", { class: "secitem", href: "#/overhoor" }, el("span", { class: "mk mk-none" }, "🃏"), el("span", null, "Overhoor jezelf met flashcards"))));
  }
  function wordSection(card, sec, focus) {
    const H = VL.ex.helpers;
    const words = VL.lexicon.filter((e) => e.sec === sec && e.nl && e.pos !== "naam")
      .sort((a, b) => (a.nr == null) - (b.nr == null) || (a.nr || 0) - (b.nr || 0));
    const key = "w:" + sec;
    const tbl = el("table", { class: "t wordtbl" }, el("tr", null, el("th", null, "Latijn"), el("th", null, "Nederlands")));
    words.forEach((e) => tbl.append(el("tr", { class: focus && focus.id === e.id ? "hl-strong" : "", "data-id": e.id },
      el("td", { class: "la lat" + (e.kern ? " kern" : "") }, H.D(e.head || e.mac), e.nr == null ? el("span", { class: "small muted" }, " (kader)") : null),
      el("td", { class: "nl" }, H.nlStr(e),
        e.pos === "subst" && e.genus ? el("span", { class: "gbadge g-" + String(e.genus).replace("/", "") }, VL.morph.GENUS_LABEL[e.genus]) : null,
        e.note || e.afl ? el("div", { class: "small muted" }, [e.note, e.afl].filter(Boolean).join(" · ")) : null))));
    const hide = (col, label) => {
      const b = el("button", { class: "btn small ghost", type: "button", "aria-pressed": "false" }, label);
      b.addEventListener("click", () => { const on = tbl.classList.toggle("hide-" + col); b.setAttribute("aria-pressed", String(on)); b.classList.toggle("ghost", !on); tbl.querySelectorAll("td.shown").forEach((td) => td.classList.remove("shown")); });
      return b;
    };
    tbl.addEventListener("click", (ev) => { const td = ev.target.closest("td"); if (td) td.classList.toggle("shown"); });
    // Sticky bar: title, ✓ / ? and the two 'verberg' buttons stay in view while you scroll the list.
    const note = el("div", { class: "notebox" });
    card.append(el("div", { class: "stickybar" },
        el("h2", null, `Woorden ${sec}`),
        el("div", { class: "row sb-tools" }, ST().markbar(key, { noteInto: note }), hide("nl", "Verberg Nederlands"), hide("la", "Verberg Latijn"))),
      note,
      el("p", { class: "small muted" }, `${words.length} woorden. Vet = kernwoord. Iets verborgen? Tik op het vakje om het te zien.`),
      el("div", { class: "tablewrap" }, tbl), pager(key, "woorden"));
  }
  function grammarIndex(card) {
    const all = ST().sections().filter((x) => x.group === "grammatica");
    const list = (keys) => el("div", { class: "seclist" }, all.filter((x) => keys(x.key)).map((x) => el("a", { class: "secitem", href: x.href }, ST().badge(x.key) || el("span", { class: "mk mk-none" }, "·"), el("span", null, x.label))));
    card.append(el("h2", null, "Grammatica"),
      el("h3", null, "Samenvatting"), el("p", { class: "small muted" }, "Dezelfde tekst als de samenvatting om te printen (Printen)."), list((k) => /^g:sv/.test(k)),
      el("h3", null, "Je drie kaarten (stappenplan)"), list((k) => /^g:k\d/.test(k)),
      el("h3", null, "Fouten en valkuilen"), list((k) => k === "g:regels" || k === "g:paren"),
      el("h3", null, "Test jezelf"), list((k) => k === "g:theorie"));
  }

  // ---- Cultuur: stories in panels with artworks (js/data/cultuur.js, img/cultuur/) ----
  function quiz(topic, hiIndex) {
    // The culture questions of the topic: tap a question to see the answer.
    return el("div", { class: "quiz" }, VL.culture.map((c, i) => {
      if (c.topic !== topic) return null;
      const d = el("details", { class: "qa" + (hiIndex === i ? " hl-strong" : "") }, el("summary", null, c.q), el("p", null, el("b", null, c.a)));
      if (hiIndex === i) d.open = true;
      return d;
    }));
  }
  function storyIndex(card) {
    card.append(el("h2", null, "Cultuur"), el("p", { class: "small" }, "Verhalen uit je cursus, met kunstwerken uit musea. Lees ze, test jezelf en duid aan wat je kent."));
    card.append(el("div", { class: "storylist" }, ST().storiesInScope().map((st) => {
      const first = st.panels.find((p) => p.img);
      const im = first && VL.cultuurImg[first.img];
      return el("a", { class: "storycard", href: "#/kaarten/cultuur/" + st.id },
        im ? el("img", { src: im.file, alt: "", loading: "lazy" }) : null,
        el("div", { class: "storytxt" }, el("b", null, `${st.icon} ${st.title}`), ST().badge("c:" + st.id), el("span", { class: "small muted" }, st.intro)));
    })));
  }
  function story(card, id, hiIndex) {
    const st = VL.stories.find((x) => x.id === id);
    const H = VL.ex.helpers;
    card.append(el("h2", { class: hiIndex === -1 ? "hl" : "" }, `${st.icon} ${st.title}`), ST().markbar("c:" + id), el("p", { class: "story-intro" }, st.intro));
    st.panels.forEach((p, k) => {
      const im = p.img ? VL.cultuurImg[p.img] : null;
      const words = (p.words || []).map((w) => VL.morph.byId(w)).filter(Boolean);
      card.append(el("section", { class: "panel" + (im ? "" : " noimg") },
        im ? el("figure", null, el("img", { src: im.file, alt: p.caption, loading: k ? "lazy" : "eager" }),
          el("figcaption", { class: "small muted" }, p.caption, " · ", im.license === "Public domain" ? "publiek domein" : im.license, " · ", el("a", { href: im.source, target: "_blank", rel: "noopener" }, "bron"))) : null,
        el("h3", null, st.ownNumbers ? p.title : `${k + 1}. ${p.title}`),
        el("p", { html: p.text }),
        words.length ? el("p", { class: "storywords small" }, "Uit je woordenlijst: ", words.map((e) => el("a", { class: "wchip", href: "#/kaarten/woorden/" + e.id }, el("span", { class: "lat" }, H.D(e.mac)), " ", H.nlStr(e).split(";")[0]))) : null));
    });
    if (st.terms) card.append(terms(st.terms));
    card.append(el("h3", null, "Test jezelf"), el("p", { class: "small muted" }, "Tik op een vraag om het antwoord te zien."), quiz(id, hiIndex), pager("c:" + id, "cultuur"));
  }
  // Woordverklaring, to study "in twee richtingen": word -> explanation, or explanation -> word.
  function terms(list) {
    const box = el("div", { class: "terms" });
    let flip = false;
    const btn = el("button", { class: "btn small ghost", type: "button", id: "terms-flip" }, "⇄ Draai om: uitleg → woord");
    const draw = () => {
      box.innerHTML = "";
      list.forEach(([t, d]) => box.append(el("details", { class: "qa" }, el("summary", null, flip ? d : el("b", null, t)), el("p", null, flip ? el("b", null, t) : d))));
      btn.textContent = flip ? "⇄ Draai om: woord → uitleg" : "⇄ Draai om: uitleg → woord";
    };
    btn.addEventListener("click", () => { flip = !flip; draw(); });
    draw();
    return el("div", null, el("h3", null, "Woordverklaring: in twee richtingen"),
      el("p", { class: "small muted" }, "Ken je wat elk woord betekent, en ook welk woord bij de uitleg hoort? Tik om het antwoord te zien."), btn, box);
  }
  function theory(card, hiIndex) {
    card.append(el("h2", null, "Theorievragen: test jezelf"), ST().markbar("g:theorie"), el("p", { class: "small muted" }, "Vragen over de grammatica, zoals in je cursus. Tik op een vraag om het antwoord te zien."), quiz("grammatica", hiIndex), pager("g:theorie", "grammatica"));
  }

  VL.screens.kaarten = {
    chrome: (args) => ({ title: SECTION_TITLE[(args || [])[0]] || "Grammatica", back: (args || [])[0] === "woorden" && args[1] ? "#/kaarten/woorden" : (args || [])[0] === "cultuur" && args[1] ? "#/kaarten/cultuur" : GRAMMAR.includes((args || [])[0]) && (args || [])[0] !== "gram" ? "#/kaarten/gram" : null }),
    render(body, args) {
      const cur = args[0] || "gram";
      const hl = args[1] === "hl" ? args[2] : args[2] === "hl" ? args[3] : null;
      const card = el("div", { class: "card cardhtml" });
      body.append(card);
      if (cur === "gram") grammarIndex(card);
      else if (cur === "sv") {
        const c = (VL.samenvatting || []).find((x) => x.n === +args[1]) || VL.samenvatting[0];
        const key = "g:" + c.id;
        const html = el("div", { class: "sv", html: c.html });
        wrapTables(html);
        card.append(el("h2", null, `${c.n}. ${c.title}`), c.n <= 8 ? ST().markbar(key) : null, html, c.n <= 8 ? pager(key, "grammatica") : null);
      } else if (/^k[123]$/.test(cur)) {
        const n = +cur[1];
        const c = VL.seeds.cards[n - 1];
        const dom = VL.refs.cardDom(n);
        card.append(el("h2", null, c.title), ST().markbar("g:" + cur), el("div", { class: "tablewrap" }, dom), pager("g:" + cur, "grammatica"));
        const ref = hl ? VL.refs.decode(hl) : null;
        if (ref) VL.refs.highlight(dom, ref);
      } else if (cur === "regels") {
        card.append(el("h2", null, "Jouw 12 klassieke fouten"), ST().markbar("g:regels"));
        VL.seeds.rules.forEach((r) => card.append(el("div", { class: "lexrow" + (args[1] === r.id ? " hl-strong" : "") }, VL.ui.ruleChip(r.id), " ", el("span", { html: r.text }), el("div", { class: "small muted", html: "Op je toets: " + r.mistake }))));
        card.append(pager("g:regels", "grammatica"));
      } else if (cur === "paren") {
        card.append(el("h2", null, "Verwarringsparen"), ST().markbar("g:paren"));
        VL.seeds.Cstudy.forEach(([g, n], i) => card.append(el("div", { class: "lexrow" + (hl != null && +hl === i ? " hl-strong" : "") }, el("div", { html: g }), n ? el("div", { class: "small muted", html: n }) : null)));
        card.append(pager("g:paren", "grammatica"));
      } else if (cur === "cultuur" || cur === "theorie") {
        // #/kaarten/cultuur: the stories · /<id>: one story · /hl/<topic>~<n> (old address, from hints)
        const [ht, hi] = String(hl || "").split("~");
        const id = hl ? ht : args[1];
        if (cur === "theorie" || id === "grammatica") theory(card, cur === "theorie" ? (hl != null ? +hl : null) : +hi);
        else if (id && (VL.stories || []).some((x) => x.id === id)) story(card, id, hl ? +hi : null);
        else storyIndex(card);
      } else if (cur === "teksten") {
        card.append(el("h2", null, "Teksten"));
        const lines = String(hl || "").split(".").filter(Boolean).map(Number);
        VL.texts.forEach((tx) => {
          const box = el("div", { class: "passage", style: "margin-bottom:10px", id: "tekst-" + tx.id });
          tx.lines.forEach((ln, i) => box.append(el("div", { class: "ln" + (tx.id === args[1] && lines.includes(i + 1) ? " hl" : "") }, el("span", { class: "n" }, String(i + 1)), el("span", null, ln))));
          card.append(el("h3", { class: tx.id === args[1] && !lines.length ? "hl" : "" }, tx.title), ST().markbar("t:" + tx.id), box,
            el("p", { class: "glosses" }, "Woordenlijst bij de tekst: ", Object.entries(tx.glosses).map(([k, v]) => `${k} (${v})`).join(", ")));
        });
      } else if (cur === "bundel") {
        card.append(el("h2", null, "Alles om te printen"), el("p", null, "Deze bladen horen bij Via Latina. Print ze en studeer ook op papier."));
        [["../../Studieplan/samenvatting.pdf", "Samenvatting: grammatica en woordenschat (pdf)"], ["../../Studieplan/werkboek.pdf", "Examenwerkboek met oefeningen en sleutel (pdf)"],
          ["../../woordenschat.html", "Woordenschat-overzicht (webpagina)"]].forEach(([href, lab]) => card.append(el("div", { class: "lexrow" }, el("a", { href, target: "_blank", rel: "noopener" }, lab))));
      } else if (cur === "woorden") {
        const a = args[1] ? decodeURIComponent(args[1]) : null;
        if (!a) wordsIndex(card);
        else if (a === "s") wordSection(card, args[2]);
        else if (a === "v" && args[2] === "genus") {
          const c = (VL.samenvatting || []).find((x) => x.n === 9);
          const html = el("div", { class: "sv", html: c ? c.html : "" });
          wrapTables(html);
          card.append(el("h2", null, "Per genus en woordsoort"), ST().markbar("w:genus"), html);
        } else if (a === "v") lexicon(card, null);
        else {
          // Old address #/kaarten/woorden/<nr or id>: the section of that word, highlighted.
          const focus = /^\d+$/.test(a) ? VL.morph.byNr(+a) : VL.morph.byId(a);
          if (focus && focus.nl) wordSection(card, focus.sec, focus);
          else lexicon(card, focus);
        }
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
        el("div", { class: "card" }, el("a", { href: "#/ouders" }, "👪 Voor ouders"), " · ", el("a", { href: "#/debug" }, "🛠️ Alle oefentypes"),
          el("p", { class: "small muted" }, "📊 Deze site telt anoniem welke schermen bekeken worden (Umami, zonder cookies, zonder je naam of antwoorden). Niet meetellen kan bij Voor ouders.")));
    },
  };

  // ---------------------------------------------------------------------------
  // "Voor ouders", in the parent's language (js/data/ouders-i18n.js). Only this page is translated;
  // the student's app stays in Dutch. The choice is kept in the settings (also in the 💾 file).
  // Direct deep links (#/ouders/fr, #/ouders/ar, …) open immediately in that language.
  const fill = (str, vals) => String(str).replace(/\{(\w+)\}/g, (m, k) => (vals[k] != null ? vals[k] : m));
  VL.screens.ouders = {
    chrome(args) {
      const argL = args && args[0] && VL.parentI18n && VL.parentI18n[args[0]] ? args[0] : null;
      const L = argL || parentLang();
      return { title: (VL.parentI18n ? VL.parentI18n[L].title : "Voor ouders"), back: S().profile ? "#/instellingen" : "#/" };
    },
    render(body, args) {
      const st = S();
      if (args && args[0] && VL.parentI18n && VL.parentI18n[args[0]] && st.settings.parentLang !== args[0]) {
        st.settings.parentLang = args[0];
        VL.store.save(true);
      }
      const L = parentLang();
      const t = VL.parentI18n[L];
      body.setAttribute("lang", L);
      body.setAttribute("dir", t.dir || "ltr");
      const pageTitle = document.querySelector(".pagehead .title");
      if (pageTitle) { pageTitle.textContent = t.title; pageTitle.setAttribute("lang", L); pageTitle.setAttribute("dir", t.dir || "ltr"); }
      // Language choice: every language in its own name, plus a direct shareable link for this language.
      const shareUrl = "https://alaincoletta.github.io/latijn/#/ouders/" + L;
      const copyBtn = el("button", {
        class: "flag sharelink", type: "button", dir: "ltr",
        onclick: () => {
          try { navigator.clipboard.writeText(shareUrl); VL.ui.toast("🔗 " + shareUrl); }
          catch (e) { VL.ui.toast(shareUrl); }
        },
      }, "🔗 alaincoletta.github.io/latijn/#/ouders/" + L);
      body.append(el("div", { class: "card langpick-wrap" },
        el("div", { class: "langpick", role: "group", "aria-label": t.lang }, el("span", { class: "small muted" }, "🌐 " + t.lang + ":"),
          PARENT_LANGS.map((l) => el("button", { class: "btn small " + (l === L ? "" : "ghost"), type: "button", lang: l, dir: VL.parentI18n[l].dir || "ltr", "aria-pressed": String(l === L), "data-lang": l,
            onclick: () => { st.settings.parentLang = l; VL.store.save(true); if (/^#\/ouders\/.+/.test(location.hash)) location.hash = "#/ouders/" + l; else VL.app.render(); } }, VL.parentI18n[l].name))),
        el("div", { class: "shareline", dir: "ltr" }, copyBtn)));
      if (L !== "nl") body.append(el("div", { class: "card warn-ai small", role: "note" }, "🤖 ", t.aiNote));
      const name = st.profile ? st.profile.name : "…";
      const totalMin = Math.round(Object.values(st.minutes).reduce((a, b) => a + b, 0));
      const acc = st.stats.answers ? Math.round((100 * st.stats.firstTry) / st.stats.answers) : 0;
      const days = G().daysToExam();
      const date = st.profile && st.profile.examDate ? new Date(st.profile.examDate + "T12:00:00").toLocaleDateString(t.locale, { day: "numeric", month: "long", year: "numeric" }) : "?";
      const last = st.exams.length ? fill(t.last, { score: st.exams[st.exams.length - 1].score }) : "";
      const nq = VL.studie ? VL.studie.questions().length : 0;
      body.append(el("div", { class: "card" }, el("h2", null, name),
        el("p", null, fill(t.intro, { name })),
        el("p", null, fill(t.summary, { date, days: days != null ? days : "?", lessons: st.stats.lessons, answers: st.stats.answers, acc, min: totalMin })),
        el("p", null, fill(t.summary2, { words: G().wordsMastered(), hydra: Object.keys(st.hydra).length, exams: st.exams.length, last })),
        nq ? el("p", null, el("b", null, fill(t.questions, { n: nq }))) : null));
      body.append(el("div", { class: "card" }, el("h3", null, t.helpTitle), el("ul", null, t.help.map((h) => el("li", null, h)))));
      // Rules: the chip opens the Dutch explanation; in another language the rule is described in words.
      const rb = el("div", { class: "card bars" }, el("h3", null, t.rules), el("p", { class: "small muted" }, t.rulesNote));
      G().RULES.forEach((r) => {
        const v = G().mastery("rules", r);
        // The rule card (clickable, opens the card in Dutch, as in the course) in every language;
        // in another language the rule is also explained under it.
        const label = L === "nl" ? el("span", null, VL.refs.chip(r)) : el("span", { class: "rulelab" }, el("span", { dir: "ltr" }, VL.refs.chip(r)), el("span", { class: "small" }, t.rulesText[r]));
        rb.append(el("div", { class: "barrow" + (L === "nl" ? "" : " wide"), "data-refhost": "" }, label, el("span", { class: "b" }, el("i", { style: `width:${pct(v)}%` })), el("span", { dir: "ltr" }, st.mastery.rules[r] == null ? "–" : Math.round(v) + "%")));
      });
      body.append(rb);
      const tb = el("div", { class: "card bars" }, el("h3", null, t.topics), L === "nl" ? null : el("p", { class: "small muted" }, t.topicsNote));
      const topics = Object.entries(st.mastery.topics).sort((a, b) => a[1] - b[1]);
      if (!topics.length) tb.append(el("p", { class: "muted" }, t.none));
      topics.forEach(([tp, v]) => tb.append(el("div", { class: "barrow" }, el("span", { class: "small", lang: "nl" }, topicName(tp)), el("span", { class: "b" }, el("i", { style: `width:${pct(v)}%` })), el("span", { dir: "ltr" }, Math.round(v) + "%"))));
      body.append(tb);
      const mb = el("div", { class: "card bars" }, el("h3", null, t.minutes));
      const maxM = Math.max(10, ...Object.values(st.minutes));
      for (let i = 13; i >= 0; i--) {
        const d = VL.u.addDays(VL.u.today(), -i);
        const m = st.minutes[d] || 0;
        const day = new Date(d + "T12:00:00").toLocaleDateString(t.locale, { day: "numeric", month: "short" });
        mb.append(el("div", { class: "barrow" }, el("span", { class: "small" }, day), el("span", { class: "b" }, el("i", { style: `width:${pct((100 * m) / maxM)}%;background:var(--gold)` })), el("span", { class: "small", dir: "ltr" }, Math.round(m) + "′")));
      }
      body.append(mb);
      const wk = el("div", { class: "card" }, el("h3", null, t.weak));
      const weak = Object.entries(st.items).filter(([, x]) => x.wrong).sort((a, b) => b[1].wrong - a[1].wrong || (b[1].wrong / b[1].seen) - (a[1].wrong / a[1].seen)).slice(0, 10);
      if (!weak.length) wk.append(el("p", { class: "muted" }, t.noMistakes));
      weak.forEach(([id, x]) => { const it = VL.ex.fromId(id); wk.append(el("div", { class: "lexrow small", "data-refhost": "" }, (it ? it.rules : []).map((r) => VL.refs.chip(r)), " ", el("span", { class: "lat", dir: "ltr" }, it ? it.desc || id : id), el("span", { class: "muted" }, " · " + fill(t.wrongOf, { w: x.wrong, s: x.seen })))); });
      body.append(wk);
      const fl = el("div", { class: "card" }, el("h3", null, fill(t.flags, { n: st.flags.length })));
      if (!st.flags.length) fl.append(el("p", { class: "muted" }, t.noFlags));
      st.flags.slice().reverse().forEach((f) => fl.append(el("div", { class: "lexrow small" }, el("b", { dir: "ltr" }, f.id), " · ", el("span", { class: "lat" }, f.what || ""), el("div", null, f.note ? `“${f.note}”` : el("span", { class: "muted" }, t.noNote), el("span", { class: "muted", dir: "ltr" }, " · " + f.date.slice(0, 16).replace("T", " "))))));
      if (st.flags.length) fl.append(el("button", { class: "btn small ghost", type: "button", onclick: () => { st.flags = []; VL.store.save(true); location.reload(); } }, t.clearFlags));
      body.append(fl);
      // Anonymous statistics (js/analytics.js): this device can opt out.
      if (VL.analytics) {
        const cb = el("input", { type: "checkbox", id: "stats-off", checked: !VL.analytics.counting() });
        cb.addEventListener("change", () => VL.analytics.setCounting(!cb.checked));
        body.append(el("div", { class: "card" }, el("h3", null, "📊 " + t.statsTitle), el("p", { class: "small" }, t.statsText),
          el("p", { class: "row" }, cb, el("label", { for: "stats-off" }, t.statsToggle))));
      }
    },
  };
})();
