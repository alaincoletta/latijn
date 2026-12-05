"""QA for Overhoor (flashcards with a spaced-repetition memory).

- The bottom menu has an Overhoor tab and still fits on a 360 px phone.
- A session: turn over, ✗ Fout puts the card back a few cards later, ✓ Goed schedules it.
- Grades land in the progress (state.flash) and in the 💾 back-up; a card known today is due tomorrow.
- Deck filters change the deck; Caput 3 is hidden when it is off.

Run: uv run --with playwright python ViaLatina/tools/qa_overhoor.py
"""
import json
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
URL = (ROOT / "app" / "index.html").as_uri()
OUT = ROOT / "qa" / "overhoor"


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for w, h in [(360, 740), (390, 844), (1280, 800)]:
            page = browser.new_context(viewport={"width": w, "height": h}, accept_downloads=True).new_page()
            page.on("pageerror", lambda e: errors.append(f"[{w}] pageerror: {e}"))
            page.goto(URL)
            page.fill('input[type="text"]', "Livia")
            page.get_by_role("button", name="Ave! We beginnen").click()
            page.wait_for_timeout(300)
            # Overhoor is in both bottom bars (Studeren and Oefenen), and both fit on the screen
            for part in ("studeren", "oefenen"):
                page.evaluate(f"location.hash = '#/{part}'")
                page.wait_for_timeout(250)
                over = page.evaluate("(() => { const b = document.querySelector('.tabbar'); return [...b.children].some(a => a.scrollWidth > a.clientWidth + 1) || b.scrollWidth > b.clientWidth + 1; })()")
                if over:
                    errors.append(f"[{w}] the {part} bottom bar overflows")
                if not page.locator(".tabbar a", has_text="Overhoor").count():
                    errors.append(f"[{w}] no Overhoor in the {part} bottom bar")
            page.locator(".tabbar a", has_text="Overhoor").click()
            page.wait_for_timeout(300)
            page.screenshot(path=str(OUT / f"{w}-overzicht.png"))
            if w != 390:
                page.close()
                continue

            page.evaluate("window.__tones = []; const p = VL.sound.play; VL.sound.play = (n) => { window.__tones.push(n); return p(n); }")
            new = int(page.inner_text("#fc-new"))
            if new != 15:
                errors.append(f"expected 15 new cards today, got {new}")
            page.click("#fc-start")
            page.wait_for_timeout(200)
            first = page.inner_text(".fc-front")
            page.click("#fc-card")
            page.wait_for_timeout(200)
            page.screenshot(path=str(OUT / f"{w}-omgedraaid.png"))
            if not page.locator("#fc-good small", has_text="morgen").count():
                errors.append("the Goed button of a new card does not say 'morgen'")
            page.click("#fc-bad")  # wrong: comes back after 3 other cards
            seen = []
            for _ in range(40):
                if page.locator("#fc-back").count():
                    break
                seen.append(page.inner_text(".fc-front"))
                page.keyboard.press(" ")  # flip with the keyboard
                page.wait_for_timeout(60)
                page.keyboard.press("2")  # ✓ Goed with the keyboard
                page.wait_for_timeout(60)
            if first not in seen or seen.index(first) != 3:
                errors.append(f"a wrong card should come back as the 4th card, got position {seen.index(first) if first in seen else None}")
            page.screenshot(path=str(OUT / f"{w}-klaar.png"))
            tones = page.evaluate("window.__tones")
            if tones.count("bad") != 1 or tones.count("good") != 15 or tones[-1:] != ["win"]:
                errors.append(f"answer tones: expected 1 bad, 15 good, then win; got {tones}")
            st = page.evaluate("VL.store.state")
            tomorrow = page.evaluate("VL.u.addDays(VL.u.today(), 1)")
            if len(st["flash"]) != 15 or any(c["due"] != tomorrow for c in st["flash"].values()):
                errors.append("after the session every card should be due tomorrow")
            if st["stats"]["flashReviews"] != 16:
                errors.append(f"expected 16 grades, got {st['stats']['flashReviews']}")
            if not page.evaluate("VL.store.unsaved()"):
                errors.append("flashcards do not count as unsaved progress")

            # The next day: those 15 cards are due, plus 15 new ones
            page.evaluate("(() => { const s = VL.store.state; Object.values(s.flash).forEach(c => { c.due = VL.u.today(); }); s.flashDay = { day: null, new: 0, extra: 0 }; VL.store.save(true); })()")
            page.click("#fc-back")
            page.wait_for_timeout(200)
            if page.inner_text("#fc-due") != "15":
                errors.append(f"next day: expected 15 cards to review, got {page.inner_text('#fc-due')}")
            page.screenshot(path=str(OUT / f"{w}-volgende-dag.png"))

            # Deck filters; Caput 3 hidden when it is off
            page.select_option("#fc-kind", "ww")
            page.wait_for_timeout(150)
            if not page.evaluate("VL.overhoor.deck({kind:'ww',cap:''}).every(e => e.pos === 'ww')"):
                errors.append("the verb deck has other words")
            page.evaluate("VL.store.state.settings.caput3 = false; VL.store.save(true)")
            page.evaluate("location.hash = '#/home'")
            page.wait_for_timeout(100)
            page.evaluate("location.hash = '#/overhoor'")
            page.wait_for_timeout(200)
            if page.locator("#fc-cap option[value='3']").count():
                errors.append("Caput 3 is offered while it is off")
            if page.evaluate("VL.overhoor.deck({kind:'',cap:''}).some(e => /^3\\./.test(e.sec))"):
                errors.append("Caput 3 words in the deck while Caput 3 is off")

            # The back-up file carries the memory
            page.click("#btn-backup")
            with page.expect_download() as dl:
                page.click("#sync-save")
            data = json.loads(pathlib.Path(dl.value.path()).read_text())
            if len(data["state"]["flash"]) != 15:
                errors.append("the back-up file does not contain the flashcard memory")
            page.close()
        browser.close()
    if errors:
        print("FAIL")
        for e in errors:
            print("  ", e)
        sys.exit(1)
    print("OK: Overhoor tab fits at 360-1280 px; wrong cards return in the session; right cards come back tomorrow; filters, Caput 3 and back-up work")


if __name__ == "__main__":
    main()
