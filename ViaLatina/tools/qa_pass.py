"""'Weet ik niet' (pass) check. In every exercise type (T2-T23) and in every step of the ontleding, in
its three modes, the pass button:
  - shows the answer, why (a rule, a card line, the word list, a text or culture) and a tip for next time;
  - waits for 'Verder' (the explanation does not disappear by itself);
  - counts as a mistake: the item never ends as 'Foutloos';
  - never blocks: an item answered with only passes still finishes.
Also: a right answer after a pass on another question keeps working, and the button fits a 360 px phone.
Run: uv run --with playwright python tools/qa_pass.py [runs-per-type]
"""
import pathlib
import re
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
APP = (ROOT / "app" / "index.html").as_uri()
OUT = ROOT / "qa" / "pass"
OUT.mkdir(parents=True, exist_ok=True)
RUNS = int(sys.argv[1]) if len(sys.argv) > 1 else 4
WHY = re.compile(r"R\d+ ·|Kaart \d|Woordenlijst|Onthoud|Cultuur \(|Verhalend perfectum|Tekst '|is geen werkwoord|is reflexief|is niet-reflexief|zijn allebei|= ")
TIP = "Zo lukt het volgende keer:"
PASS = ".actions .passbtn:not(.hidden)"
VERDER = ".actions .btn.primary:not(.hidden)"
# Sentences that reach every step: adjectives, a prepositional group, a pronoun, two clauses, no subject.
SENTENCES = ["g13", "g04", "t1b-03", "t4-05", "t2-09", "x03", "c3-18", "d13"]

errors, requests = [], []


def finished(page):
    body = page.inner_text("#app")
    return "Klaar." in body or "Foutloos" in body


