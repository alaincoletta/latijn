"""Refresh the vocabulary data inside samenvatting.html from ../woordenschat.html (const DATA).

Run:  python3 build_samenvatting.py
Then print samenvatting.html to PDF (the page is static after this step).
"""
import json, re, pathlib

here = pathlib.Path(__file__).parent
src = (here.parent / "woordenschat.html").read_text(encoding="utf-8")
i = src.index("const DATA = ") + len("const DATA = ")
DATA, _ = json.JSONDecoder().raw_decode(src[i:])

EXCEPTIONS = {"homō", "dux", "cīvis", "hostis", "mīles", "vātēs"}  # masculine despite a "feminine" ending
VERB_ORDER = ["-āre, ~ō", "-ēre, ~eō", "-ere, ~ō", "-īre, ~iō", "-ere, ~iō", "onregelmatig"]


def verb_group(d):
    sub = d["sub"].replace(" (kader)", "").replace("-ere (onpersoonlijk)", "-ere, ~ō")
    return VERB_ORDER.index(sub)


nouns, adjs, stam, regular = [], [], [], []
for d in DATA:
    mark = [1 if d["kern"] else 0, 1 if d["n2"] else 0]
    if d["ws"] == "substantief":
        gen = re.sub(r",? (m\.|v\.|o\.|m\./v\.)( mv\.)?$", "", d["mid"])
        nota = d["nota"]
        # "!" marks an exception to the genus rules of the 2e klasse, or a word on -us that is not masculine
        exc = re.search(r"[Uu]itzondering|[Oo]p -us|Zowel", nota) or d["lat"] in EXCEPTIONS
        flag = "mv" if "Altijd MV" in nota else "!" if exc and not d["sub"].startswith("3e klasse (") and d["lat"] != "fructus" else ""
        klasse = int(d["sub"][0])
        nouns.append([d["lat"], gen, d["vert"], d["gesl"], klasse, flag] + mark)
    elif d["ws"] == "adjectief" and not d["gesl"]:
        adjs.append([d["lat"], d["mid"], d["vert"], int(d["sub"][0])] + mark)
    elif d["ws"] == "werkwoord":
        if d["mid"]:
            perf, _, sup = d["mid"].partition(", ")
            stam.append([d["lat"], perf, sup or "–", d["vert"], verb_group(d)] + mark)
        else:
            regular.append([d["lat"], d["vert"], verb_group(d)] + mark)

stam.sort(key=lambda r: r[4])
regular.sort(key=lambda r: r[2])
out = {"nouns": nouns, "adjs": adjs, "stam": stam, "regular": regular}

page = here / "samenvatting.html"
html = page.read_text(encoding="utf-8")
html, n = re.subn(r"const VOCAB = /\*VOCAB\*/.*?;\n", lambda m: "const VOCAB = /*VOCAB*/" + json.dumps(out, ensure_ascii=False) + ";\n", html, count=1, flags=re.S)
assert n == 1, "placeholder 'const VOCAB = /*VOCAB*/…;' not found"
page.write_text(html, encoding="utf-8")
print({k: len(v) for k, v in out.items()})
