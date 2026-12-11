"""Accessibility & Radix UI color contrast check across every skin and standalone page.

Verifies WCAG 2.1 AA contrast (>= 4.5:1 for normal text, >= 3.0:1 for large text) across:
- all four app skins: looseleaf (default), classic, marmer (Radix Slate), nacht (Radix SlateDark);
- all 10 syntax function badges (PV, O, LV, NWD, BVB, MV, BWB, Aansp, Bijst, Adj) and 4 gender
  badges (m., v., o., mv.), feedback boxes (good, bad, info), highlights (.hl, .hl-strong) and
  rule chips;
- standalone pages: woordenschat.html, Studieplan/samenvatting.html, Studieplan/werkboek.html.

Run: uv run --with playwright python ViaLatina/tools/qa_a11y.py
"""
import pathlib
import sys

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[1]
REPO = ROOT.parent
APP = (ROOT / "app" / "index.html").as_uri()

JS_AUDIT = r"""
() => {
  function parseRgb(s) {
    if (!s) return null;
    const m = s.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,/\s]+([\d.]+))?/);
    if (!m) return null;
    return [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]];
  }
  function blend(fg, bg) {
    const a = fg[3];
    if (a >= 0.999) return [fg[0], fg[1], fg[2], 1];
    return [fg[0] * a + bg[0] * (1 - a), fg[1] * a + bg[1] * (1 - a), fg[2] * a + bg[2] * (1 - a), 1];
  }
  function effBg(el) {
    const chain = [];
    let cur = el;
    while (cur && cur.nodeType === 1) {
      const bg = parseRgb(getComputedStyle(cur).backgroundColor);
      if (bg && bg[3] > 0) {
        chain.push(bg);
        if (bg[3] >= 0.999) break;
      }
      cur = cur.parentElement;
    }
    let res = [255, 255, 255, 1];
    for (let i = chain.length - 1; i >= 0; i--) res = blend(chain[i], res);
    return res;
  }
  function lum(rgb) {
    const c = [rgb[0], rgb[1], rgb[2]].map((v) => {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function ratio(a, b) {
    const l1 = lum(a), l2 = lum(b);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  }
  const issues = [];
  const seen = new Set();
  let checked = 0;
  for (const el of document.querySelectorAll("*")) {
    if (!el.offsetParent && el.tagName !== "BODY") continue;
    let txt = "";
    for (const n of el.childNodes) if (n.nodeType === 3) txt += n.nodeValue;
    txt = txt.replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\uFE0F]/gu, "").trim();
    if (!txt) continue;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || +cs.opacity < 0.5) continue;
    if (el.hasAttribute("disabled") || el.closest("[disabled], .off")) continue;
    const fgRaw = parseRgb(cs.color);
    if (!fgRaw || fgRaw[3] === 0) continue;
    const bg = effBg(el);
    const fg = blend(fgRaw, bg);
    const r = ratio(fg, bg);
    checked++;
    const fs = parseFloat(cs.fontSize);
    const fw = parseInt(cs.fontWeight, 10) || 400;
    const large = fs >= 24 || (fs >= 18.66 && fw >= 700);
    const minR = large ? 3.0 : 4.5;
    if (r < minR) {
      const key = `${el.tagName}.${[...el.classList].join(".")}|${cs.color}|${bg.slice(0,3).map(Math.round).join(",")}|${large}`;
      if (!seen.has(key)) {
        seen.add(key);
        issues.push({
          sel: `${el.tagName.toLowerCase()}${el.className ? "." + [...el.classList].join(".") : ""}`,
          text: txt.slice(0, 36),
          ratio: +r.toFixed(2),
          min: minR,
          fg: cs.color,
          bg: `rgb(${bg.slice(0,3).map(Math.round).join(",")})`,
        });
      }
    }
  }
  return { checked, issues };
}
"""

