"""Slice 4 check: a fresh profile plays a full lesson, earns XP, closes the tab, reopens and finds
its state; export then import restores it.
Run: uv run --with playwright python tools/qa_flow.py
"""
import json
import pathlib
import sys
import tempfile

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
APP = (ROOT / "app" / "index.html").as_uri()
OUT = ROOT / "qa" / "slice4"
OUT.mkdir(parents=True, exist_ok=True)
errors, requests = [], []


def play_until_result(page, wrong_first=True, max_steps=400):
    did_wrong = not wrong_first
    for _ in range(max_steps):
        page.wait_for_timeout(150)
        txt = page.inner_text("#app")
        if "in één keer juist" in txt:
            return True
        primary = page.locator(".actions .btn.primary:not(.hidden)")
        if primary.count() and primary.first.inner_text().strip() == "Verder" and primary.first.is_enabled():
            primary.first.click()
            page.wait_for_timeout(250)
            continue
        if not did_wrong and page.evaluate("!!(VL.ex && VL.ex._wrong)"):
            page.evaluate("VL.ex._wrong()")
            did_wrong = True
            page.wait_for_timeout(400)
            continue
        page.evaluate("VL.ex && VL.ex._solve && VL.ex._solve()")
        page.wait_for_timeout(500)
    return False


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(viewport={"width": 390, "height": 844}, accept_downloads=True)
        page = ctx.new_page()
        page.on("console", lambda m: errors.append(f"console {m.type}: {m.text}") if m.type in ("error", "warning") else None)
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        page.on("request", lambda r: requests.append(r.url) if not r.url.startswith(("file:", "data:", "blob:")) else None)

        page.goto(APP)
        page.wait_for_timeout(400)
        if not page.locator("#nm").count():
            errors.append("fresh profile did not start on the home page with the name form")
        page.screenshot(path=str(OUT / "01-welkom.png"), full_page=True)
        page.fill('input[type="text"]', "Livia")
        page.get_by_role("button", name="Ave! We beginnen").click()
        page.wait_for_timeout(400)
        page.screenshot(path=str(OUT / "02-home.png"), full_page=True)
        xp0 = page.evaluate("VL.store.state.xp")

        page.evaluate("location.hash = '#/knoop/c-k1'")
        page.wait_for_timeout(300)
        page.screenshot(path=str(OUT / "03-knoop.png"), full_page=True)
        page.locator(".lessonbtn").first.click()
        page.wait_for_timeout(400)
        if not play_until_result(page):
            errors.append("lesson did not reach the result screen")
        page.wait_for_timeout(500)
        page.screenshot(path=str(OUT / "04-resultaat.png"), full_page=True)
        st = page.evaluate("JSON.parse(localStorage.getItem('vialatina'))")
        if not st or st["xp"] <= xp0:
            errors.append("no XP earned")
        if not st.get("lessons", {}).get("c-k1", {}).get("0", {}).get("done"):
            errors.append("lesson not recorded")
        if not st.get("hydra"):
            errors.append("the deliberate mistake did not enter the Hydra")
        print(f"after lesson: xp={st['xp']} denarii={st['denarii']} streak={st['streak']['count']} hydra={len(st['hydra'])} items={len(st['items'])}")

        # close the tab and reopen
        page.close()
        page2 = ctx.new_page()
        page2.on("console", lambda m: errors.append(f"console {m.type}: {m.text}") if m.type in ("error", "warning") else None)
        page2.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        page2.goto(APP)
        page2.wait_for_timeout(500)
        st2 = page2.evaluate("VL.store.state")
        if st2["xp"] != st["xp"] or page2.locator("#nm").count():
            errors.append(f"state not restored after reopening: xp {st2['xp']} vs {st['xp']}")
        page2.screenshot(path=str(OUT / "05-home-reopened.png"), full_page=True)

        # export via the settings button (a real download), reset, import via the file input
        page2.evaluate("location.hash = '#/instellingen'")
        page2.wait_for_timeout(300)
        with page2.expect_download() as dl:
            page2.get_by_role("button", name="Bewaar een back-up", exact=True).click()
        path = pathlib.Path(tempfile.gettempdir()) / "via-latina-export.json"
        dl.value.save_as(str(path))
        exported = json.loads(path.read_text())
        page2.evaluate("VL.store.reset()")
        if page2.evaluate("VL.store.state.xp") != 0:
            errors.append("reset did not clear the state")
        page2.evaluate("location.hash = '#/welkom'")
        page2.wait_for_timeout(300)
        page2.set_input_files('input[type="file"]', str(path))
        page2.wait_for_timeout(600)
        st3 = page2.evaluate("VL.store.state")
        if st3["xp"] != exported["state"]["xp"] or st3["lessons"] != exported["state"]["lessons"] or st3["hydra"] != exported["state"]["hydra"]:
            errors.append("import did not restore the exported state")
        page2.screenshot(path=str(OUT / "06-after-import.png"), full_page=True)
        print(f"export/import: xp {exported['state']['xp']} -> {st3['xp']}, lessons {list(st3['lessons'])}")
        browser.close()
    if requests:
        errors.append("network requests: " + ", ".join(requests))
    if errors:
        print("FAIL")
        for e in errors:
            print("  ", e)
        sys.exit(1)
    print("OK: lesson played, XP earned, state survives reopening, export + import restore it")


if __name__ == "__main__":
    main()
