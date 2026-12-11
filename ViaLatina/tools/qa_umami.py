"""QA for the anonymous statistics (js/analytics.js, Umami).

The app is served as if it ran on https://alaincoletta.github.io/latijn/ (from the local files);
Umami's real tracker script is used (downloaded once to /tmp), and the calls it would send are
caught here, never sent. Checks:
- on the live address: one page view per screen, with the screen address (no highlights) and
  never the name;
- "Tel dit toestel niet mee" (Voor ouders): no more page views, and after a reload the script is
  not even loaded;
- on file:// (no live site) nothing is loaded at all.

Run: uv run --with playwright python ViaLatina/tools/qa_umami.py
"""
import json
import mimetypes
import pathlib
import sys
import urllib.request

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]  # the bundle (repo root)
SITE = "https://alaincoletta.github.io/latijn/"
SCRIPT = pathlib.Path("/tmp/umami-script.js")


def tracker():
    if not SCRIPT.exists():
        req = urllib.request.Request("https://cloud.umami.is/script.js", headers={"User-Agent": "Mozilla/5.0"})
        SCRIPT.write_bytes(urllib.request.urlopen(req, timeout=30).read())
    return SCRIPT.read_bytes()


def main():
    errors = []
    sent = []
    script = tracker()
    with sync_playwright() as p:
        browser = p.chromium.launch()
        ctx = browser.new_context(viewport={"width": 390, "height": 844})

        def serve(route):
            url = route.request.url.split("#")[0].split("?")[0]
            path = ROOT / url[len(SITE):]
            if path.is_dir():
                path = path / "index.html"
            if not path.exists():
                return route.fulfill(status=404, body="")
            route.fulfill(status=200, body=path.read_bytes(), content_type=mimetypes.guess_type(str(path))[0] or "application/octet-stream")

        ctx.route(SITE + "**", serve)
        ctx.route("https://cloud.umami.is/script.js", lambda r: r.fulfill(status=200, body=script, content_type="application/javascript"))
        ctx.route("https://*.umami.is/api/send", lambda r: (sent.append(json.loads(r.request.post_data or "{}")), r.fulfill(status=200, body="{}", content_type="application/json")))
        page = ctx.new_page()
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))

        app = SITE + "ViaLatina/app/index.html"
        page.goto(app)
        page.wait_for_timeout(1500)
        page.fill('input[type="text"]', "Zoë-Testnaam")
        page.get_by_role("button", name="Ave! We beginnen").click()
        page.wait_for_timeout(800)
        for h in ("#/oefenen", "#/kaarten/woorden/s/1.2", "#/kaarten/k1/hl/R5", "#/kaarten/cultuur/troje"):
            page.evaluate(f"location.hash = '{h}'")
            page.wait_for_timeout(700)
        urls = [x["payload"].get("url") for x in sent if x.get("type") == "event"]
        want = ["/latijn/app/start", "/latijn/app/app", "/latijn/app/oefenen", "/latijn/app/kaarten/woorden/s/1.2", "/latijn/app/kaarten/k1", "/latijn/app/kaarten/cultuur/troje"]
        if urls != want:
            errors.append(f"page views {urls}, expected {want}")
        if any(x["payload"].get("website") != "fb15b732-4e95-4edb-97a9-4d33cde9c7ba" for x in sent):
            errors.append("a page view without the right website id")
        if "Zoë-Testnaam" in json.dumps(sent, ensure_ascii=False):
            errors.append("the name was sent to Umami")

        # Redirect from root index.html preserves external referrer on the first Umami page view
        sent_ref = []
        ctx2 = browser.new_context(
            viewport={"width": 390, "height": 844},
            extra_http_headers={"Referer": "https://www.google.be/"},
        )
        ctx2.route(SITE + "**", serve)
        ctx2.route("https://cloud.umami.is/script.js", lambda r: r.fulfill(status=200, body=script, content_type="application/javascript"))
        ctx2.route("https://*.umami.is/api/send", lambda r: (sent_ref.append(json.loads(r.request.post_data or "{}")), r.fulfill(status=200, body="{}", content_type="application/json")))
        p2 = ctx2.new_page()
        p2.goto(SITE + "index.html")
        p2.wait_for_timeout(1500)
        first_ref = sent_ref[0]["payload"].get("referrer") if sent_ref else None
        if first_ref != "https://www.google.be/":
            errors.append(f"root redirect lost external referrer: got {first_ref!r}")
        ctx2.close()

        # Opt out in Voor ouders: nothing more is sent, and after a reload the script is not loaded
        page.evaluate("location.hash = '#/ouders'")
        page.wait_for_timeout(700)
        page.check("#stats-off")
        n = len(sent)
        page.evaluate("location.hash = '#/hydra'")
        page.wait_for_timeout(700)
        if len(sent) != n:
            errors.append("page views are still sent after 'Tel dit toestel niet mee'")
        page.reload()
        page.wait_for_timeout(1000)
        if page.locator("script[src*='umami']").count() or len(sent) != n:
            errors.append("after opting out, the Umami script is still loaded")

        # file://: nothing is loaded
        local = browser.new_page()
        requests = []
        local.on("request", lambda r: requests.append(r.url) if r.url.startswith("http") else None)
        local.goto((ROOT / "ViaLatina" / "app" / "index.html").as_uri())
        local.wait_for_timeout(800)
        if requests or local.locator("script[src*='umami']").count():
            errors.append(f"on file:// something was loaded: {requests}")
        browser.close()
    if errors:
        print("FAIL")
        for e in errors:
            print("  ", e)
        sys.exit(1)
    print("OK: one anonymous page view per screen on the live address (no name, no highlights); opt-out stops it; nothing loads on file://")


if __name__ == "__main__":
    main()