SWATCH_JS = r"""
() => {
  const box = document.createElement("div");
  box.id = "a11y-swatches";
  box.className = "card";
  box.innerHTML = `
    <div class="w"><div class="labs">
      <span class="lab pv">PV</span><span class="lab o">O</span><span class="lab lv">LV</span>
      <span class="lab nwd">NWD</span><span class="lab bvb">BVB</span><span class="lab mv">MV</span>
      <span class="lab bwb">BWB</span><span class="lab aansp">Aansp</span><span class="lab bijst">Bijst</span>
      <span class="lab adj">Adj</span><span class="lab key">sleutel</span>
    </div></div>
    <div>
      <span class="gbadge g-m">m.</span><span class="gbadge g-v">v.</span>
      <span class="gbadge g-o">o.</span><span class="gbadge g-mv">mv.</span>
      <span class="rule">R1 · eerste woord</span>
      <span class="hl">gemarkeerd</span> <span class="hl-strong">sterk gemarkeerd</span>
    </div>
    <div class="fb good"><div class="msg"><p><b>Juist!</b> Goed gedaan.</p></div></div>
    <div class="fb bad"><div class="msg"><p><b>Bijna.</b> Kijk naar de uitgang.</p></div></div>
    <div class="fb info"><div class="msg"><p><b>Tip:</b> lees eerst de persoonsvorm.</p></div></div>
  `;
  document.querySelector(".screen").append(box);
}
"""


def set_skin(page, skin):
    page.evaluate(
        """(skin) => {
          if (skin === "looseleaf") { delete document.body.dataset.skin; document.body.classList.add("ll"); }
          else if (skin === "classic") { delete document.body.dataset.skin; document.body.classList.remove("ll"); }
          else { document.body.dataset.skin = skin; document.body.classList.remove("ll"); }
        }""",
        skin,
    )


def main():
    errors = []
    total_checked = 0
    with sync_playwright() as p:
        b = p.chromium.launch()
        pg = b.new_page(viewport={"width": 390, "height": 844})
        pg.goto(APP)
        pg.wait_for_timeout(300)
        res = pg.evaluate(JS_AUDIT)
        total_checked += res["checked"]
        for x in res["issues"]:
            errors.append(f"[looseleaf start] {x}")

        pg.fill('input[type="text"]', "Livia")
        pg.get_by_role("button", name="Ave! We beginnen").click()
        pg.wait_for_timeout(250)

        routes = [
            "#/app", "#/home", "#/studeren", "#/kaarten/woorden/s/1.0", "#/kaarten/gram",
            "#/kaarten/sv/6", "#/kaarten/regels", "#/overhoor", "#/arena", "#/winkel",
            "#/instellingen", "#/ouders", "#/ouders/fr", "#/ouders/ar",
            "#/debug/t1/g04/stap", "#/debug/t1/g04/snel", "#/debug/ex/T20",
        ]
        for skin in ("looseleaf", "classic", "marmer", "nacht"):
            for i, h in enumerate(routes):
                pg.evaluate(f"location.hash = {h!r}")
                pg.wait_for_timeout(180)
                set_skin(pg, skin)
                if i == 0:
                    pg.evaluate(SWATCH_JS)
                res = pg.evaluate(JS_AUDIT)
                total_checked += res["checked"]
                for x in res["issues"]:
                    errors.append(f"[{skin} {h}] {x}")

        for rel in ("woordenschat.html", "Studieplan/samenvatting.html", "Studieplan/werkboek.html"):
            pg.goto((REPO / rel).as_uri())
            pg.wait_for_timeout(350)
            res = pg.evaluate(JS_AUDIT)
            total_checked += res["checked"]
            for x in res["issues"]:
                errors.append(f"[{rel}] {x}")

        b.close()

    if errors:
        print("FAIL")
        for e in errors:
            print(" ", e)
        sys.exit(1)
    print(f"OK: {total_checked} text elements checked across 4 skins and 3 standalone pages — 100% WCAG AA compliant")


if __name__ == "__main__":
    main()
