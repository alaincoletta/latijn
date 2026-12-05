"""Interactive hints (js/refs.js), on file:// at 390x844.

A. Coverage: builds the hint lines the app produces (case and function lines for every token of
   the sentence bank, verb lines for every finite verb, the word line of every lexicon entry, the
   text, culture, look-alike, card 2 and card 3 lines) and checks that each has a reference button
   whose panel opens with a highlight where one is expected.
B. Behaviour: a reference opens a panel under the hint (aria-expanded, labelled region, highlight,
   max ~45% of the screen, clear of the Controleer/Verder button); a second tap and Escape close
   it; the second miss on a question opens one by itself; "Lijkt op" switches the word; the
   "Open de hele kaart" route highlights the same place; opening panels changes no score; the
   lesson result, the Hydra and the ontleding hint use the same buttons. No console errors.
Run: uv run --with playwright python tools/qa_refs.py
"""
import json
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
APP = (ROOT / "app" / "index.html").as_uri()
OUT = ROOT / "qa" / "refs"
OUT.mkdir(parents=True, exist_ok=True)
errors, notes = [], []

COVERAGE_JS = r"""
() => {
  const M = VL.morph, TE = VL.teach, H = VL.ex.helpers, R = VL.refs;
  const lines = [];   // [source, text, expectHighlight]
  const add = (src, text, hl) => lines.push([src, text, hl]);
  VL.bank.all().forEach((s) => s.tokens.forEach((t) => {
    if (t.gloss || !t.id) return;
    const e = M.byId(t.id);
    if (t.cas && e && ["subst", "adj", "vnw", "naam"].includes(e.pos)) {
      const cl = TE.caseLine(t);
      if (/^Kaart/.test(cl)) add("caseLine", cl, e.pos !== "vnw" || e.la === "is");
      if (t.fn) add("fnMistake", TE.fnMistake(t, s.tokens).line, true);
    }
    if (t.pv) add("verbLine", TE.verbLine(t), true);
  }));
  VL.lexicon.forEach((e) => {
    add("lexLine", H.lexLine(e), false);
    if (e.pos === "subst" && e.gen) add("T4 genitive", "Kaart 1, stap 1: de genitief zegt welke klasse het is. " + H.lexLine(e), true);
  });
  VL.texts.forEach((tx) => tx.questions.forEach((q) => {
    if (q.lines) add("T19 word", `Tekst '${tx.title}', r. ${q.lines.join(", ")}: lees die regel nog eens. Kleine woorden tellen mee.`, true);
    if (q.q && /r\. \d/.test(q.q)) add("T19 mc", `Tekst '${tx.title}', ${q.q.match(/r\. [\d-]+/)[0]}: lees die regels nog eens en zoek het antwoord in de tekst.`, true);
  }));
  const CT = { voorspellen: "voorspellen in de oudheid", paris: "Paris en Troje", troje: "de Trojaanse oorlog", "echt-troje": "het echte Troje", reizen: "reizen in de oudheid", odysseus: "Odysseus" };
  VL.culture.forEach((c) => add("T20", c.topic === "grammatica" ? `Onthoud (samenvatting grammatica): ${c.a}.` : `Cultuur (${CT[c.topic]}): ${c.a}.`, true));
  (VL.seeds.Cstudy || []).forEach((row) => add("T16", `vici = hij overwon. Onthoud: ${row[0].replace(/<[^>]+>/g, "")}`, true));
  ["nom", "gen", "dat", "acc", "abl", "voc"].forEach((c) => add("T13", `Kaart 1, stap 2: ${TE.CARD1_FN[c]}. ('x' hoort bij de ${M.CASE_NAME[c]}.)`, true));
  VL.seeds.F2.forEach(([form, label]) => add("T15 F2", `Kaart 3 (is, ea, id): ${form} = ${label.replace(/\.$/, "")}.`, true));
  add("T15 refl", "Kaart 3: se, sui, sibi en suus wijzen naar het onderwerp (reflexief). eius, eum, eos, earum wijzen naar iemand anders.", true);
  add("ontleding ref", "eius is niet-reflexief: het wijst naar iemand anders dan het onderwerp. Kijk naar genus en getal (Kaart 3).", true);
  add("ontleding s6", "Kaart 3, stappenplan stap 6: is het goed Nederlands? Kijk naar de Nederlandse woordvolgorde.", true);
  add("T11", "dedit: actief ind. perf. 3de p. enk. (dare). Kaart 2: perfectum = 2e stamtijd + -i, -isti, -it, -imus, -istis, -erunt.", true);
  add("T11", "erat: actief ind. imperf. 3de p. enk. (esse). Kaart 2: imperfectum -ba-; futurum -b- of -a-/-e-; praesens: stam + uitgang.", true);
  add("T5", "hostes = nom. mv. / acc. mv. van hostis, hostis, m.. Kaart 1: -es = nom. mv. · acc. mv. m./v.", true);
  add("T7", "Kaart 1: rex, regis, m. → 2e klasse. acc. mv.: -es.", true);

  const host = document.createElement("div");
  host.setAttribute("data-refhost", "");
  document.body.append(host);
  const kinds = {}, fails = [];
  let refsTotal = 0;
  lines.forEach(([src, text, hl]) => {
    const segs = R.parse(text);
    const refs = segs.filter((s) => s.ref);
    if (!refs.length) { fails.push(`${src}: no reference in "${text}"`); return; }
    refs.forEach((s) => {
      refsTotal++;
      kinds[s.ref.kind] = (kinds[s.ref.kind] || 0) + 1;
      const b = document.createElement("button");
      host.innerHTML = ""; host.append(b);
      let panel;
      try { panel = R.open(s.ref, b); } catch (e) { fails.push(`${src}: open threw ${e} for "${text}"`); return; }
      const body = panel && panel.querySelector(".rp-body");
      if (!body || !body.textContent.trim()) fails.push(`${src}: empty panel for "${text}"`);
      const want = hl && s.ref.kind !== "word" && !(s.ref.kind === "c1end" && !s.ref.end && !s.ref.klasse);
      if (want && !panel.querySelector(".hl, .hl-strong")) fails.push(`${src}: no highlight (${s.ref.kind} ${JSON.stringify(s.ref)}) for "${text}"`);
      if (!panel.querySelector(".rp-foot a[href^='#/kaarten/']")) fails.push(`${src}: no link to Kaarten`);
      R.close();
    });
  });
  host.remove();
  return { lines: lines.length, refs: refsTotal, kinds, fails: fails.slice(0, 40), failCount: fails.length };
}
"""


