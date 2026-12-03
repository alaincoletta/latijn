"""Slice 2 check: play sentences through the three ontleding modes in Chromium at 390x844 and
1280x800, with deliberate mistakes, and fail on any console error or network request.
Run: uv run --with playwright python tools/qa_ontleding.py
"""
import json
import pathlib
import sys
import time

from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
APP = (ROOT / "app" / "index.html").as_uri()
OUT = ROOT / "qa" / "slice2"
OUT.mkdir(parents=True, exist_ok=True)

errors = []
requests = []


def data(page, sid):
    return page.evaluate(
        """id => { const s = VL.bank.get(id); return { tokens: s.tokens.map(t => ({ t: t.t, pv: !!t.pv, pers: t.pers, num: t.num,
        tijd: t.tijd, vox: t.vox, fn: t.fn, cas: t.cas, adj: !!t.adj, bij: t.bij, cl: t.cl,
        ref: t.ref == null ? null : (typeof t.ref === 'number' ? s.tokens[t.ref].t : t.ref) })),
        nl: s.nl.map(c => c.w), alts: s.nl.flatMap(c => (c.alt || []).map(a => a.w)), labels: s.tokens.map(t => VL.bank.fnLabel(t, s.tokens)) } }""",
        sid,
    )


CASE = {"nom": "nominatief", "gen": "genitief", "dat": "datief", "acc": "accusatief", "abl": "ablatief", "voc": "vocatief"}
TIJD = {"praes": "praes.", "imperf": "imperf.", "fs": "F.S.", "perf": "perf.", "plqperf": "plqperf."}


def chip(page, i):
    return page.locator(f'.sentence .w[data-i="{i}"]')


def labels(page, i):
    return chip(page, i).locator(".lab").all_inner_texts()


