"""QA for moving progress between devices with the 💾 menu.

Device A saves a file, practises more, saves again. Device B (fresh) loads the newest file
directly. Back on A, loading the OLD file shows a warning; "Annuleer" keeps A's progress and
"Laad toch" replaces it. A newer file asks "Laad dit bestand".

Run: uv run --with playwright python ViaLatina/tools/qa_sync.py
"""
import json
import pathlib
import sys
import tempfile

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
URL = (ROOT / "app" / "index.html").as_uri()
TMP = pathlib.Path(tempfile.gettempdir())


def onboard(page):
    page.goto(URL)
    page.wait_for_timeout(300)
    page.fill('input[type="text"]', "Livia")
    page.get_by_role("button", name="Ave! We beginnen").click()
    page.wait_for_timeout(300)


def practise(page, n):
    # Simulates n answers, as the game would record them.
    page.evaluate(f"(() => {{ const s = VL.store.state; s.stats.answers += {n}; s.xp += {n} * 10; VL.store.save(true); }})()")


def save_file(page, name):
    page.click("#btn-backup")
    page.wait_for_timeout(200)
    with page.expect_download() as dl:
        page.click("#sync-save")
    path = TMP / name
    dl.value.save_as(str(path))
    page.wait_for_timeout(200)
    return path


def load_file(page, path):
    page.click("#btn-backup")
    page.wait_for_timeout(200)
    with page.expect_file_chooser() as fc:
        page.click("#sync-load")
    fc.value.set_files(str(path))
    page.wait_for_timeout(400)


def main():
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        a = browser.new_context(viewport={"width": 390, "height": 844}, accept_downloads=True).new_page()
        b = browser.new_context(viewport={"width": 390, "height": 844}, accept_downloads=True).new_page()
        for pg in (a, b):
            pg.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))

        onboard(a)
        practise(a, 5)
        old = save_file(a, "via-latina-old.json")
        practise(a, 7)
        new = save_file(a, "via-latina-new.json")
        xp_new = json.loads(new.read_text())["state"]["xp"]

        # Device B: nothing to lose -> loads directly
        onboard(b)
        load_file(b, new)
        if b.evaluate("VL.store.state.xp") != xp_new:
            errors.append("fresh device did not load the newest file")

        # Device A practises more, then picks the OLD file by mistake: warning, cancel keeps progress
        practise(a, 3)
        xp_a = a.evaluate("VL.store.state.xp")
        load_file(a, old)
        if not a.locator(".modal h3", has_text="ouder").count():
            errors.append("loading an older file shows no warning")
        a.screenshot(path=str(ROOT / "qa" / "sync-older-warning.png"))
        a.get_by_role("button", name="Annuleer").click()
        a.wait_for_timeout(200)
        if a.evaluate("VL.store.state.xp") != xp_a:
            errors.append("cancel changed the progress")

        # "Laad toch" replaces it
        load_file(a, old)
        a.get_by_role("button", name="Laad toch").click()
        a.wait_for_timeout(400)
        if a.evaluate("VL.store.state.xp") != json.loads(old.read_text())["state"]["xp"]:
            errors.append("'Laad toch' did not load the file")

        # A newer file: the dialog offers 'Laad dit bestand'
        load_file(a, new)
        if not a.locator(".modal h3", has_text="Nieuwer").count():
            errors.append("a newer file is not shown as newer")
        a.screenshot(path=str(ROOT / "qa" / "sync-newer.png"))
        a.get_by_role("button", name="Laad dit bestand").click()
        a.wait_for_timeout(400)
        if a.evaluate("VL.store.state.xp") != xp_new:
            errors.append("'Laad dit bestand' did not load the newer file")

        # The menu itself; it closes with Escape and when the page changes
        a.click("#btn-backup")
        a.wait_for_timeout(200)
        a.screenshot(path=str(ROOT / "qa" / "sync-menu.png"))
        a.keyboard.press("Escape")
        a.wait_for_timeout(100)
        if a.locator(".modal-bg").count():
            errors.append("Escape does not close the menu")
        a.click("#btn-backup")
        a.wait_for_timeout(200)
        a.evaluate("location.hash = '#/kaarten'")
        a.wait_for_timeout(300)
        if a.locator(".modal-bg").count():
            errors.append("the menu stays open on another screen")
        browser.close()
    if errors:
        print("FAIL")
        for e in errors:
            print("  ", e)
        sys.exit(1)
    print("OK: 💾 menu saves and loads; a fresh device loads directly; an older file warns and cancel keeps progress")


if __name__ == "__main__":
    main()
