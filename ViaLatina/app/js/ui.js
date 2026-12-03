// Shared UI: Lupa the wolf cub, feedback, options, keyboard, toast, modal, flag button.
(function () {
  "use strict";
  const VL = (window.VL = window.VL || {});
  const { el } = VL.u;

  // ---- Lupa ----
  const OUTFIT = {
    helm: '<path d="M22 34 Q50 2 78 34 L74 38 Q50 18 26 38Z" fill="#c9a43a" stroke="#8e6d10" stroke-width="2"/><path d="M50 6 Q60 -4 70 6" stroke="#b5532c" stroke-width="6" fill="none"/>',
    laurier: '<path d="M24 36 Q50 20 76 36" stroke="#5a7d2a" stroke-width="4" fill="none"/>' +
      [28, 36, 44, 56, 64, 72].map((x) => `<ellipse cx="${x}" cy="${31 - Math.abs(50 - x) / 6}" rx="4" ry="2.4" fill="#7da142" transform="rotate(${x < 50 ? -30 : 30} ${x} ${31 - Math.abs(50 - x) / 6})"/>`).join(""),
    toga: '<path d="M22 84 Q50 100 78 84 L82 100 L18 100Z" fill="#fff" stroke="#b5532c" stroke-width="3"/>',
    sjaal: '<path d="M26 80 Q50 92 74 80 L72 88 Q50 98 28 88Z" fill="#c0392b"/>',
  };
  function lupa(mood, size) {
    mood = mood || "happy";
    const eq = (VL.store && VL.store.state.inv && VL.store.state.inv.equip) || {};
    const eyes = mood === "happy"
      ? '<path d="M33 50 Q38 44 43 50" stroke="#2b2118" stroke-width="3.5" fill="none" stroke-linecap="round"/><path d="M57 50 Q62 44 67 50" stroke="#2b2118" stroke-width="3.5" fill="none" stroke-linecap="round"/>'
      : '<circle cx="38" cy="50" r="4.2" fill="#2b2118"/><circle cx="62" cy="50" r="4.2" fill="#2b2118"/><circle cx="39.5" cy="48.5" r="1.3" fill="#fff"/><circle cx="63.5" cy="48.5" r="1.3" fill="#fff"/>';
    const mouth = { happy: "M42 70 Q50 79 58 70", sad: "M42 75 Q50 68 58 75", think: "M43 72 L57 71" }[mood] || "M42 70 Q50 79 58 70";
    const brows = mood === "sad" ? '<path d="M32 42 L43 45 M68 42 L57 45" stroke="#5c4b3d" stroke-width="2.5" stroke-linecap="round"/>' : "";
    const svg = `<svg class="lupa ${mood}" viewBox="0 0 100 100" width="${size || 52}" height="${size || 52}" role="img" aria-label="Lupa de wolvenwelp">
      ${eq.outfit === "toga" ? OUTFIT.toga : ""}${eq.outfit === "sjaal" ? OUTFIT.sjaal : ""}
      <polygon points="18,44 26,8 46,32" fill="#8a7765"/><polygon points="82,44 74,8 54,32" fill="#8a7765"/>
      <polygon points="24,38 28,16 40,32" fill="#e8b4a0"/><polygon points="76,38 72,16 60,32" fill="#e8b4a0"/>
      <ellipse cx="50" cy="56" rx="34" ry="30" fill="#9c8873"/>
      <ellipse cx="50" cy="69" rx="20" ry="15" fill="#f2e7d8"/>
      ${brows}${eyes}
      <ellipse cx="50" cy="62" rx="5.5" ry="3.8" fill="#2b2118"/>
      <path d="${mouth}" stroke="#2b2118" stroke-width="2.6" fill="none" stroke-linecap="round"/>
      ${eq.hat ? OUTFIT[eq.hat] || "" : ""}
    </svg>`;
    const wrap = document.createElement("span");
    wrap.innerHTML = svg;
    return wrap.firstElementChild;
  }

  // ---- feedback ----
  function ruleChip(id) {
    const r = VL.ruleById[id];
    return el("span", { class: "rule", title: r ? r.short : id }, id + (r ? " · " + r.short : ""));
  }
  // kind: good | bad | info. opts: { title, rule, line, card, extra }
  // kind: good | bad | info. opts: { title, rule, line, extra, autoOpen }. The references in `rule`
  // and `line` become buttons that open a panel under the box (js/refs.js); with autoOpen the most
  // specific one opens by itself (second miss on the same question).
  function feedback(kind, opts) {
    opts = opts || {};
    const R = VL.refs;
    const r = opts.rule && VL.ruleById[opts.rule];
    const msg = el("div", { class: "msg" },
      opts.title ? el("p", null, el("b", null, opts.title)) : null,
      r ? el("p", null, R ? R.chip(opts.rule) : ruleChip(opts.rule), " ", r.line) : null,
      opts.line ? el("p", { class: "small" }, R ? R.render(opts.line, R.nearLatin(document.body)) : opts.line) : null,
      opts.extra ? (opts.extra.nodeType ? opts.extra : el("p", { class: "small", html: opts.extra })) : null);
    const box = el("div", { class: `fb ${kind} pop`, role: kind === "bad" ? "alert" : "status", "data-refhost": "" },
      lupa(kind === "good" ? "happy" : kind === "bad" ? "sad" : "think"), msg);
    const wrap = el("div", { class: "fbwrap" }, box);
    if (opts.autoOpen && R) R.openBest(box);
    return wrap;
  }

  function shake(node) {
    if (!node) return;
    node.classList.remove("shake");
    void node.offsetWidth;
    node.classList.add("shake");
  }

  // ---- keyboard: 1-9 choose an option, Enter checks / continues ----
  const keys = { opts: [], primary: null };
  function setOptions(btns) { keys.opts = btns || []; }
  function setPrimary(btn) { keys.primary = btn || null; }
  document.addEventListener("keydown", (ev) => {
    if (ev.metaKey || ev.ctrlKey || ev.altKey) return;
    const inInput = ev.target && /^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName);
    if (ev.key === "Enter") {
      if (ev.target && ev.target.tagName === "TEXTAREA") return;
      if (ev.target && ev.target.closest && ev.target.closest(".refbtn, .refpanel")) return; // a reference button or link: let it act
      const b = keys.primary;
      if (b && document.body.contains(b) && !b.disabled) { ev.preventDefault(); b.click(); }
      return;
    }
    if (inInput) return;
    const n = parseInt(ev.key, 10);
    if (n >= 1 && n <= 9) {
      const b = keys.opts.filter((x) => document.body.contains(x))[n - 1];
      if (b && !b.disabled) { ev.preventDefault(); b.click(); }
    }
  });

  // Multiple choice. options: [{ label | html, value, lat }]. Returns the button list.
  function options(host, list, onPick, opts) {
    opts = opts || {};
    const box = el("div", { class: "opts " + (opts.cols === 1 ? "one" : list.length > 4 ? "many" : "") });
    const btns = list.map((o, i) => {
      const b = el("button", { class: "opt" + (o.lat ? " lat" : ""), type: "button", "data-v": String(o.value) },
        i < 9 ? el("span", { class: "k" }, String(i + 1)) : null,
        o.html ? el("span", { html: o.html }) : el("span", null, o.label));
      b.addEventListener("click", () => onPick(o.value, b, o));
      box.append(b);
      return b;
    });
    host.append(box);
    if (!opts.noKeys) setOptions(btns);
    return btns;
  }

  function toast(msg, ms) {
    const t = el("div", { class: "toast pop", role: "status" }, msg);
    document.body.append(t);
    setTimeout(() => t.remove(), ms || 2200);
  }

  function modal(content, buttons) {
    const bg = el("div", { class: "modal-bg" });
    const box = el("div", { class: "modal pop", role: "dialog", "aria-modal": "true" });
    box.append(content.nodeType ? content : el("div", { html: content }));
    const row = el("div", { class: "row", style: "justify-content:flex-end;margin-top:12px" });
    // Also closes with Escape and when the page changes (browser back, a link), so a dialog never
    // stays on top of another screen and blocks it.
    const close = () => { bg.remove(); window.removeEventListener("hashchange", close); document.removeEventListener("keydown", onKey); };
    const onKey = (e) => { if (e.key === "Escape") close(); };
    window.addEventListener("hashchange", close);
    document.addEventListener("keydown", onKey);
    (buttons || [{ label: "Sluiten" }]).forEach((b) => {
      row.append(el("button", { class: "btn " + (b.ghost ? "ghost" : ""), type: "button", onclick: () => { if (!b.onClick || b.onClick() !== false) close(); } }, b.label));
    });
    box.append(row);
    bg.append(box);
    bg.addEventListener("click", (e) => { if (e.target === bg) close(); });
    document.body.append(bg);
    return { close, box };
  }

  // "Klopt dit niet?" -> flags the item for the Ouders screen.
  function flagButton(itemId, describe) {
    return el("button", {
      class: "flag", type: "button",
      onclick: () => {
        const ta = el("textarea", { placeholder: "Wat klopt er niet? (mag leeg blijven)" });
        modal(el("div", null, el("h3", null, "Klopt dit niet?"), el("p", { class: "small muted" }, "Je ouders zien deze melding. Bedankt!"), ta), [
          { label: "Annuleer", ghost: true },
          { label: "Meld", onClick: () => {
            const st = VL.store.state;
            st.flags.push({ id: itemId, what: typeof describe === "function" ? describe() : describe || "", note: ta.value.trim(), date: new Date().toISOString() });
            VL.store.save();
            toast("Gemeld. Dank je!");
          } },
        ]);
      },
    }, "Klopt dit niet?");
  }

  VL.ui = { lupa, ruleChip, feedback, shake, setOptions, setPrimary, keys, options, toast, modal, flagButton };
})();
