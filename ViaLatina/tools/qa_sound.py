"""Click sounds on file:// at 390x844: start-up loads no sound script; the first tap loads the seven;
a real press on one element of each role starts one down and one up sample (VL.sound.stats); a
keyboard click does too; with "Geluid" off nothing starts. No console errors, no network.
Run: uv run --with playwright python tools/qa_sound.py
"""
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
APP = (ROOT / "app" / "index.html").as_uri()
errors, network, sound_requests = [], [], []
ok_lines = []


def stats(page):
    return page.evaluate("JSON.parse(JSON.stringify(VL.sound.stats))")


def real_press(page, locator):
    """Mouse down and up on the element centre, as a finger would."""
    locator.first.scroll_into_view_if_needed()
    box = locator.first.bounding_box()
    page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
    page.mouse.down()
    page.wait_for_timeout(60)
    page.mouse.up()
    page.wait_for_timeout(250)


def expect_click(page, role, locator, sound_on=True, label=None):
    before = stats(page)
    real_press(page, locator)
    after = stats(page)
    d_down, d_up = after["down"] - before["down"], after["up"] - before["up"]
    d_role = after["byRole"].get(role, 0) - before["byRole"].get(role, 0)
    want = (1, 1, 2) if sound_on else (0, 0, 0)
    got = (d_down, d_up, d_role)
    name = label or role
    if got != want:
        errors.append(f"{name} (sound {'on' if sound_on else 'off'}): down/up/role {got}, expected {want}")
    else:
        ok_lines.append(f"{name:8s} sound {'on ' if sound_on else 'off'}: +{d_down} down, +{d_up} up")


def go(page, hash_):
    page.evaluate(f"location.hash = '{hash_}'")
    page.wait_for_timeout(400)


