"""Slice 6 QA: every screen at 390x844 and 1280x800, no console errors, no network requests,
the Proefexamen runs to its report, a boss fight runs to its end. Screenshots go to qa/.
Run: uv run --with playwright python tools/qa_screens.py
"""
import json
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
APP = (ROOT / "app" / "index.html").as_uri()
OUT = ROOT / "qa"
OUT.mkdir(exist_ok=True)
SIZES = [(390, 844), (1280, 800)]
errors, requests = [], []


def attach(page, tag):
    page.on("console", lambda m: errors.append(f"[{tag}] console {m.type}: {m.text}") if m.type in ("error", "warning") else None)
    page.on("pageerror", lambda e: errors.append(f"[{tag}] pageerror: {e}"))
    page.on("request", lambda r: requests.append(r.url) if not r.url.startswith(("file:", "data:", "blob:")) else None)


def go(page, hash_):
    page.evaluate(f"location.hash = '{hash_}' + (location.hash === '{hash_}' ? '?' + Date.now() : '')")
    page.wait_for_timeout(350)


def solve_until(page, done_text, wrong_every=0, max_steps=900):
    n = 0
    for _ in range(max_steps):
        page.wait_for_timeout(60)
        if done_text in page.inner_text("#app"):
            return True
        primary = page.locator(".actions .btn.primary:not(.hidden)")
        if primary.count() and primary.first.inner_text().strip() == "Verder" and primary.first.is_enabled():
            primary.first.click()
            n += 1
            continue
        if wrong_every and n % wrong_every == 1 and page.evaluate("!!(VL.ex && VL.ex._wrong)"):
            page.evaluate("VL.ex._wrong()")
            n += 1
            page.wait_for_timeout(150)
            continue
        page.evaluate("VL.ex && VL.ex._solve && VL.ex._solve()")
        page.wait_for_timeout(120)
    return False


def shot(page, name, w, h):
    page.wait_for_timeout(250)
    page.screenshot(path=str(OUT / f"{name}-{w}x{h}.png"), full_page=True)


