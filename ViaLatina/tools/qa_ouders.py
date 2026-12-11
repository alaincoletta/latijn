"""QA for 'Voor ouders' in the parents' languages.

Every language: the page title and texts change, no {placeholder} is left, Arabic is right-to-left,
nothing is wider than a 390 px phone, the choice is kept after a reload, the rest of the app stays
in Dutch. The intro never calls the student he or she: the app does not know the gender.

Run: uv run --with playwright python ViaLatina/tools/qa_ouders.py
"""
import pathlib
import re
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
APP = (ROOT / "app" / "index.html").as_uri()
OUT = ROOT / "qa" / "ouders"
# Pronouns (or, in Arabic, gendered verb forms) that would call the student he or she.
# Spanish and Turkish need no pronoun in the intro.
GENDERED = {
    "nl": r"\b(ze|zij|haar|hij|hem|zijn)\b", "fr": r"\b(elle|il)\b", "en": r"\b(she|her|he|his|him)\b",
    "es": r"\b(ella|él)\b", "ar": r"تدرس|تتمر|يدرس|يتمر", "pl": r"\b(jej|jego|ona|on)\b",
    "ro": r"\b(ea|el|lui)\b", "uk": r"вона|він|неї|нього",
}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_context(viewport={"width": 390, "height": 844}).new_page()
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        page.goto(APP)
        page.wait_for_timeout(300)
        # Home page: the four promises in Dutch, then translated with the language menu; icons present
        home = page.inner_text(".home-intro")
        for want in ("100% gratis", "in je browser", "ouders in 9 talen"):
            if want not in home:
                errors.append(f"home page does not say {want!r}")
        for l, want in (("fr", "100 % gratuit"), ("ar", "مجاني"), ("uk", "безкоштовно")):
            page.select_option("#home-lang", l)
            page.wait_for_timeout(250)
            if want not in page.inner_text(".home-intro") or not page.locator(".home-intro .warn-ai").count():
                errors.append(f"home page in {l}: no translation or no AI note")
            if (l == "ar") != (page.evaluate("document.querySelector('.screen').dir") == "rtl"):
                errors.append(f"home page in {l}: wrong direction")
        page.select_option("#home-lang", "nl")
        page.wait_for_timeout(250)
        icons = page.evaluate("[...document.querySelectorAll('link[rel~=icon], link[rel=apple-touch-icon]')].map(l => l.getAttribute('href'))")
        if len(icons) < 3:
            errors.append(f"icons missing in the page head: {icons}")
        for href in icons:
            if not (ROOT / "app" / href).exists():
                errors.append(f"icon file missing: {href}")
        # SEO / Open Graph image and 9-language parent callout chips on the start page
        if not (ROOT / "app" / "img" / "og-image.png").exists():
            errors.append("og-image.png missing")
        chips = page.locator(".home-intro .parent-callout .langchip")
        if chips.count() != 9:
            errors.append(f"expected 9 language chips in home parent callout, got {chips.count()}")
        page.locator("#home-parents").click()
        page.wait_for_timeout(300)
        if "#/ouders" not in page.url:
            errors.append("the home page link to Voor ouders does not open it before a name is entered")
        page.goto(APP)
        page.wait_for_timeout(300)
        page.fill('input[type="text"]', "Livia")
        page.get_by_role("button", name="Ave! We beginnen").click()
        page.wait_for_timeout(300)
        page.click("#btn-user")
        page.locator(".usermenu a", has_text="Voor ouders").click()
        page.wait_for_timeout(300)
        langs = page.evaluate("Object.keys(VL.parentI18n)")
        if len(langs) < 9:
            errors.append(f"only {len(langs)} languages")
        for l in langs:
            page.click(f".langpick button[data-lang='{l}']")
            page.wait_for_timeout(250)
            want = page.evaluate(f"VL.parentI18n['{l}'].title")
            title = page.inner_text(".pagehead .title")
            text = page.inner_text(".screen")
            d = page.evaluate("document.querySelector('.screen').getAttribute('dir')")
            if title != want:
                errors.append(f"{l}: title {title!r}, expected {want!r}")
            if "{" in text:
                errors.append(f"{l}: a placeholder is left in the page")
            intro = page.evaluate(f"VL.parentI18n['{l}'].intro")
            if GENDERED.get(l) and re.search(GENDERED[l], intro, re.I):
                errors.append(f"{l}: the intro calls the student he or she: {intro[:80]!r}")
            if (l == "ar") != (d == "rtl"):
                errors.append(f"{l}: dir={d}")
            if page.evaluate("document.documentElement.scrollWidth > innerWidth + 1"):
                errors.append(f"{l}: page wider than the screen")
            note = page.locator(".warn-ai").count()
            if (l == "nl") == bool(note):
                errors.append(f"{l}: AI translation note {'shown' if note else 'missing'}")
            if page.evaluate(f"VL.store.state.settings.parentLang") != l:
                errors.append(f"{l}: choice not saved")
            page.screenshot(path=str(OUT / f"ouders-{l}.png"), full_page=True)
        page.click(".langpick button[data-lang='fr']")
        page.reload()
        page.wait_for_timeout(400)
        if page.inner_text(".pagehead .title") != "Pour les parents":
            errors.append("the language is not kept after a reload")
        page.evaluate("location.hash = '#/oefenen'")
        page.wait_for_timeout(300)
        if page.inner_text(".pagehead .title") != "Oefenen":
            errors.append("the rest of the app is no longer in Dutch")
        # Direct deep links (#/ouders/<lang>) switch directly to that language
        for dl, want_t in (("ar", "للوالدين"), ("tr", "Veliler için"), ("uk", "Для батьків")):
            page.evaluate(f"location.hash = '#/ouders/{dl}'")
            page.wait_for_timeout(250)
            if page.inner_text(".pagehead .title") != want_t:
                errors.append(f"deep link #/ouders/{dl} did not open {want_t!r}")
        browser.close()
    if errors:
        print("FAIL")
        for e in errors:
            print("  ", e)
        sys.exit(1)
    print(f"OK: Voor ouders in {len(langs)} languages (Arabic right-to-left), kept after a reload, the app itself stays Dutch")


if __name__ == "__main__":
    main()