def main():
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={"width": 390, "height": 844})
        page = ctx.new_page()
        page.add_init_script("window.VL_TEST_FAST = true;")
        page.on("console", lambda m: errors.append(f"console {m.type}: {m.text}") if m.type in ("error", "warning") else None)
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        page.goto(APP)
        page.wait_for_timeout(400)
        page.fill('input[type="text"]', "Test")
        page.get_by_role("button", name="Ave! We beginnen").click()
        page.wait_for_timeout(400)

        # ---- A. coverage ----
        cov = page.evaluate(COVERAGE_JS)
        notes.append(f"coverage: {cov['lines']} hint lines, {cov['refs']} references, kinds {json.dumps(cov['kinds'])}")
        if cov["failCount"]:
            errors.append(f"coverage: {cov['failCount']} failures")
            errors.extend("  " + f for f in cov["fails"])

        # ---- B. behaviour ----
        score = lambda: page.evaluate("JSON.stringify({xp: VL.store.state.xp, m: VL.store.state.mastery, s: VL.store.state.stats, h: VL.store.state.hydra})")
        # a T4 item: "Kaart 1, stap 1 … Woordenlijst #N"
        page.evaluate("location.hash = '#/debug/ex/T4'")
        page.wait_for_timeout(400)
        page.evaluate("VL.ex._wrong()")
        page.wait_for_timeout(300)
        before = score()
        btns = page.locator(".fb .refbtn")
        labels = btns.all_inner_texts()
        if not any("Kaart 1, stap 1" in x for x in labels) or not any("Woordenlijst" in x for x in labels):
            errors.append(f"T4 hint buttons: {labels}")
        word = page.locator(".fb .refbtn", has_text="Woordenlijst").first
        word.click()
        page.wait_for_timeout(300)
        panel = page.locator(".refpanel")
        if panel.count() != 1:
            errors.append("no panel after tapping Woordenlijst")
        else:
            if word.get_attribute("aria-expanded") != "true":
                errors.append("aria-expanded not true")
            if panel.get_attribute("role") != "region" or not panel.get_attribute("aria-label"):
                errors.append("panel is not a labelled region")
            # directly under the feedback box
            if not page.evaluate("document.querySelector('.fb').nextElementSibling === document.querySelector('.refpanel')"):
                errors.append("panel is not directly under the hint")
            vh = page.evaluate("innerHeight")
            h = panel.bounding_box()["height"]
            if h > 0.46 * vh:
                errors.append(f"panel height {h:.0f}px > 45% of {vh}px")
            pb = panel.bounding_box()
            act = page.locator(".actions").bounding_box()
            if pb["y"] + pb["height"] > act["y"] + 1:
                errors.append(f"panel bottom {pb['y'] + pb['height']:.0f} under the actions bar at {act['y']:.0f}")
            if page.locator(".refpanel table").count() == 0:
                errors.append("word panel has no forms table")
            page.screenshot(path=str(OUT / "word-panel.png"), full_page=False)
            notes.append(f"word panel: {panel.locator('.rp-title').inner_text()}, {page.locator('.refpanel .rp-word').count()} look-alikes")
        # second tap closes
        word.click()
        page.wait_for_timeout(200)
        if page.locator(".refpanel").count() != 0 or word.get_attribute("aria-expanded") != "false":
            errors.append("second tap did not close the panel")
        # the card reference, then Escape
        card = page.locator(".fb .refbtn", has_text="Kaart 1").first
        card.click()
        page.wait_for_timeout(300)
        if page.locator(".refpanel .hl, .refpanel .hl-strong").count() == 0:
            errors.append("card panel has no highlight")
        page.screenshot(path=str(OUT / "card-panel.png"), full_page=False)
        href = page.locator(".refpanel .rp-foot a").get_attribute("href")
        page.keyboard.press("Escape")
        page.wait_for_timeout(200)
        if page.locator(".refpanel").count() != 0:
            errors.append("Escape did not close the panel")
        if score() != before:
            errors.append("opening panels changed the score")
        # the route of "Open de hele kaart" shows the same highlight
        page.evaluate(f"location.hash = '{href}'")
        page.wait_for_timeout(500)
        n_hl = page.locator(".screen .hl, .screen .hl-strong").count()
        if n_hl == 0:
            errors.append(f"route {href} shows no highlight")
        else:
            notes.append(f"route {href}: {n_hl} highlighted cells")
        page.screenshot(path=str(OUT / "kaarten-route.png"), full_page=False)
        page.evaluate("location.hash = '#/kaarten/woorden/49'")
        page.wait_for_timeout(500)
        if page.locator(".wordtbl tr.hl-strong[data-id='urbs'], .lexrow.hl-strong[data-id='urbs']").count() != 1:
            errors.append("#/kaarten/woorden/49 does not highlight urbs")

        # second miss on the same question opens the most specific reference by itself
        page.evaluate("location.hash = '#/debug/ex/T2/vir|la'")  # vir: look-alikes vis, vinum, vita
        page.wait_for_timeout(400)
        page.evaluate("VL.ex._wrong()")
        page.wait_for_timeout(250)
        first = page.locator(".refpanel").count()
        page.evaluate("VL.ex._wrong()")
        page.wait_for_timeout(350)
        if first != 0 or page.locator(".refpanel").count() != 1:
            errors.append(f"auto-open: after 1st miss {first} panels, after 2nd {page.locator('.refpanel').count()}")
        elif "Woordenlijst" not in page.locator(".refpanel .rp-title").inner_text():
            errors.append("auto-open did not pick the word reference")
        else:
            notes.append("second miss opened: " + page.locator(".refpanel .rp-title").inner_text())
        # Lijkt op switches the word in the same panel
        sims = page.locator(".refpanel .rp-word")
        if not sims.count():
            errors.append("vir has no 'Lijkt op' words")
        else:
            t0 = page.locator(".refpanel .rp-title").inner_text()
            sims.first.click()
            page.wait_for_timeout(250)
            t1 = page.locator(".refpanel .rp-title").inner_text()
            if t0 == t1 or page.locator(".refpanel").count() != 1:
                errors.append("Lijkt op did not switch the word")
            else:
                notes.append(f"Lijkt op: {t0} -> {t1}")
        # the next question closes it
        page.evaluate("VL.ex._solve()")
        page.wait_for_timeout(900)
        if page.locator(".refpanel").count():
            errors.append("the panel stayed open after the answer")

        # rule chip and the ontleding hint
        page.evaluate("location.hash = '#/debug/t1/g04/stap'")
        page.wait_for_timeout(400)
        page.evaluate("VL.ex._wrong()")
        page.wait_for_timeout(300)
        chip = page.locator(".fb .refbtn.rule").first
        if not chip.count():
            errors.append("no rule chip button in the ontleding")
        else:
            chip.click()
            page.wait_for_timeout(300)
            txt = page.locator(".refpanel").inner_text()
            if "Jouw fout op de toets" not in txt or "Voorbeeld" not in txt:
                errors.append("rule panel lacks the mistake or the example")
            page.screenshot(path=str(OUT / "rule-panel.png"), full_page=False)
        page.evaluate("VL.ex._solve()")  # finish step 1
        for _ in range(12):
            page.wait_for_timeout(150)
            if "Stap 4" in page.locator(".question").inner_text():
                break
            page.evaluate("VL.ex._solve()")
        page.locator("button", has_text="Hint").click()
        page.wait_for_timeout(300)
        if not page.locator(".fb.info .refbtn").count():
            errors.append("the ontleding hint in step 4 has no reference button")

        # lesson result and Hydra
        page.evaluate("location.hash = '#/les/c-k1/0'")
        page.wait_for_timeout(400)
        n = 0
        for _ in range(500):
            page.wait_for_timeout(50)
            if "in één keer juist" in page.inner_text("#app"):
                break
            pr = page.locator(".actions .btn.primary:not(.hidden)")
            if pr.count() and pr.first.inner_text().strip() == "Verder" and pr.first.is_enabled():
                pr.first.click(); n += 1; continue
            if n % 3 == 0 and page.evaluate("!!(VL.ex && VL.ex._wrong)"):
                page.evaluate("VL.ex._wrong()"); n += 1; page.wait_for_timeout(100); continue
            page.evaluate("VL.ex._solve && VL.ex._solve()")
            page.wait_for_timeout(100)
        res_chips = page.locator(".lexrow .refbtn.rule")
        if not res_chips.count():
            notes.append("lesson result: no rule chips (no mistakes with a rule)")
        else:
            res_chips.first.click()
            page.wait_for_timeout(250)
            if page.locator(".refpanel").count() != 1:
                errors.append("lesson result chip did not open a panel")
            page.screenshot(path=str(OUT / "result-panel.png"), full_page=False)
        page.evaluate("location.hash = '#/hydra'")
        page.wait_for_timeout(400)
        hy = page.locator(".lexrow .refbtn.rule")
        if hy.count():
            hy.first.click()
            page.wait_for_timeout(250)
            if page.locator(".refpanel").count() != 1:
                errors.append("Hydra chip did not open a panel")
            page.screenshot(path=str(OUT / "hydra-panel.png"), full_page=False)
        else:
            notes.append("Hydra: no rule chips")
        b.close()

    for n_ in notes:
        print("  ok  " + n_)
    if errors:
        print("FAIL")
        for e in errors:
            print("   ", e)
        sys.exit(1)
    print("OK: every hint reference opens its passage with a highlight; panel behaviour, routes and other places work")


if __name__ == "__main__":
    main()
