// Moving progress between devices with a file: the 💾 menu ("bewaar" or "laad een nieuwer bestand").
// Loading compares the file with this device first, so an old file never silently replaces newer work.
(function () {
  "use strict";
  const VL = (window.VL = window.VL || {});
  const { el } = VL.u;

  const when = (iso) => (iso ? new Date(iso).toLocaleString("nl-BE", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }) : "onbekend");
  const answers = (st) => VL.store.progress(st);
  const line = (st) => `${st.xp || 0} XP · ${(st.stats && st.stats.answers) || 0} antwoorden · ${(st.stats && st.stats.flashReviews) || 0} kaarten overhoord · ${Object.keys(st.lessons || {}).length} knopen geoefend`;

  function bewaar() {
    return VL.store.download().then((ok) => { if (ok) VL.ui.toast("Voortgang bewaard. Laad dit bestand op je andere toestel."); });
  }

  function apply(text) {
    VL.store.importJson(text);
    if (VL.game && VL.game.applySkin) VL.game.applySkin();
    VL.ui.toast("Voortgang geladen!");
    if (location.hash === "#/app") window.dispatchEvent(new HashChangeEvent("hashchange"));
    else location.hash = "#/app";
  }

  // Ask before replacing: show both sides; warn when the file has less progress than this device.
  function confirmLoad(text) {
    let file;
    try { file = VL.store.peek(text); } catch (e) { VL.ui.toast("Dit bestand kan ik niet lezen."); return; }
    const here = VL.store.state;
    if (!answers(here) && !here.xp) return apply(text); // nothing to lose on this device
    const older = answers(file.state) < answers(here);
    const same = answers(file.state) === answers(here) && (file.state.xp || 0) === (here.xp || 0);
    const otherName = file.state.profile && here.profile && file.state.profile.name !== here.profile.name ? file.state.profile.name : null;
    const box = el("div", null,
      el("h3", null, older ? "Let op: dit bestand is ouder" : same ? "Dit bestand is hetzelfde" : "Nieuwer bestand gevonden"),
      el("p", { class: "small" }, el("b", null, "In het bestand: "), line(file.state), el("br"), el("span", { class: "muted" }, `bewaard op ${when(file.exported)}`)),
      el("p", { class: "small" }, el("b", null, "Op dit toestel: "), line(here)),
      otherName ? el("p", { class: "small" }, `Dit bestand is van ${otherName}.`) : null,
      el("p", { class: "small" }, older
        ? "Op dit toestel staat meer voortgang. Als je het bestand laadt, verlies je die. Bewaar eerst een back-up als je twijfelt."
        : "Het bestand vervangt de voortgang op dit toestel."));
    VL.ui.modal(box, older
      ? [{ label: "Laad toch", ghost: true, onClick: () => apply(text) }, { label: "Annuleer" }]
      : [{ label: "Annuleer", ghost: true }, { label: "Laad dit bestand", onClick: () => apply(text) }]);
  }

  // One hidden file input for the whole app.
  let input = null;
  function laad() {
    if (!input) {
      input = el("input", { type: "file", accept: "application/json,.json", class: "hidden", id: "sync-file", "aria-label": "Kies een back-upbestand" });
      input.addEventListener("change", () => {
        const f = input.files[0];
        input.value = "";
        if (!f) return;
        const rd = new FileReader();
        rd.onload = () => confirmLoad(String(rd.result));
        rd.readAsText(f);
      });
      document.body.append(input);
    }
    input.click();
  }

  // The 💾 menu.
  function menu() {
    const st = VL.store.state;
    const m = VL.ui.modal(el("div", { class: "syncmenu" },
      el("h3", null, "Je voortgang"),
      !st.profile ? el("p", { class: "small" }, "Heb je al geoefend op een ander toestel? Laad hier het bestand dat je daar bewaarde.") : el("p", { class: "small" }, "Op dit toestel: ", line(st), ".", el("br"),
        el("span", { class: "muted" }, st.backup && st.backup.at ? `Laatste back-up: ${when(st.backup.at)}${VL.store.unsaved() ? " (daarna nog geoefend)" : ""}.` : "Nog geen back-up.")),
      st.profile ? el("button", { class: "btn wide", type: "button", id: "sync-save", onclick: () => { m.close(); bewaar(); } }, "💾 Bewaar je voortgang in een bestand") : null,
      st.profile ? el("p") : null,
      el("button", { class: "btn ghost wide", type: "button", id: "sync-load", onclick: () => { m.close(); laad(); } }, "📂 Laad een nieuwer bestand"),
      el("p", { class: "small muted" }, "Wissel je van toestel? Bewaar hier, laad het bestand op het andere toestel. Kom je terug: laad dan hier het nieuwste bestand.")),
    [{ label: "Sluiten", ghost: true }]);
  }

  VL.sync = { menu, bewaar, laad, confirmLoad };
})();
