"""Build the favicon and home-screen icons with Lupa (app/img/icon-*.png, app/img/lupa-icon.svg).

Lupa's happy face (the same drawing as VL.ui.lupa) on a rounded tile in the desk green of the
start page. Run: uv run --with playwright python ViaLatina/tools/build-icons.py
"""
import pathlib

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
APP = ROOT / "app"
OUT = APP / "img"

TILE = """<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
<rect width="100" height="100" rx="22" fill="#a8c8bb"/>
<g transform="translate(4 8) scale(.92)">{lupa}</g>
</svg>"""


def main():
    OUT.mkdir(exist_ok=True)
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page()
        pg.goto(APP.joinpath("index.html").as_uri())
        pg.wait_for_timeout(300)
        # The inner drawing of VL.ui.lupa('happy'), without outfits.
        inner = pg.evaluate("(() => { const s = VL.ui.lupa('happy', 100); return s.innerHTML; })()")
        svg = TILE.format(lupa=inner)
        (OUT / "lupa-icon.svg").write_text(svg, encoding="utf-8")
        for size, name in ((32, "icon-32.png"), (180, "icon-180.png"), (192, "icon-192.png"), (512, "icon-512.png")):
            pg.set_viewport_size({"width": size, "height": size})
            sized = svg.replace("<svg ", '<svg width="%d" height="%d" ' % (size, size), 1)
            pg.set_content('<html><body style="margin:0;background:transparent">' + sized + "</body></html>")
            pg.locator("svg").screenshot(path=str(OUT / name), omit_background=True)
            print(name, (OUT / name).stat().st_size, "bytes")
        b.close()
    print("lupa-icon.svg", (OUT / "lupa-icon.svg").stat().st_size, "bytes")


if __name__ == "__main__":
    main()
