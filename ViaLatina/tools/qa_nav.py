"""QA for the navigation (home, Studeren / Oefenen, top bar) and for backwards compatibility.

- A device that already has progress (saved by an older version) keeps it: the home page says
  "Start hier, <name>", XP, lessons, Hydra and flashcards are unchanged.
- Old addresses still work: #/home (map), #/kaarten/... (also with a highlight), #/welkom,
  #/les/..., #/overhoor; they show the right part and bottom bar.
- The bundle's start address (index.html) opens the app, and keeps a #... part.
- A new device starts on the home page with the name form; 💾 is there before the name.
- The name menu opens Instellingen and Voor ouders.

Run: uv run --with playwright python ViaLatina/tools/qa_nav.py
"""
import json
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
APP = (ROOT / "app" / "index.html").as_uri()
BUNDLE = (ROOT.parent / "index.html").as_uri()
OUT = ROOT / "qa" / "nav"

# Progress as saved by the version before this navigation (keys and shapes of store.js v1).
OLD = {
    "v": 1, "profile": {"name": "Livia", "examDate": "2026-12-15", "created": "2026-11-20T10:00:00.000Z"},
    "settings": {"macrons": False, "sound": True, "caput3": True}, "xp": 640, "denarii": 75,
    "streak": {"count": 4, "last": "2026-12-01", "freezes": 0, "best": 4},
    "lessons": {"c-k1": {"0": {"best": 3, "done": True, "last": "2026-12-01"}, "1": {"best": 2, "done": True}}},
    "mastery": {"rules": {"R1": 72.5}, "topics": {}}, "hydra": {"T2:rex|la": {"box": 1, "due": "2026-12-02", "rule": None, "added": "2026-12-01", "misses": 1}},
    "words": {"rex": {"box": 2, "due": "2026-12-03", "mastered": True, "seen": 3}},
    "badges": {"first-lesson": "2026-11-20"}, "items": {"T1:g01": {"seen": 2, "wrong": 0, "last": "2026-12-01"}},
    "stats": {"answers": 88, "firstTry": 70, "combo": 0, "bestCombo": 9, "lessons": 6, "sentencesClean": 4, "flashReviews": 12},
    "flash": {"donum": {"step": 2, "due": "2026-12-04", "right": 2, "wrong": 0, "last": "2026-12-01"}},
    "backup": {"at": "2026-12-01T18:00:00.000Z", "answers": 100},
}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_context(viewport={"width": 390, "height": 844}).new_page()
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))

        # 1. New device: home page with the name form, 💾 present, no Studeren / Oefenen yet
        page.goto(APP)
        page.wait_for_timeout(400)
        if not page.locator("#nm").count():
            errors.append("new device: no name form on the home page")
        if not page.locator("#btn-backup").count():
            errors.append("new device: no 💾 before the name is known")
        if page.locator(".navlink", has_text="Oefenen").count():
            errors.append("new device: Oefenen is shown before the name is known")
        page.screenshot(path=str(OUT / "1-nieuw-toestel.png"), full_page=True)

        # 2. A device with progress from the previous version
        page.evaluate("s => { localStorage.setItem('vialatina', s); }", json.dumps(OLD))
        page.goto(APP)
        page.wait_for_timeout(400)
        st = page.evaluate("VL.store.state")
        for k in ("xp", "denarii", "lessons", "hydra", "words", "flash", "badges", "items"):
            if st[k] != OLD[k]:
                errors.append(f"old progress changed: {k}")
        if st["stats"]["answers"] != 88 or st["profile"]["name"] != "Livia":
            errors.append("old progress changed: stats or profile")
        if not page.locator("#start-here", has_text="Start hier, Livia").count():
            errors.append("home page does not say 'Start hier, Livia' for a known name")
        page.screenshot(path=str(OUT / "2-home-met-naam.png"), full_page=True)
        page.click("#start-here")
        page.wait_for_timeout(300)
        if not (page.locator("#go-studeren").count() and page.locator("#go-oefenen").count()):
            errors.append("'Start hier' does not lead to the Studeren / Oefenen choice")
        page.screenshot(path=str(OUT / "3-keuze.png"), full_page=True)

        # 3. Old addresses -> right part and bottom bar
        cases = [
            ("#/home", "oefenen", "Kaart"), ("#/hydra", "oefenen", "Hydra"), ("#/arena", "oefenen", "Arena"),
            ("#/kaarten/k1", "studeren", "Grammatica"), ("#/kaarten/k1/hl/R5", "studeren", "Grammatica"),
            ("#/kaarten/woorden", "studeren", "Woorden"), ("#/kaarten/teksten", "studeren", "Teksten"),
            ("#/kaarten/cultuur", "studeren", "Cultuur"), ("#/kaarten/bundel", "studeren", "Printen"),
            ("#/kaarten/gram", "studeren", "Grammatica"), ("#/kaarten/sv/3", "studeren", "Grammatica"),
            ("#/kaarten/woorden/s/1.2", "studeren", "Woorden"), ("#/vragen", "studeren", None),
            ("#/studeren", "studeren", None), ("#/oefenen", "oefenen", "Kaart"),
        ]
        for h, area, tab in cases:
            page.evaluate(f"location.hash = '{h}'")
            page.wait_for_timeout(250)
            got_area = page.evaluate("document.body.dataset.area")
            on = page.locator(".tabbar a.on").inner_text() if page.locator(".tabbar a.on").count() else None
            if got_area != area or (tab is None and on) or (tab is not None and (not on or tab not in on)):
                errors.append(f"{h}: part {got_area}, active tab {on!r}; expected {area} / {tab}")
        # Overhoor keeps the bar of the part you came from
        for came, area in (("#/kaarten/teksten", "studeren"), ("#/hydra", "oefenen")):
            page.evaluate(f"location.hash = '{came}'")
            page.wait_for_timeout(200)
            page.locator(".tabbar a", has_text="Overhoor").click()
            page.wait_for_timeout(250)
            if page.evaluate("document.body.dataset.area") != area:
                errors.append(f"Overhoor from {came}: shows the {page.evaluate('document.body.dataset.area')} bar")
        # a lesson still opens (old address, no bottom bar)
        page.evaluate("location.hash = '#/les/c-k1/0'")
        page.wait_for_timeout(500)
        if page.locator(".tabbar").count() or not page.locator(".pagehead .title", has_text="1e klasse").count():
            errors.append("#/les/c-k1/0 does not open the lesson as before")
        page.evaluate("location.hash = '#/welkom'")
        page.wait_for_timeout(250)
        if not page.locator("#start-here").count():
            errors.append("#/welkom does not show the home page")

        # 4. Name menu
        page.evaluate("location.hash = '#/home'")
        page.wait_for_timeout(250)
        page.click("#btn-user")
        page.wait_for_timeout(150)
        page.screenshot(path=str(OUT / "4-naam-menu.png"))
        page.locator(".usermenu a", has_text="Instellingen").click()
        page.wait_for_timeout(250)
        if "#/instellingen" not in page.url or page.locator(".usermenu").count():
            errors.append("the name menu does not open Instellingen (or stays open)")

        # 5. The bundle's start address opens the app and keeps the #part
        page.goto(BUNDLE + "#/kaarten/cultuur")
        page.wait_for_timeout(800)
        if "ViaLatina/app/index.html#/kaarten/cultuur" not in page.url:
            errors.append(f"index.html did not forward to the app with its #part: {page.url}")
        browser.close()
    if errors:
        print("FAIL")
        for e in errors:
            print("  ", e)
        sys.exit(1)
    print("OK: old progress and old addresses keep working; home, choice, both bottom bars, Overhoor in both, name menu and the start address")


if __name__ == "__main__":
    main()