def drive(page, sid, shots, tag, mistakes=()):
    d = data(page, sid)
    T = d["tokens"]
    mistakes = list(mistakes)
    done_pv = set()
    cur_pv = None
    shot_n = 0
    for _ in range(200):
        page.wait_for_timeout(250)
        body = page.inner_text("#app")
        if "Foutloos" in body or "Klaar." in body:
            return body
        q = page.locator(".question").inner_text() if page.locator(".question").count() else ""
        if shots and shot_n < 12:
            page.screenshot(path=str(OUT / f"{tag}-{shot_n:02d}.png"), full_page=True)
            shot_n += 1
        if page.locator(".panel .opt.right").count():
            continue  # transition after a correct answer
        if "Bekijk je ontleding" in q:
            page.wait_for_timeout(3300)
            page.locator(".actions .btn.primary").click()
            continue
        if "persoonsvorm" in q and "Tik" in q:
            if "s1-wrong" in mistakes:
                mistakes.remove("s1-wrong")
                non = next(i for i, t in enumerate(T) if not t["pv"])
                chip(page, non).click()
                continue
            i = next(i for i, t in enumerate(T) if t["pv"] and i not in done_pv)
            cur_pv = i
            chip(page, i).click()
            continue
        if q.startswith("Bepaal"):
            t = T[cur_pv]
            # Rows in school order: (Vorm) – Wijs – Tijd – Persoon – Getal; find each by its label.
            seg = lambda lab: page.locator(f'.seg[aria-label="{lab}"]')
            want = {"Wijs": "ind.", "Tijd": TIJD[t["tijd"]], "Persoon": str(t["pers"]) + ("ste" if t["pers"] == 1 else "de"), "Getal": t["num"] + "."}
            if "s1-tijd" in mistakes:
                mistakes.remove("s1-tijd")
                # imperf. never shares a form with another tense (praes./perf. can: occidit).
                want["Tijd"] = "imperf." if t["tijd"] != "imperf" else "F.S."
            if seg("Vorm").count():
                want["Vorm"] = t["vox"]
            for lab, w in want.items():
                seg(lab).get_by_role("button", name=w, exact=True).click()
            page.locator(".actions .btn.primary").click()
            page.wait_for_timeout(300)
            if "Juist" in page.inner_text(".fb") if page.locator(".fb").count() else False:
                done_pv.add(cur_pv)
                page.wait_for_timeout(900)
            continue
        if q.startswith("Stap 2"):
            pvw = q.split("Wie of wat ")[1].split("?")[0].strip()
            c = next(t["cl"] for t in T if t["pv"] and t["t"] == pvw)
            need = [i for i, t in enumerate(T) if t["cl"] == c and t["fn"] == "O" and "O" not in labels(page, i)]
            if "s2-wrong" in mistakes and need:
                mistakes.remove("s2-wrong")
                other = next(i for i, t in enumerate(T) if t["fn"] == "LV" or (t["cas"] and t["fn"] != "O"))
                chip(page, other).click()
                continue
            if need:
                chip(page, need[0]).click()
            elif page.get_by_role("button", name="Geen nominatief: hij/zij").is_enabled():
                page.get_by_role("button", name="Geen nominatief: hij/zij").click()
            page.wait_for_timeout(700)
            continue
        if q.startswith("Stap 3"):
            pvw = q.split("lijdend voorwerp bij ")[1].split(".")[0].split(" / ")[0].strip()
            c = next(t["cl"] for t in T if t["pv"] and t["t"] == pvw)
            need = [i for i, t in enumerate(T) if t["cl"] == c and t["fn"] == "LV" and "LV" not in labels(page, i)]
            if need:
                chip(page, need[0]).click()
            elif page.get_by_role("button", name="Geen LV").is_enabled():
                page.get_by_role("button", name="Geen LV").click()
            page.wait_for_timeout(700)
            continue
        if "Welke naamval heeft" in q:
            i = int(page.locator(".sentence .w.focus").first.get_attribute("data-i"))
            focused = [int(x.get_attribute("data-i")) for x in page.locator(".sentence .w.focus").all()]
            i = next(j for j in focused if T[j]["cas"] and not T[j]["adj"] and T[j]["fn"] not in (None, "O", "LV") and j >= 0 and page.locator(".sentence .w.focus").count())
            if "s4-wrong" in mistakes:
                mistakes.remove("s4-wrong")
                wrong = next(v for k, v in CASE.items() if k != T[i]["cas"])
                page.locator(".opts .opt", has_text=wrong).first.click()
                continue
            page.locator(".opts .opt", has_text=CASE[T[i]["cas"]]).first.click()
            page.wait_for_timeout(300)
            continue
        if "Welke functie heeft" in q:
            focused = [int(x.get_attribute("data-i")) for x in page.locator(".sentence .w.focus").all()]
            i = next(j for j in focused if T[j]["cas"] and not T[j]["adj"] and T[j]["fn"] not in (None, "O", "LV"))
            page.locator(".opts .opt").filter(has_text=d["labels"][i]).first.click()
            page.wait_for_timeout(1000)
            continue
        if "Tik op een adjectief" in q:
            i = next(j for j, t in enumerate(T) if t["adj"] and "adj." not in labels(page, j))
            chip(page, i).click()
            continue
        if "Bij welk substantief hoort" in q:
            w = q.split("hoort ")[1].rstrip("?").strip()
            a = next(j for j, t in enumerate(T) if t["adj"] and t["t"] == w and "adj." not in labels(page, j))
            if "s5-wrong" in mistakes:
                mistakes.remove("s5-wrong")
                wrong = next(j for j, t in enumerate(T) if j not in (a, T[a]["bij"]))
                chip(page, wrong).click()
                continue
            chip(page, T[a]["bij"]).click()
            page.wait_for_timeout(1000)
            continue
        if "Naar wie verwijst" in q:
            w = q.split("verwijst ")[1].rstrip("?").strip()
            t = next(t for t in T if t["t"] == w and t["ref"] is not None)
            page.locator(".opts .opt").filter(has_text=t["ref"]).first.click()
            page.wait_for_timeout(1000)
            continue
        if "Bouw de vertaling" in q or "Vertaal de zin" in q:
            if "s6-alt" in mistakes and d["alts"]:
                mistakes.remove("s6-alt")
                # place one wrong tile instead of the chunk it replaces
                page.evaluate("""() => {}""")
                alt = d["alts"][0]
                for w in d["nl"]:
                    page.locator(".tile-bank .tile:not(.used)").filter(has_text=w).first.click() if w not in ("",) else None
                page.locator(".answer-line .tile").first.click()  # remove first, put the alt in
                page.locator(".tile-bank .tile:not(.used)", has_text=alt).first.click()
                page.locator(".actions .btn.primary").click()
                page.wait_for_timeout(600)
                if page.locator(".answer-line").count():
                    for _ in range(page.locator(".answer-line .tile").count()):
                        page.locator(".answer-line .tile").first.click()
                continue
            for w in d["nl"]:
                page.locator(".tile-bank .tile:not(.used)").get_by_text(w, exact=True).first.click()
            page.locator(".actions .btn.primary").click()
            page.wait_for_timeout(900)
            continue
        if q.startswith("Stap 1-3"):
            for i, t in enumerate(T):
                for lab, cond in (("PV", t["pv"]), ("O", t["fn"] == "O"), ("LV", t["fn"] == "LV")):
                    if cond and lab not in labels(page, i):
                        page.locator(".palette .chip", has_text=lab).first.click()
                        chip(page, i).click()
                        page.locator(".palette .chip", has_text=lab).first.click()
            if "snel-wrong" in mistakes:
                mistakes.remove("snel-wrong")
                page.locator(".palette .chip", has_text="O").first.click()
                bad = next(i for i, t in enumerate(T) if t["fn"] != "O" and not t["pv"])
                chip(page, bad).click()
                page.locator(".palette .chip", has_text="O").first.click()
            page.locator(".actions .btn.primary").click()
            page.wait_for_timeout(1200)
            continue
    raise RuntimeError(f"{sid}: did not finish; last question: {q}")


