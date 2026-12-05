"""QA for Studeren: the word list and samenvatting in the app, the marks and Mijn vragen.

- Studeren overview, Woorden index, a word section (tap-to-reveal), Grammatica index,
  every samenvatting chapter (no page wider than the phone), the cards, Teksten, Cultuur.
- ✓ / ? marks: saved, shown in the lists, '?' with a note lands in Mijn vragen (link opens
  the section), 'Begrepen' turns it into ✓; the name menu counts the questions.
- Marks are progress: 💾 dot, in the back-up file, kept after a reload.
- The old address #/kaarten/woorden/<nr> opens the word's section with the word highlighted.
- With Caput 3 off, no 3.x word sections.

Run: uv run --with playwright python ViaLatina/tools/qa_studie.py
"""
import json
import pathlib
import re
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
APP = (ROOT / "app" / "index.html").as_uri()
OUT = ROOT / "qa" / "studie"


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_context(viewport={"width": 390, "height": 844}, accept_downloads=True).new_page()
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        go = lambda h: (page.evaluate(f"location.hash = '{h}'"), page.wait_for_timeout(300))
        wide = lambda: page.evaluate("document.documentElement.scrollWidth > window.innerWidth + 1")
        page.goto(APP)
        page.fill('input[type="text"]', "Livia")
        page.get_by_role("button", name="Ave! We beginnen").click()
        page.wait_for_timeout(300)

        # Overview and indexes
        page.click("#go-studeren")
        page.wait_for_timeout(300)
        if page.locator(".card h2").count() < 4:
            errors.append("Studeren overview misses a group")
        page.screenshot(path=str(OUT / "1-overzicht.png"), full_page=True)
        go("#/kaarten/woorden")
        secs = page.evaluate("VL.studie.wordSecs()")
        if page.locator(".secitem", has_text=re.compile(r"Woorden \d")).count() != len(secs):
            errors.append("Woorden index does not list every section")

        # A word section: all words of the section, hide / reveal
        go("#/kaarten/woorden/s/1.2")
        n = page.evaluate("VL.lexicon.filter(e => e.sec === '1.2' && e.nl && e.pos !== 'naam').length")
        if page.locator(".wordtbl tr[data-id]").count() != n:
            errors.append(f"Woorden 1.2: expected {n} rows")
        page.get_by_role("button", name="Verberg Nederlands").click()
        cell = page.locator(".wordtbl td.nl").first
        hidden = page.evaluate("el => getComputedStyle(el).color", cell.element_handle())
        cell.click()
        shown = page.evaluate("el => getComputedStyle(el).color", cell.element_handle())
        if hidden == shown:
            errors.append("tap does not reveal a hidden cell")
        page.screenshot(path=str(OUT / "2-woorden-1.2.png"), full_page=True)
        # The bar (title, ✓ / ?, verberg) sticks under the top bar while the list scrolls
        go("#/kaarten/woorden/s/1.0")
        page.mouse.wheel(0, 2500)
        page.wait_for_timeout(300)
        gap = page.evaluate("Math.round(document.querySelector('.stickybar').getBoundingClientRect().top - document.querySelector('.topbar').getBoundingClientRect().bottom)")
        if abs(gap) > 2 or page.evaluate("scrollY") < 1000:
            errors.append(f"the word-section bar is not sticky under the top bar (gap {gap}px)")
        go("#/kaarten/woorden/s/1.2")

        # Lupa is never sad or angry: wrong answers get the encouraging face
        moods = page.evaluate("""(() => ({
          bad: VL.ui.feedback('bad', { title: 'x' }).querySelector('.lupa').getAttribute('class'),
          sad: VL.ui.lupa('sad').getAttribute('class'),
          all: VL.ui.LUPA_MOODS }))()""")
        if "encourage" not in moods["bad"] or "encourage" not in moods["sad"] or "sad" in moods["all"] or "angry" in moods["all"]:
            errors.append(f"Lupa can look sad or angry: {moods}")

        # Marks: ? with a note on Woorden 1.2, ✓ on samenvatting 1
        page.get_by_role("button", name="? Ik heb een vraag").click()
        page.fill(".mknote", "Wanneer -um en wanneer -ium?")
        page.keyboard.press("Tab")
        go("#/kaarten/sv/1")
        page.get_by_role("button", name="✓ Ik ken dit").click()
        if page.evaluate("VL.store.state.marks['g:sv1'].m") != "ok" or page.evaluate("VL.store.state.marks['w:1.2'].note") != "Wanneer -um en wanneer -ium?":
            errors.append("marks are not saved as expected")
        if not page.evaluate("VL.store.unsaved()"):
            errors.append("a mark is not unsaved progress (no 💾 dot)")
        go("#/kaarten/gram")
        if not page.locator(".secitem", has_text="De naamvallen").locator(".mk-ok").count():
            errors.append("✓ is not shown in the Grammatica list")
        page.click("#btn-user")
        if not page.locator(".usermenu a", has_text="Mijn vragen (1)").count():
            errors.append("the name menu does not count the questions")
        page.locator(".usermenu a", has_text="Mijn vragen").click()
        page.wait_for_timeout(300)
        page.screenshot(path=str(OUT / "3-mijn-vragen.png"), full_page=True)
        if not page.locator(".vraag", has_text="Wanneer -um en wanneer -ium?").count():
            errors.append("Mijn vragen does not show the question with its note")
        page.locator(".vraag-t", has_text="Woorden 1.2").click()
        page.wait_for_timeout(300)
        if "#/kaarten/woorden/s/1.2" not in page.url:
            errors.append("the link in Mijn vragen does not open the section")
        go("#/vragen")
        page.get_by_role("button", name="✓ Begrepen").click()
        page.wait_for_timeout(200)
        if page.evaluate("VL.store.state.marks['w:1.2'].m") != "ok" or page.locator(".vraag").count():
            errors.append("'Begrepen' does not turn the question into ✓")

        # Kept after a reload, and in the back-up file
        page.reload()
        page.wait_for_timeout(400)
        if page.evaluate("Object.keys(VL.store.state.marks).length") != 2:
            errors.append("marks are lost after a reload")
        page.click("#btn-backup")
        with page.expect_download() as dl:
            page.click("#sync-save")
        if len(json.loads(pathlib.Path(dl.value.path()).read_text())["state"]["marks"]) != 2:
            errors.append("the back-up file has no marks")

        # Every samenvatting chapter, the cards, texts and culture: content, a markbar, no page wider than the phone
        for c in range(1, 10):
            go(f"#/kaarten/sv/{c}")
            if page.locator(".sv").inner_text().strip() == "" or wide():
                errors.append(f"samenvatting {c}: empty or wider than the screen")
            if c <= 8 and not page.locator(".markbar").count():
                errors.append(f"samenvatting {c}: no marks")
        for h, want in (("#/kaarten/k1", 1), ("#/kaarten/regels", 1), ("#/kaarten/paren", 1), ("#/kaarten/teksten", 5), ("#/kaarten/theorie", 1), ("#/kaarten/woorden/v/genus", 1)):
            go(h)
            got = page.locator(".markbar").count()
            if got < want or wide():
                errors.append(f"{h}: {got} markbars (expected {want}) or wider than the screen")
        go("#/kaarten/sv/2")
        page.screenshot(path=str(OUT / "4-samenvatting-2.png"), full_page=True)
        page.locator(".pager a", has_text="Adjectieven").click()
        page.wait_for_timeout(300)
        if "#/kaarten/sv/3" not in page.url:
            errors.append("the pager does not go to the next chapter")

        # Cultuur: four stories, every artwork loads, credits, Test jezelf, old hint addresses
        go("#/kaarten/cultuur")
        n_st = page.evaluate("VL.stories.length")
        if page.locator(".storycard").count() != n_st:
            errors.append(f"Cultuur: expected {n_st} stories, got {page.locator('.storycard').count()}")
        for sid in page.evaluate("VL.stories.map(s => s.id)"):
            go(f"#/kaarten/cultuur/{sid}")
            page.evaluate("Promise.all([...document.images].map(i => i.decode().catch(() => null)))")
            page.wait_for_timeout(500)
            broken = page.evaluate("[...document.querySelectorAll('.panel img')].filter(i => !i.naturalWidth).map(i => i.src)")
            want = page.evaluate(f"VL.stories.find(s => s.id === '{sid}').panels.filter(p => p.img).length")
            if broken or page.locator(".panel img").count() != want:
                errors.append(f"story {sid}: images missing or broken {broken}")
            if page.locator(".panel figcaption a", has_text="bron").count() != want:
                errors.append(f"story {sid}: an artwork has no credit line with its source")
            if not page.locator(".markbar").count() or wide():
                errors.append(f"story {sid}: no marks, or wider than the screen")
            q = page.locator("details.qa").first
            q.locator("summary").click()
            if not q.evaluate("d => d.open"):
                errors.append(f"story {sid}: a 'Test jezelf' question does not open")
        page.screenshot(path=str(OUT / "5-verhaal.png"), full_page=True)
        # Woordverklaring in two directions (Voorspellen)
        go("#/kaarten/cultuur/voorspellen")
        first = page.locator(".terms details summary").first.inner_text()
        page.click("#terms-flip")
        flipped = page.locator(".terms details summary").first.inner_text()
        if first != "auspex" or "vlucht van de vogels" not in flipped:
            errors.append(f"Woordverklaring does not flip: {first!r} -> {flipped!r}")
        ti = page.evaluate("VL.culture.findIndex(c => c.topic === 'troje')")
        go(f"#/kaarten/cultuur/hl/troje~{ti}")
        if page.locator("details.qa.hl-strong[open]").count() != 1 or page.evaluate("document.body.dataset.area") != "studeren":
            errors.append(f"old address #/kaarten/cultuur/hl/troje~{ti} does not open the story with the question highlighted")
        gi = page.evaluate("VL.culture.findIndex(c => c.topic === 'grammatica')")
        go(f"#/kaarten/cultuur/hl/grammatica~{gi}")
        if not page.locator("h2", has_text="Theorievragen").count() or page.locator(".tabbar a.on").inner_text().find("Grammatica") < 0:
            errors.append("old address cultuur/hl/grammatica~n does not open the theory questions under Grammatica")

        # Old address: word #49 in its section, highlighted
        go("#/kaarten/woorden/49")
        sec = page.evaluate("VL.morph.byNr(49).sec")
        if not page.locator(f"h2", has_text=f"Woorden {sec}").count() or not page.locator(".wordtbl tr.hl-strong").count():
            errors.append("#/kaarten/woorden/49 does not open the highlighted word in its section")

        # Caput 3 off: no 3.x sections and no Reizen story
        page.evaluate("VL.store.state.settings.caput3 = false; VL.store.save(true)")
        go("#/studeren")
        if page.locator(".secitem", has_text=re.compile(r"Woorden 3\.")).count():
            errors.append("Caput 3 word sections shown while Caput 3 is off")
        if page.locator(".secitem", has_text="Reizen in de oudheid").count():
            errors.append("the Caput 3 story Reizen is shown while Caput 3 is off")
        go("#/kaarten/cultuur")
        if page.locator(".storycard", has_text="Reizen").count():
            errors.append("Cultuur shows Reizen while Caput 3 is off")
        browser.close()
    if errors:
        print("FAIL")
        for e in errors:
            print("  ", e)
        sys.exit(1)
    print("OK: Studeren overview, word sections, samenvatting chapters, cards, texts and culture; ✓ / ? marks, Mijn vragen, back-up and old addresses")


if __name__ == "__main__":
    main()
