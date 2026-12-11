"""Build the 1200x630 Open Graph / social preview card (app/img/og-image.png).

Uses Lupa's happy face (VL.ui.lupa), the Looseleaf paper-and-ink look, and highlights both
the free/no-account study features and the 9-language parent dashboard.
Run: uv run --with playwright python ViaLatina/tools/build-og.py
"""
import base64
import pathlib

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
REPO = ROOT.parent
APP = ROOT / "app"
OUT = APP / "img" / "og-image.png"


def font_data_uri(path: pathlib.Path) -> str:
    return "data:font/woff2;base64," + base64.b64encode(path.read_bytes()).decode("ascii")


HTML = """<!doctype html>
<html lang="nl">
<head>
<meta charset="utf-8">
<style>
@font-face {{ font-family: "Kevin Sans"; src: url("{font_reg}") format("woff2"); font-weight: 400; }}
@font-face {{ font-family: "Kevin Sans"; src: url("{font_bold}") format("woff2"); font-weight: 700; }}
* {{ box-sizing: border-box; }}
html, body {{
  margin: 0; width: 1200px; height: 630px; overflow: hidden;
  background: #a8c8bb;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
  color: #2a2420;
}}
.canvas {{
  width: 1200px; height: 630px; padding: 34px 42px;
  display: flex; align-items: stretch; justify-content: center;
}}
.sheet {{
  width: 100%; border: 3.5px solid #2a2420;
  border-radius: 16px 22px 15px 20px / 20px 15px 22px 16px;
  background:
    repeating-linear-gradient(#fbf6e9 0 37px, rgba(143, 176, 212, .45) 37px 38px);
  box-shadow: 9px 11px 0 rgba(42, 36, 32, .26);
  padding: 30px 38px 26px;
  display: flex; flex-direction: column; justify-content: space-between;
}}
.top {{ display: flex; gap: 28px; align-items: center; }}
.lupa-box {{
  flex: 0 0 158px; width: 158px; height: 158px;
  background: #dfe6f5; border: 3px solid #2a2420;
  border-radius: 28px; box-shadow: 4px 5px 0 #2a2420;
  display: grid; place-items: center; padding: 8px;
}}
.lupa-box svg {{ width: 138px; height: 138px; display: block; }}
h1 {{
  font-family: "Kevin Sans", sans-serif; font-size: 56px; line-height: 1.04;
  margin: 0 0 6px; letter-spacing: -0.01em;
}}
.hi {{
  background: linear-gradient(transparent 56%, #f8dc4c 56% 92%, transparent 92%);
  padding: 0 6px;
}}
.sub {{ font-size: 24px; font-weight: 700; color: #3d352e; margin: 0 0 10px; }}
.features {{
  font-size: 19.5px; color: #3d352e; margin: 0; line-height: 1.4;
}}
.badges {{ display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 12px; margin: 6px 0; }}
.badge {{
  text-align: center;
  font-family: "Kevin Sans", sans-serif; font-size: 16px; font-weight: 700;
  padding: 10px 8px; border: 2.5px solid #2a2420;
  border-radius: 8px 12px 14px 9px; box-shadow: 3px 4px 0 rgba(42, 36, 32, .22);
}}
.b-green {{ background: #d8efcf; transform: rotate(-0.6deg); }}
.b-blue  {{ background: #d9eafb; transform: rotate(0.5deg); }}
.b-yellow {{ background: #fef1b8; transform: rotate(-0.4deg); }}
.parents {{
  background: #fce4ec; border: 2.5px solid #2a2420;
  border-radius: 12px 15px 11px 14px;
  box-shadow: 4px 5px 0 rgba(42, 36, 32, .2);
  padding: 13px 18px;
}}
.p-title {{
  font-family: "Kevin Sans", sans-serif; font-size: 23px; font-weight: 700;
  margin: 0 0 8px; display: flex; align-items: baseline; gap: 10px;
}}
.p-title span {{ font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; font-size: 16.5px; font-weight: 600; color: #5c4b43; }}
.chips {{ display: flex; flex-wrap: wrap; gap: 8px; }}
.chip {{
  background: #fffdf8; border: 2px solid #2a2420; border-radius: 999px;
  padding: 4px 13px; font-size: 17.5px; font-weight: 700;
  box-shadow: 1.5px 2px 0 #2a2420;
}}
</style>
</head>
<body>
<div class="canvas">
  <div class="sheet">
    <div class="top">
      <div class="lupa-box">{lupa_svg}</div>
      <div>
        <h1><span class="hi">Latijn met Lupa</span></h1>
        <p class="sub">Gratis Latijn studeren &amp; oefenen — 2de middelbaar (Pegasus Caput 1–3)</p>
        <p class="features">📖 358 woorden · 🧭 Grammatica &amp; naamvallen · ⚔️ Zinsontleding in 6 stappen · 🃏 Flashcards · 🏆 Proefexamen</p>
      </div>
    </div>

    <div class="badges">
      <div class="badge b-green">✅ 100% gratis &amp; zonder reclame</div>
      <div class="badge b-blue">🔒 Direct in je browser · geen account</div>
      <div class="badge b-yellow">📱 Smartphone, tablet &amp; laptop</div>
    </div>

    <div class="parents">
      <div class="p-title">👪 Ouderdashboard in 9 talen <span>Pour les parents · For parents · Para los padres · للوالدين · Veliler için</span></div>
      <div class="chips">
        <span class="chip">Nederlands</span>
        <span class="chip">Français</span>
        <span class="chip">English</span>
        <span class="chip">Español</span>
        <span class="chip" dir="rtl">العربية</span>
        <span class="chip">Türkçe</span>
        <span class="chip">Polski</span>
        <span class="chip">Română</span>
        <span class="chip">Українська</span>
      </div>
    </div>
  </div>
</div>
</body>
</html>
"""


def main():
    OUT.parent.mkdir(exist_ok=True)
    font_reg = font_data_uri(REPO / "assets" / "fonts" / "KevinSans-Regular.woff2")
    font_bold = font_data_uri(REPO / "assets" / "fonts" / "KevinSans-Bold.woff2")
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={"width": 1200, "height": 630})
        pg.goto((APP / "index.html").as_uri())
        pg.wait_for_timeout(300)
        lupa_svg = pg.evaluate("(() => VL.ui.lupa('happy', 138).outerHTML)()")
        pg.set_content(HTML.format(font_reg=font_reg, font_bold=font_bold, lupa_svg=lupa_svg))
        pg.wait_for_timeout(200)
        pg.screenshot(path=str(OUT))
        b.close()
    print(f"{OUT.relative_to(REPO)}: {OUT.stat().st_size} bytes")


if __name__ == "__main__":
    main()
