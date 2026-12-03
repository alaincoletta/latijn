"""Slice 3 check: every exercise type T2-T22 is playable from the debug menu, and every wrong
answer shows a Dutch explanation that names a rule (R1-R12) or a line of a reference card /
the word list. Uses the test hooks VL.ex._wrong and VL.ex._solve.
Run: uv run --with playwright python tools/qa_types.py [runs-per-type]
"""
import pathlib
import re
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
APP = (ROOT / "app" / "index.html").as_uri()
OUT = ROOT / "qa" / "slice3"
OUT.mkdir(parents=True, exist_ok=True)
RUNS = int(sys.argv[1]) if len(sys.argv) > 1 else 4
NAMES_RULE_OR_CARD = re.compile(r"R\d+ ·|Kaart \d|Woordenlijst|Onthoud|Cultuur \(|Verhalend perfectum|Tekst '")

errors, requests = [], []


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(viewport={"width": 390, "height": 844})
        page = ctx.new_page()
        page.on("console", lambda m: errors.append(f"console {m.type}: {m.text}") if m.type in ("error", "warning") else None)
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        page.on("request", lambda r: requests.append(r.url) if not r.url.startswith(("file:", "data:", "blob:")) else None)
        page.add_init_script("window.VL_TEST_FAST = true;")
        page.goto(APP + "#/debug")
        page.wait_for_timeout(300)
        types = page.evaluate("Object.keys(VL.ex.types).filter(t => t !== 'T1')")
        for t in types:
            for run in range(RUNS):
                page.evaluate(f"location.hash = '#/debug/ex/{t}?' + Math.random()")
                page.wait_for_timeout(350)
                desc = page.evaluate("(document.querySelector('.ex-head') || {}).innerText || ''")
                if not page.evaluate("!!VL.ex._wrong"):
                    errors.append(f"{t}: no item rendered ({desc})")
                    break
                page.evaluate("VL.ex._wrong()")
                page.wait_for_timeout(350)
                fb = page.locator(".fb.bad")
                if not fb.count():
                    errors.append(f"{t} run {run}: wrong answer gave no feedback")
                else:
                    txt = fb.first.inner_text()
                    if not NAMES_RULE_OR_CARD.search(txt):
                        errors.append(f"{t} run {run}: explanation names no rule or card: {txt!r}")
                if run == 0:
                    page.screenshot(path=str(OUT / f"{t}-wrong.png"), full_page=True)
                finished = False
                for _ in range(80):
                    body = page.inner_text("#app")
                    if "Klaar." in body or "Foutloos" in body:
                        finished = True
                        break
                    verder = page.locator(".actions .btn.primary:not(.hidden)", has_text="Verder")
                    if verder.count() and verder.last.is_enabled():
                        if run == 0:
                            page.screenshot(path=str(OUT / f"{t}-solved.png"), full_page=True)
                        verder.last.click()
                        page.wait_for_timeout(300)
                        continue
                    page.evaluate("VL.ex._solve && VL.ex._solve()")
                    page.wait_for_timeout(500)
                if not finished:
                    errors.append(f"{t} run {run}: could not finish the item")
                    page.screenshot(path=str(OUT / f"{t}-stuck-{run}.png"), full_page=True)
            print(f"{t}: ok" if not any(e.startswith(t + " ") or e.startswith(t + ":") for e in errors) else f"{t}: FAIL")
        browser.close()
    if requests:
        errors.append("network requests: " + ", ".join(requests))
    if errors:
        print("FAIL")
        for e in errors:
            print("  ", e)
        sys.exit(1)
    print(f"OK: {len(types)} types x {RUNS} runs; every wrong answer names a rule or a card line")


if __name__ == "__main__":
    main()