def main():
    with sync_playwright() as p:
        browser = p.chromium.launch()
        state_json = None
        for w, h in SIZES:
            ctx = browser.new_context(viewport={"width": w, "height": h}, accept_downloads=True)
            page = ctx.new_page()
            page.add_init_script("window.VL_TEST_FAST = true;")
            attach(page, f"{w}x{h}")
            page.goto(APP)
            page.wait_for_timeout(400)
            shot(page, "01-welkom", w, h)
            if state_json is None:
                page.fill('input[type="text"]', "Livia")
                page.get_by_role("button", name="Ave! We beginnen").click()
                page.wait_for_timeout(300)
                # build up some history: two lessons with mistakes, one clean
                for hash_ in ("#/les/c-k1/0", "#/les/o-w10/0", "#/les/c-fn/0"):
                    go(page, hash_)
                    if not solve_until(page, "in één keer juist", wrong_every=4):
                        errors.append(f"lesson {hash_} did not finish")
                page.evaluate("VL.store.state.denarii += 120; VL.store.save(true)")
                state_json = page.evaluate("localStorage.getItem('vialatina')")
            else:
                page.evaluate("s => { localStorage.setItem('vialatina', s); }", state_json)
                page.goto(APP + "#/home")
                page.reload()
                page.wait_for_timeout(500)
                if not page.evaluate("!!VL.store.state.profile"):
                    errors.append("state copy to the second size failed")

            go(page, "#/home"); shot(page, "02-home", w, h)
            go(page, "#/knoop/c-k1"); shot(page, "03-knoop", w, h)
            # a lesson in progress: ontleding and another exercise type
            go(page, "#/debug/t1/g13/stap"); shot(page, "04-les-ontleding", w, h)
            for _ in range(6):
                page.evaluate("VL.ex._solve && VL.ex._solve()"); page.wait_for_timeout(120)
            shot(page, "05-les-ontleding-stap", w, h)
            go(page, "#/debug/t1/g04/meester"); page.evaluate("VL.ex._solve && VL.ex._solve()"); page.wait_for_timeout(300)
            shot(page, "06-les-review", w, h)
            go(page, "#/les/c-adj/1"); page.wait_for_timeout(300); shot(page, "07-les", w, h)
            if not solve_until(page, "in één keer juist", wrong_every=5):
                errors.append("lesson c-adj/1 did not finish")
            shot(page, "08-les-resultaat", w, h)
            go(page, "#/hydra"); shot(page, "09-hydra", w, h)
            go(page, "#/arena"); shot(page, "10-arena", w, h)
            for tab in ("gram", "sv/1", "k1", "k2", "k3", "regels", "paren", "cultuur", "teksten", "woorden", "woorden/s/1.2"):
                go(page, f"#/kaarten/{tab}"); shot(page, f"11-kaarten-{tab.replace('/', '-')}", w, h)
            go(page, "#/studeren"); shot(page, "11-studeren", w, h)
            go(page, "#/vragen"); shot(page, "11-vragen", w, h)
            go(page, "#/kaarten/woorden/v/alle")
            try:
                page.fill('input[type="search"]', "kust", timeout=5000); page.wait_for_timeout(200); shot(page, "11-kaarten-zoek", w, h)
            except Exception as e:
                errors.append(f"search field: {e.__class__.__name__}; url={page.url}")
                shot(page, "11-kaarten-zoek-FAILED", w, h)
            go(page, "#/winkel")
            if w == 390:
                page.locator(".shopitem", has_text="Vestaalse").get_by_role("button").click()
                page.locator(".shopitem", has_text="Helm voor Lupa").get_by_role("button").click()
                page.locator(".shopitem", has_text="Helm voor Lupa").get_by_role("button", name="Gebruik").click()
                page.wait_for_timeout(200)
                state_json = page.evaluate("localStorage.getItem('vialatina')")
            shot(page, "12-winkel", w, h)
            go(page, "#/instellingen"); shot(page, "13-instellingen", w, h)
            go(page, "#/ouders"); shot(page, "14-ouders", w, h)
            go(page, "#/debug"); shot(page, "15-debug", w, h)
            # boss fight
            go(page, "#/boss/c-boss"); shot(page, "16-baas-intro", w, h)
            page.get_by_role("button", name="Ten strijde!").click(); page.wait_for_timeout(300)
            shot(page, "17-baas-gevecht", w, h)
            if not solve_until(page, "in één keer juist"):
                errors.append("boss fight did not finish")
            shot(page, "18-baas-einde", w, h)
            if "verslagen" not in page.inner_text("#app"):
                errors.append("clean boss fight did not defeat the boss")
            # Proefexamen to its report
            go(page, "#/examen"); shot(page, "19-examen-intro", w, h)
            page.get_by_role("button", name="Start (20:00)").click(); page.wait_for_timeout(300)
            shot(page, "20-examen-bezig", w, h)
            if not solve_until(page, "Rapport per regel", wrong_every=3, max_steps=1500):
                errors.append("Proefexamen did not reach its report")
            shot(page, "21-examen-rapport", w, h)
            # word card and a few exercise types
            for t in ("T2", "T7", "T11", "T16", "T19"):
                go(page, f"#/debug/ex/{t}"); shot(page, f"22-oefening-{t}", w, h)
            if w == 390:
                state_json = page.evaluate("localStorage.getItem('vialatina')")
            ctx.close()
        browser.close()
    if requests:
        errors.append("network requests: " + ", ".join(sorted(set(requests))))
    shots = sorted(OUT.glob("*.png"))
    print(f"{len(shots)} screenshots in {OUT}")
    if errors:
        print("FAIL")
        for e in errors[:50]:
            print("  ", e)
        sys.exit(1)
    print("OK: all screens at both sizes, no console errors, no network requests, Proefexamen report reached, boss defeated")


if __name__ == "__main__":
    main()
