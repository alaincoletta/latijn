// Router and app shell. Screens register themselves in VL.screens; the hash selects one.
(function () {
  "use strict";
  const VL = (window.VL = window.VL || {});
  const { el } = VL.u;
  VL.screens = VL.screens || {};

  // ---------------------------------------------------------------------------
  // Navigation. Top bar on every screen: Home · Studeren · Oefenen (left), 💾 and the name menu
  // (right). Studeren and Oefenen each have their own bottom bar; Overhoor is in both and shows
  // the bar of the part you came from. Old addresses (#/home, #/kaarten/..., #/les/...) keep working.
  // ---------------------------------------------------------------------------
  const STUDY_TABS = [
    ["#/kaarten/woorden", "📖", "Woorden", (r) => r.name === "kaarten" && r.args[0] === "woorden"],
    ["#/kaarten/gram", "🧭", "Grammatica", (r) => r.name === "kaarten" && (!r.args[0] || /^(gram|sv|k[123]|regels|paren|theorie)$/.test(r.args[0]) || (r.args[0] === "cultuur" && /^grammatica/.test(r.args[2] || "")))],
    ["#/kaarten/teksten", "📜", "Teksten", (r) => r.name === "kaarten" && r.args[0] === "teksten"],
    ["#/kaarten/cultuur", "🏺", "Cultuur", (r) => r.name === "kaarten" && r.args[0] === "cultuur" && !/^grammatica/.test(r.args[2] || "")],
    ["#/overhoor", "🃏", "Overhoor", (r) => r.name === "overhoor"],
    ["#/kaarten/bundel", "🖨️", "Printen", (r) => r.name === "kaarten" && r.args[0] === "bundel"],
  ];
  const PRACTICE_TABS = [
    ["#/home", "🏛️", "Kaart", (r) => r.name === "home" || r.name === "oefenen" || r.name === "knoop"],
    ["#/hydra", "🐉", "Hydra", (r) => r.name === "hydra"],
    ["#/arena", "⚔️", "Arena", (r) => r.name === "arena"],
    ["#/overhoor", "🃏", "Overhoor", (r) => r.name === "overhoor"],
    ["#/winkel", "🪙", "Winkel", (r) => r.name === "winkel"],
  ];
  const AREA = { kaarten: "studeren", studeren: "studeren", vragen: "studeren", home: "oefenen", oefenen: "oefenen", knoop: "oefenen", hydra: "oefenen", arena: "oefenen", winkel: "oefenen", les: "oefenen", boss: "oefenen", examen: "oefenen" };
  let lastArea = (() => { try { return sessionStorage.getItem("vl-area") || "oefenen"; } catch (e) { return "oefenen"; } })();
  function areaOf(r) {
    if (r.name === "overhoor") return lastArea; // shared: keep the part you came from
    const a = AREA[r.name] || null;
    if (a && a !== lastArea) { lastArea = a; try { sessionStorage.setItem("vl-area", a); } catch (e) { /* private mode */ } }
    return a;
  }

  function route() {
    const h = decodeURIComponent(location.hash.replace(/^#\/?/, "").replace(/\?.*$/, ""));
    const [name, ...args] = h.split("/");
    return { name: name || "start", args };
  }

  // The name menu: settings and the parents' page.
  function userMenu(btn) {
    const old = document.querySelector(".usermenu");
    if (old) { old.remove(); btn.setAttribute("aria-expanded", "false"); return; }
    const menu = el("div", { class: "usermenu", role: "menu" },
      el("a", { href: "#/vragen", role: "menuitem" }, `❓ Mijn vragen (${VL.studie ? VL.studie.questions().length : 0})`),
      el("a", { href: "#/instellingen", role: "menuitem" }, "⚙️ Instellingen"),
      el("a", { href: "#/ouders", role: "menuitem" }, "👪 Voor ouders (9 talen)"));
    btn.after(menu);
    btn.setAttribute("aria-expanded", "true");
    const close = (e) => {
      if (e && e.type === "click" && (menu.contains(e.target) && e.target.tagName !== "A" || btn.contains(e.target))) return;
      if (e && e.type === "keydown" && e.key !== "Escape") return;
      menu.remove(); btn.setAttribute("aria-expanded", "false");
      document.removeEventListener("click", close, true); document.removeEventListener("keydown", close); window.removeEventListener("hashchange", close);
    };
    setTimeout(() => { document.addEventListener("click", close, true); document.addEventListener("keydown", close); window.addEventListener("hashchange", close); }, 0);
  }

  function chrome(main, r, opts) {
    const st = VL.store.state;
    const area = areaOf(r);
    const top = el("div", { class: "topbar" });
    const nav = el("nav", { class: "topnav", "aria-label": "Hoofdmenu" });
    const link = (href, ic, lab, on, cls) => el("a", { href, class: "navlink" + (on ? " on" : "") + (cls ? " " + cls : ""), "aria-current": on ? "page" : null }, el("span", { class: "ic", "aria-hidden": "true" }, ic), el("span", { class: "lab" }, lab));
    const left = el("div", { class: "navleft" },
      link("#/", "🏠", "Home", r.name === "start" || r.name === "welkom" || r.name === "app", "home"),
      st.profile ? link("#/studeren", "📖", "Studeren", area === "studeren") : null,
      st.profile ? link("#/oefenen", "⚔️", "Oefenen", area === "oefenen") : null);
    // 💾 on every screen, also before the name is known (to load a file from another device).
    const b = el("button", { class: "iconbtn backup" + (st.profile && VL.store.unsaved() ? " todo" : ""), id: "btn-backup", type: "button", "aria-label": "Voortgang bewaren of laden", title: "Voortgang bewaren of laden" }, "💾");
    b.addEventListener("click", () => VL.sync.menu());
    const right = el("div", { class: "navright" }, b);
    if (st.profile) {
      const u = el("button", { class: "userbtn", id: "btn-user", type: "button", "aria-haspopup": "menu", "aria-expanded": "false" }, el("span", { class: "nm" }, st.profile.name || "Ik"), " ▾");
      u.addEventListener("click", () => userMenu(u));
      right.append(el("div", { class: "userwrap" }, u));
    }
    nav.append(left, right);
    top.append(nav);
    // Page line: back arrow, title and (in Oefenen) the fire and XP counters.
    if (opts.title || opts.back) {
      const head = el("div", { class: "pagehead" });
      if (opts.back) head.append(el("a", { class: "iconbtn", href: opts.back, "aria-label": "Terug", style: "display:inline-flex;align-items:center;text-decoration:none" }, "←"));
      head.append(el("div", { class: "title" }, opts.title || ""));
      if (VL.game && st.profile && area === "oefenen") {
        head.append(el("span", { class: "pill", title: "Vuur van Vesta", id: "pill-fire" }, "🔥 " + st.streak.count));
        head.append(el("span", { class: "pill", title: "XP", id: "pill-xp" }, "⭐ " + st.xp));
      }
      top.append(head);
    }
    main.append(top);
    const tabs = area === "studeren" ? STUDY_TABS : area === "oefenen" ? PRACTICE_TABS : null;
    if (tabs && !opts.noTabs) {
      const bar = el("nav", { class: "tabbar " + area, "aria-label": area === "studeren" ? "Studeren" : "Oefenen" });
      tabs.forEach(([href, ic, lab, on]) => bar.append(el("a", { href, class: on(r) ? "on" : "" }, el("span", { class: "ic", "aria-hidden": "true" }, ic), lab)));
      main.append(bar);
    }
    document.body.dataset.area = area || "none";
  }

  // Sticky parts of a screen (the word-section bar) sit just below the sticky top bar.
  function topbarHeight() {
    const t = document.querySelector(".topbar");
    if (t) document.documentElement.style.setProperty("--topbar-h", t.offsetHeight + "px");
  }
  window.addEventListener("resize", topbarHeight);

  let current = null;
  function render() {
    const r = route();
    const main = document.getElementById("app");
    if (current && current.leave) try { current.leave(); } catch (e) { /* ignore */ }
    main.innerHTML = "";
    VL.ui.setOptions([]);
    VL.ui.setPrimary(null);
    const st = VL.store.state;
    // Without a name, everything starts on the home page (it asks the name or loads a file).
    if (!st.profile && !["start", "welkom", "debug", "ouders"].includes(r.name)) { location.hash = "#/"; return; } // parents may read their page first
    const screen = VL.screens[r.name] || VL.screens.start || VL.screens.home;
    const body = el("div", { class: "screen" });
    const opts = (screen.chrome && screen.chrome(r.args)) || {};
    document.body.dataset.screen = ["studeren", "vragen"].includes(r.name) ? "kaarten" : VL.screens[r.name] ? r.name : "start"; // per-screen skin (Kaarten: looseleaf, as on the start page)
    chrome(main, r, opts);
    main.append(body);
    current = screen.render(body, r.args) || null;
    const DEFAULT_TITLE = "Latijn met Lupa — Gratis Latijn oefenen (2e middelbaar · Pegasus)";
    document.title = opts.title ? "Latijn met Lupa · " + opts.title : DEFAULT_TITLE;
    topbarHeight();
    if (VL.analytics) VL.analytics.page(VL.screens[r.name] ? r.name : "start", r.args, opts.title); // anonymous, live site only
    window.scrollTo(0, 0);
    if (VL.game && VL.game.tickMinutes) VL.game.tickMinutes();
  }

  // ---- debug screen: every exercise type, playable on its own ----
  VL.screens.debug = {
    chrome: () => ({ title: "Debug: alle oefentypes", back: "#/home" }),
    render(body, args) {
      if (args[0] === "t1") return playT1(body, args[1], args[2]);
      if (args[0] === "ex" && VL.ex) return VL.ex.playStandalone(body, args[1], args.slice(2));
      body.append(soundTest());
      body.append(el("h2", null, "T1 Ontleding"));
      const modes = ["stap", "snel", "meester"];
      const list = el("div", { class: "card" });
      VL.bank.all().slice(0, 400).forEach((s) => {
        list.append(el("div", { class: "row", style: "padding:4px 0;border-bottom:1px solid var(--line)" },
          el("span", { class: "lat grow" }, `${s.id} · ${s.la}`),
          modes.map((m) => el("a", { class: "btn small ghost", href: `#/debug/t1/${s.id}/${m}`, title: VL.ontleding.MODES[m].name }, VL.ontleding.MODES[m].icon))));
      });
      if (VL.ex) {
        body.append(el("h2", null, "T2 tot T22"));
        const grid = el("div", { class: "lessons" });
        Object.entries(VL.ex.types).forEach(([id, t]) => { if (id !== "T1") grid.append(el("a", { class: "lessonbtn", href: `#/debug/ex/${id}` }, el("span", null, el("b", null, id), " · ", t.name), el("span", null, "▶"))); });
        body.append(grid);
      }
      body.append(list);
    },
  };

  // Sound test: one button per role, to judge the click sounds by ear.
  function soundTest() {
    const S = VL.sound;
    const status = el("p", { class: "small muted", "aria-live": "polite" });
    const upd = () => {
      const st = S.status();
      status.textContent = !VL.store.state.settings.sound ? "Geluid staat uit (Instellingen)." :
        st.ready >= st.names ? `Alle ${st.names} geluiden zijn klaar.` : st.injected ? `Geluiden laden: ${st.ready}/${st.names}…` : "De geluiden laden na je eerste tik.";
      return st.ready >= st.names;
    };
    const iv = setInterval(() => { if (!document.body.contains(status) || upd()) clearInterval(iv); }, 400);
    upd();
    const play = (role, state) => {
      S.load();
      if (role === "saved") return S.event("saved");
      const pair = S.press(role, state);
      if (pair == null) return VL.ui.toast(VL.store.state.settings.sound ? "Nog niet geladen: probeer zo opnieuw." : "Geluid staat uit.");
      setTimeout(() => S.release(role, pair, state), 120);
    };
    const rows = [];
    S.ROLES.forEach((r) => {
      const states = typeof r.sound === "string" ? [undefined] : Object.keys(r.sound);
      states.forEach((state) => rows.push(el("div", { class: "row", style: "padding:6px 0;border-bottom:1px solid var(--line)" },
        el("button", { class: "btn small", type: "button", "data-nosound": "", onclick: () => play(r.role, state) }, "▶ " + r.role + (state ? " " + state : "")),
        el("span", { class: "lat" }, S.soundOf(r.role, state)), el("span", { class: "small muted" }, `volume ${r.volume.toFixed(2)}${r.event ? " · gebeurtenis" : ""}`))));
    });
    return el("div", { class: "card" }, el("h2", null, "Geluid testen"),
      el("p", { class: "small" }, "Eén knop per rol. Een knop speelt een 'down'- en een 'up'-klik van een willekeurig paar, met ±4% toonhoogte."), status, rows);
  }

  function playT1(body, sid, mode) {
    const host = el("div");
    body.append(host);
    VL.ontleding.play(host, { sid, mode }, {
      done(res) {
        if (VL.game && VL.game.recordItem) VL.game.recordItem({ type: "T1", id: "T1:" + sid }, res);
        VL.store.save();
        host.innerHTML = "";
        host.append(VL.ui.feedback(res.firstTry ? "good" : "info", {
          title: res.firstTry ? "Foutloos! Knap gedaan." : "Klaar. Fouten op: " + (res.rules.join(", ") || "volgorde"),
        }), el("a", { class: "btn", href: "#/debug" }, "Terug naar de lijst"));
      },
    });
  }

  function refresh() {
    const st = VL.store.state;
    const f = document.getElementById("pill-fire"), x = document.getElementById("pill-xp");
    if (f) f.textContent = "🔥 " + st.streak.count;
    if (x) x.textContent = "⭐ " + st.xp;
    const b = document.getElementById("btn-backup");
    if (b) b.classList.toggle("todo", VL.store.unsaved());
  }
  VL.app = { render, route, refresh };
  window.addEventListener("hashchange", render);
  window.addEventListener("DOMContentLoaded", () => {
    VL.store.load();
    try {
      const ql = new URLSearchParams(location.search).get("lang");
      if (ql && VL.parentI18n && VL.parentI18n[ql]) {
        VL.store.state.settings.parentLang = ql;
        VL.store.save(true);
      }
    } catch (e) { /* ignore */ }
    if (VL.game && VL.game.onStart) VL.game.onStart();
    render();
  });
})();
