// Router and app shell. Screens register themselves in VL.screens; the hash selects one.
(function () {
  "use strict";
  const VL = (window.VL = window.VL || {});
  const { el } = VL.u;
  VL.screens = VL.screens || {};

  const TABS = [
    ["home", "🏛️", "Kaart"], ["hydra", "🐉", "Hydra"], ["arena", "⚔️", "Arena"], ["kaarten", "📜", "Kaarten"], ["overhoor", "🃏", "Overhoor"], ["winkel", "🪙", "Winkel"], ["instellingen", "⚙️", "Instellingen"],
  ];

  function route() {
    const h = decodeURIComponent(location.hash.replace(/^#\/?/, "").replace(/\?.*$/, ""));
    const [name, ...args] = h.split("/");
    return { name: name || "home", args };
  }

  function chrome(main, r, opts) {
    const st = VL.store.state;
    const top = el("div", { class: "topbar" });
    // Back to the start page of the bundle (woordenschat, samenvatting, werkboek). Relative, so it works on file:// too.
    top.append(el("a", { class: "iconbtn home", href: "../../index.html", "aria-label": "Naar de startpagina Latijn", title: "Startpagina: woordenschat, samenvatting en werkboek" }, "🏠"));
    if (opts.back) top.append(el("a", { class: "iconbtn", href: opts.back, "aria-label": "Terug", style: "display:inline-flex;align-items:center;text-decoration:none" }, "←"));
    top.append(el("div", { class: "title" }, opts.title || "Via Latina"));
    if (VL.game) {
      top.append(el("span", { class: "pill", title: "Vuur van Vesta", id: "pill-fire" }, "🔥 " + st.streak.count));
      top.append(el("span", { class: "pill", title: "XP", id: "pill-xp" }, "⭐ " + st.xp));
    }
    if (st.profile) {
      // Back-up button, on every screen. The dot shows progress that is not in a back-up yet.
      // Opens a small menu: save the progress to a file, or load a newer file from another device.
      const b = el("button", { class: "iconbtn backup" + (VL.store.unsaved() ? " todo" : ""), id: "btn-backup", type: "button", "aria-label": "Voortgang bewaren of laden", title: "Voortgang bewaren of laden" }, "💾");
      b.addEventListener("click", () => VL.sync.menu());
      top.append(b);
    }
    main.append(top);
    if (!opts.noTabs) {
      const bar = el("nav", { class: "tabbar", "aria-label": "Menu" });
      TABS.forEach(([n, ic, lab]) => bar.append(el("a", { href: "#/" + n, class: r.name === n ? "on" : "" }, el("span", { class: "ic", "aria-hidden": "true" }, ic), lab)));
      main.append(bar);
    }
  }

  let current = null;
  function render() {
    const r = route();
    const main = document.getElementById("app");
    if (current && current.leave) try { current.leave(); } catch (e) { /* ignore */ }
    main.innerHTML = "";
    VL.ui.setOptions([]);
    VL.ui.setPrimary(null);
    const st = VL.store.state;
    if (!st.profile && r.name !== "welkom" && r.name !== "debug" && VL.screens.welkom) { location.hash = "#/welkom"; return; }
    const screen = VL.screens[r.name] || VL.screens.home || VL.screens.debug;
    const body = el("div", { class: "screen" });
    const opts = (screen.chrome && screen.chrome(r.args)) || {};
    document.body.dataset.screen = VL.screens[r.name] ? r.name : "home"; // per-screen skin (Kaarten: looseleaf, as on the start page)
    chrome(main, r, opts);
    main.append(body);
    current = screen.render(body, r.args) || null;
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
    if (VL.game && VL.game.onStart) VL.game.onStart();
    render();
  });
})();