def pass_through(page, tag, shots):
    """Answers every question of the open item with the pass button. Returns the number of passes."""
    passes = 0
    for _ in range(120):
        if finished(page):
            break
        btn = page.locator(PASS)
        if btn.count() and btn.last.is_visible():
            btn.last.click()
            page.wait_for_timeout(120)
            box = page.locator(".fb.pass")
            if not box.count():
                errors.append(f"{tag}: pass {passes + 1} showed no explanation")
                page.screenshot(path=str(OUT / f"{tag}-no-box.png"), full_page=True)
                break
            txt = box.last.inner_text()
            if TIP not in txt:
                errors.append(f"{tag}: no tip in {txt!r}")
            if "Het antwoord:" not in txt and "in het groen" not in txt:
                errors.append(f"{tag}: no answer in {txt!r}")
            if not WHY.search(txt):
                errors.append(f"{tag}: explanation gives no reason: {txt!r}")
            if "undefined" in txt or "null" in txt or "[object" in txt:
                errors.append(f"{tag}: broken text in {txt!r}")
            if shots and passes < 3:
                page.screenshot(path=str(OUT / f"{tag}-{passes}.png"), full_page=True)
            passes += 1
            # The explanation stays until 'Verder': it is still there after the usual pause.
            page.wait_for_timeout(250)
            if not finished(page) and not page.locator(".fb.pass").count():
                errors.append(f"{tag}: the explanation of pass {passes} went away by itself")
            continue
        verder = page.locator(VERDER, has_text="Verder")
        if verder.count() and verder.last.is_enabled():
            verder.last.click()
            page.wait_for_timeout(150)
            continue
        page.wait_for_timeout(150)
    else:
        errors.append(f"{tag}: the item did not finish with passes only")
        page.screenshot(path=str(OUT / f"{tag}-stuck.png"), full_page=True)
    return passes


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(viewport={"width": 360, "height": 780})
        page = ctx.new_page()
        page.on("console", lambda m: errors.append(f"console {m.type}: {m.text}") if m.type in ("error", "warning") else None)
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        page.on("request", lambda r: requests.append(r.url) if not r.url.startswith(("file:", "data:", "blob:")) else None)
        page.add_init_script("window.VL_TEST_FAST = true;")
        page.goto(APP + "#/debug")
        page.wait_for_timeout(300)

        # 1. every exercise type
        types = page.evaluate("Object.keys(VL.ex.types).filter(t => t !== 'T1')")
        for t in types:
            before = len(errors)
            for run in range(RUNS):
                page.evaluate(f"location.hash = '#/debug/ex/{t}?' + Math.random()")
                page.wait_for_timeout(300)
                if not page.locator(PASS).count():
                    errors.append(f"{t} run {run}: no pass button")
                    continue
                n = pass_through(page, f"{t}-{run}", run == 0)
                body = page.inner_text("#app")
                if n and "Foutloos" in body:
                    errors.append(f"{t} run {run}: {n} passes, but the item ended as 'Foutloos'")
            print(f"{t}: {'ok' if len(errors) == before else 'FAIL'}")

        # 2. the ontleding: every step, three modes
        for sid in SENTENCES:
            if not page.evaluate("id => !!VL.bank.get(id)", sid):
                errors.append(f"sentence {sid} is not in the bank")
                continue
            for mode in ("stap", "snel", "meester"):
                before = len(errors)
                tag = f"T1-{sid}-{mode}"
                page.evaluate(f"location.hash = '#/debug/t1/{sid}/{mode}?' + Math.random()")
                page.wait_for_timeout(300)
                n = pass_through(page, tag, sid == SENTENCES[0])
                body = page.inner_text("#app")
                if not n:
                    errors.append(f"{tag}: no pass was possible")
                if "Foutloos" in body:
                    errors.append(f"{tag}: {n} passes, but the sentence ended as 'Foutloos'")
                if len(errors) != before:
                    print(f"{tag}: FAIL")
            print(f"T1 {sid}: checked")

        # 3. one pass, then right answers: the item goes on and ends with a mistake; no pass = Foutloos
        page.evaluate("location.hash = '#/debug/ex/T12?' + Math.random()")
        page.wait_for_timeout(300)
        page.locator(PASS).last.click()
        page.wait_for_timeout(150)
        page.locator(VERDER, has_text="Verder").last.click()
        page.wait_for_timeout(200)
        if not page.locator(PASS).count():
            errors.append("T12: after a pass the next question has no pass button")
        for _ in range(20):
            if finished(page):
                break
            v = page.locator(VERDER, has_text="Verder")
            if v.count() and v.last.is_enabled():
                v.last.click()
            else:
                page.evaluate("VL.ex._solve && VL.ex._solve()")
            page.wait_for_timeout(300)
        if "Klaar." not in page.inner_text("#app"):
            errors.append("T12: pass on the case, then the right function: the item should end with a mistake")
        page.evaluate("location.hash = '#/debug/ex/T12?' + Math.random()")
        page.wait_for_timeout(300)
        for _ in range(20):
            if finished(page):
                break
            v = page.locator(VERDER, has_text="Verder")
            if v.count() and v.last.is_enabled():
                v.last.click()
            else:
                page.evaluate("VL.ex._solve && VL.ex._solve()")
            page.wait_for_timeout(300)
        if "Foutloos" not in page.inner_text("#app"):
            errors.append("T12 without a pass should end as 'Foutloos'")

        # 3b. sweep: the first pass on up to 250 items of every type (all of them for the small types)
        page.evaluate("location.hash = '#/debug'")
        page.wait_for_timeout(300)
        bad = page.evaluate(
            """(tip) => {
              const out = [];
              let n = 0;
              Object.keys(VL.ex.types).forEach((type) => {
                const keys = VL.ex.keys(type, {});
                const step = Math.max(1, Math.floor(keys.length / 250));
                for (let k = 0; k < keys.length; k += step) {
                  const item = VL.ex.make(type, keys[k]);
                  if (!item) continue;
                  if (type === 'T1') item.mode = ['stap', 'snel', 'meester'][k % 3];
                  const host = document.createElement('div');
                  document.body.append(host);
                  try {
                    VL.ex.play(host, item, { done() {} });
                    const b = host.querySelector('.actions .passbtn:not(.hidden)');
                    if (!b) { out.push(item.id + ': no pass button'); continue; }
                    b.click();
                    const box = host.querySelector('.fb.pass');
                    const txt = box ? box.innerText : '';
                    if (!box) out.push(item.id + ': no explanation');
                    else if (!txt.includes(tip)) out.push(item.id + ': no tip');
                    else if (!txt.includes('Het antwoord:') && !txt.includes('in het groen')) out.push(item.id + ': no answer');
                    else if (/undefined|\\bnull\\b|\\[object|NaN/.test(txt)) out.push(item.id + ': broken text: ' + txt.replace(/\\n+/g, ' | ').slice(0, 220));
                    else if (txt.split('\\n').filter((x) => x.trim()).length < 4) out.push(item.id + ': no reason: ' + txt.replace(/\\n+/g, ' | ').slice(0, 220));
                    n++;
                  } catch (e) { out.push(item.id + ': ' + e.message); }
                  host.remove();
                }
              });
              return { n, out };
            }""",
            TIP,
        )
        print(f"sweep: first pass on {bad['n']} items")
        for line in bad["out"][:40]:
            errors.append("sweep " + line)

        # 4. the buttons fit a 360 px phone: nothing wider than the screen, the main button stays usable
        for hash_ in ("#/debug/t1/g13/stap", "#/debug/ex/T8"):
            page.evaluate(f"location.hash = '{hash_}?' + Math.random()")
            page.wait_for_timeout(300)
            if "t1" in hash_:  # tap the verb: Hint, Weet ik niet and Controleer are then all on the bar
                page.evaluate("VL.ex._solve()")
                page.wait_for_timeout(200)
            over = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
            if over > 1:
                errors.append(f"{hash_}: the page is {over} px wider than the phone")
            w = page.evaluate("(() => { const b = document.querySelector('.actions .btn.primary'); return b ? b.getBoundingClientRect().width : 0; })()")
            if w < 90:
                errors.append(f"{hash_}: the main button is only {w:.0f} px wide next to the pass button")
            if not page.locator(PASS).count():
                errors.append(f"{hash_}: no pass button on the bar")
            page.screenshot(path=str(OUT / f"buttons-{hash_.split('/')[-2]}.png"))
            # after a pass the explanation is in view, above the Verder bar
            page.locator(PASS).last.click()
            page.wait_for_timeout(700)
            vis = page.evaluate("(() => { const b = document.querySelector('.fb.pass'), a = document.querySelector('.actions .btn.primary:not(.hidden)'); if (!b || !a) return null; const r = b.getBoundingClientRect(), q = a.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, bar: q.top, h: window.innerHeight }; })()")
            if not vis or vis["top"] < 0 or (vis["bottom"] > vis["bar"] + 2 and vis["bottom"] - vis["top"] < vis["bar"]):
                errors.append(f"{hash_}: the explanation is not in view above the Verder bar: {vis}")
            page.screenshot(path=str(OUT / f"buttons-{hash_.split('/')[-2]}-pass.png"))
        browser.close()
    if requests:
        errors.append("network requests: " + ", ".join(requests))
    if errors:
        print("FAIL")
        for e in errors[:60]:
            print("  ", e)
        sys.exit(1)
    print(f"OK: pass works in {len(types)} types x {RUNS} runs and in {len(SENTENCES)} sentences x 3 modes")


if __name__ == "__main__":
    main()
