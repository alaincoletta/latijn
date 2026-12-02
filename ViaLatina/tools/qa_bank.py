"""Plays every sentence of the bank through the ontleding (Stap voor stap) with the solver hook,
and fails on console errors or a sentence that cannot be finished.
Run: uv run --with playwright python tools/qa_bank.py [mode]
"""
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
APP = (ROOT / "app" / "index.html").as_uri()
MODE = sys.argv[1] if len(sys.argv) > 1 else "stap"
errors = []

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 390, "height": 844})
    pg.add_init_script("window.VL_TEST_FAST = true;")
    pg.on("console", lambda m: errors.append(f"console {m.type}: {m.text}") if m.type in ("error", "warning") else None)
    pg.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
    pg.goto(APP + "#/debug")
    pg.wait_for_timeout(300)
    ids = pg.evaluate("VL.bank.all().map(s => s.id)")
    for sid in ids:
        pg.evaluate(f"location.hash = '#/debug/t1/{sid}/{MODE}?' + Math.random()")
        pg.wait_for_timeout(60)
        ok = False
        for _ in range(400):
            if pg.evaluate("document.body.innerText.includes('Foutloos') || document.body.innerText.includes('Klaar.')"):
                ok = "Foutloos" in pg.inner_text("#app")
                break
            pg.evaluate("VL.ex && VL.ex._solve && VL.ex._solve()")
            pg.wait_for_timeout(40)
        if not ok:
            errors.append(f"{sid}: not finished cleanly ({pg.inner_text('.question') if pg.locator('.question').count() else '?'})")
    b.close()
print(f"{len(ids)} sentences played in mode {MODE}")
if errors:
    print("FAIL")
    for e in errors[:40]:
        print("  ", e)
    sys.exit(1)
print("OK: every sentence plays to a clean finish")