def main():
    with sync_playwright() as p:
        b = p.chromium.launch()
        ctx = b.new_context(viewport={"width": 390, "height": 844}, accept_downloads=True)
        page = ctx.new_page()
        page.on("console", lambda m: errors.append(f"console {m.type}: {m.text}") if m.type in ("error", "warning") else None)
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))

        def on_request(r):
            if "/data/sounds/" in r.url:
                sound_requests.append(r.url)
            if not r.url.startswith(("file:", "data:", "blob:")):
                network.append(r.url)
        page.on("request", on_request)

        page.goto(APP)
        page.wait_for_timeout(800)
        scripts = page.evaluate("document.querySelectorAll('script[src*=\"data/sounds/\"]').length")
        if scripts or sound_requests or page.evaluate("VL.sound.status().injected"):
            errors.append(f"start-up loaded sound scripts: {scripts} tags, {len(sound_requests)} requests")
        else:
            ok_lines.append("start-up: no sound script loaded")

        # first tap anywhere: the seven scripts load and decode
        page.mouse.click(195, 300)
        for _ in range(50):
            if page.evaluate("VL.sound.status().ready") >= 7:
                break
            page.wait_for_timeout(200)
        st = page.evaluate("VL.sound.status()")
        tags = page.evaluate("[...document.querySelectorAll('script[src*=\"data/sounds/\"]')].map(s => s.dataset.sound).sort()")
        if st["ready"] != 7 or len(set(sound_requests)) != 7:
            errors.append(f"after the first tap: {st}, {len(set(sound_requests))} sound requests")
        else:
            ok_lines.append(f"first tap: 7 scripts loaded and decoded ({', '.join(tags)})")

        # one element of each role, pressed with the mouse
        page.fill('input[type="text"]', "Test")
        expect_click(page, "primary", page.get_by_role("button", name="Ave! We beginnen"))
        expect_click(page, "nav", page.locator("#go-oefenen"), label="choice")
        expect_click(page, "nav", page.locator(".tabbar a", has_text="Hydra"))
        expect_click(page, "nav", page.locator(".navlink", has_text="Studeren"), label="topnav")
        expect_click(page, "nav", page.locator("#btn-user"), label="usermenu")
        page.keyboard.press("Escape")
        go(page, "#/debug/ex/T20")
        expect_click(page, "option", page.locator(".opt"))
        go(page, "#/debug/t1/g04/stap")
        expect_click(page, "tile", page.locator(".sentence .w"))
        # Overhoor: start, turn the card (tile click), a second tap on it is silent, grade (primary)
        go(page, "#/overhoor")
        expect_click(page, "primary", page.locator("#fc-start"), label="fc-start")
        expect_click(page, "tile", page.locator("#fc-card"), label="card")
        expect_click(page, "tile", page.locator("#fc-card"), sound_on=False, label="card2")
        expect_click(page, "primary", page.locator("#fc-good"), label="goed")
        # the keyboard sounds like the taps: Space = card click, 2 = button click
        for key, role in ((" ", "tile"), ("2", "primary")):
            before = stats(page)
            page.keyboard.press(key)
            page.wait_for_timeout(250)
            after = stats(page)
            got = (after["down"] - before["down"], after["up"] - before["up"], after["byRole"].get(role, 0) - before["byRole"].get(role, 0))
            if got != (1, 1, 2):
                errors.append(f"key {key!r} ({role}): down/up/role {got}, expected (1, 1, 2)")
            else:
                ok_lines.append(f"key {key!r:4s} sound on : +1 down, +1 up ({role})")
        go(page, "#/instellingen")
        expect_click(page, "toggle", page.locator("#set-macrons"), label="toggle")
        # "saved" is an event after a successful back-up (the press on the button is "primary")
        before = stats(page)
        with page.expect_download():
            page.get_by_role("button", name="Bewaar een back-up", exact=True).click()
        page.wait_for_timeout(400)
        after = stats(page)
        d_saved = after["byRole"].get("saved", 0) - before["byRole"].get("saved", 0)
        if d_saved != 2:
            errors.append(f"saved event after back-up: +{d_saved} samples, expected 2")
        else:
            ok_lines.append("saved    after back-up: +1 down, +1 up")
        # keyboard click (detail 0): down, then up 90 ms later
        go(page, "#/debug/ex/T20")
        page.wait_for_timeout(1100)
        before = stats(page)
        page.keyboard.press("1")
        page.wait_for_timeout(300)
        after = stats(page)
        if (after["down"] - before["down"], after["up"] - before["up"]) != (1, 1):
            errors.append(f"keyboard click: {after['down'] - before['down']} down, {after['up'] - before['up']} up")
        else:
            ok_lines.append("keyboard click: +1 down, +1 up")

        # Geluid off: nothing plays (the press that switches it off still clicks)
        go(page, "#/instellingen")
        real_press(page, page.locator("#set-sound"))
        if page.evaluate("VL.store.state.settings.sound"):
            errors.append("Geluid did not switch off")
        frozen = stats(page)
        expect_click(page, "toggle", page.locator("#set-macrons"), sound_on=False)
        expect_click(page, "primary", page.get_by_role("button", name="Bewaar een back-up", exact=True), sound_on=False)
        expect_click(page, "nav", page.locator(".navlink", has_text="Oefenen"), sound_on=False, label="topnav")
        expect_click(page, "nav", page.locator(".tabbar a", has_text="Arena"), sound_on=False)
        expect_click(page, "primary", page.locator(".lessonbtn"), sound_on=False)
        page.evaluate("VL.sound.event('saved')")
        page.wait_for_timeout(200)
        end = stats(page)
        if (end["down"], end["up"]) != (frozen["down"], frozen["up"]):
            errors.append(f"with Geluid off the count moved: {frozen['down']}/{frozen['up']} -> {end['down']}/{end['up']}")
        else:
            ok_lines.append(f"Geluid off: count stays at {end['down']} down / {end['up']} up")
        b.close()

    for line in ok_lines:
        print("  ok  " + line)
    if network:
        errors.append("network requests: " + ", ".join(network))
    if errors:
        print("FAIL")
        for e in errors:
            print("   ", e)
        sys.exit(1)
    print("OK: lazy loading, one down + one up per press for every role, silent with Geluid off, no errors, no network")


if __name__ == "__main__":
    main()