def main():
    plan = [
        ("g04", "stap", ["s1-wrong", "s1-tijd", "s2-wrong", "s4-wrong"]),
        ("g13", "stap", ["s5-wrong"]),
        ("g12", "snel", ["snel-wrong"]),
        ("g02", "meester", ["s6-alt"]),
        ("g05", "snel", []),
        ("g08", "meester", []),
    ]
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for w, h in ((390, 844), (1280, 800)):
            ctx = browser.new_context(viewport={"width": w, "height": h}, device_scale_factor=1)
            page = ctx.new_page()
            page.on("console", lambda m: errors.append(f"console {m.type}: {m.text}") if m.type in ("error", "warning") else None)
            page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
            page.on("request", lambda r: requests.append(r.url) if not r.url.startswith("file:") and not r.url.startswith("data:") else None)
            for sid, mode, mistakes in plan:
                page.goto(f"{APP}#/debug/t1/{sid}/{mode}")
                page.wait_for_timeout(400)
                body = drive(page, sid, shots=(sid in ("g04", "g12", "g02")), tag=f"{w}x{h}-{sid}-{mode}", mistakes=mistakes)
                expect_clean = not mistakes
                result = "Foutloos" if "Foutloos" in body else "Klaar"
                print(f"{w}x{h} {sid} {mode}: {result}")
                if mistakes and result == "Foutloos":
                    errors.append(f"{sid} {mode}: deliberate mistakes were not counted")
                if not mistakes and result != "Foutloos":
                    errors.append(f"{sid} {mode}: clean run not reported as clean")
                page.screenshot(path=str(OUT / f"{w}x{h}-{sid}-{mode}-end.png"), full_page=True)
            ctx.close()
        browser.close()
    if requests:
        errors.append("network requests: " + ", ".join(requests))
    if errors:
        print("FAIL")
        for e in errors:
            print("  ", e)
        sys.exit(1)
    print("OK: all modes played at both sizes, no console errors, no network requests")


if __name__ == "__main__":
    main()
