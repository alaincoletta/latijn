// Exercise types T11-T22 (SPEC section 9).
(function () {
  "use strict";
  const VL = (window.VL = window.VL || {});
  const { el, uniq, shuffle, sample, pick, norm, esc } = VL.u;
  const M = VL.morph;
  const TE = VL.teach;
  const { reg } = VL.ex;
  const H = VL.ex.helpers;
  const D = H.D;

  const sentenceHtml = (s, bold) => s.tokens.map((u, j) => esc(u.pre) + (bold.includes(j) ? `<b><u>${esc(u.t)}</u></b>` : esc(u.t)) + esc(u.post)).join(" ");

  // Function options for a token (T12, T19).
  function fnOptions(t, T) {
    const correct = VL.bank.fnLabel(t, T);
    const others = T.filter((u) => u !== t && u.cas && !u.adj && ["subst", "naam"].includes(u.pos) && u !== T[t.bij]);
    const pool = {
      nom: ["O", "NWD", "aanspreking", "LV"], gen: ["MV", "LV", "BWB van middel"].concat(others.map((u) => `BVB bij ${u.lemma}`)),
      dat: ["LV", "BWB van middel", "O", "BWB van handelend persoon"],
      acc: t.prep != null ? ["BWB van richting", "BWB van plaats", "BWB van tijdsduur", "BWB van tijdstip", "BWB van oorzaak", "LV"] : ["LV", "MV", "BWB van richting", "O"],
      abl: ["BWB van middel", "BWB van wijze", "BWB van oorzaak", "BWB van tijdstip", "BWB van plaats", "BWB van handelend persoon", "BWB van begeleiding"],
      voc: ["O", "LV", "NWD"],
    }[t.cas] || ["O", "LV", "MV"];
    return { correct, options: shuffle([correct].concat(shuffle(uniq(pool.filter((x) => x !== correct))).slice(0, 3))) };
  }
  function caseOptions(cas, num, form) {
    const right = `${cas}.${num}`;
    const readings = form ? uniq(M.analyse(form).filter((r) => r.cas && r.cas !== "voc").map((r) => `${r.cas}.${r.num}`)) : [];
    const all = ["nom", "acc", "gen", "dat", "abl"].flatMap((c) => ["enk", "mv"].map((n) => `${c}.${n}`));
    const d = uniq(readings.filter((x) => x !== right).concat(shuffle(all.filter((x) => x !== right)))).slice(0, 3);
    return shuffle([right].concat(d)).map((k) => ({ label: `${M.CASE_LABEL[k.split(".")[0]]} ${k.split(".")[1]}.`, value: k }));
  }

  // ---------------------------------------------------------------------------
  // Bucket sorting widget (T11)
  // ---------------------------------------------------------------------------
  function sortWidget(f, box, words, buckets, explain, done) {
    const placed = {};
    let armed = null;
    const pool = el("div", { class: "tile-bank" });
    const area = el("div", { class: "buckets" });
    const bEls = {};
    const tiles = words.map((w, i) => {
      const b = el("button", { class: "tile lat", type: "button" }, D(w.mac || w.w));
      b.addEventListener("click", () => { armed = armed === i ? null : i; tiles.forEach((x, j) => x.classList.toggle("sel", j === armed)); if (armed != null) b.style.outline = "3px solid var(--gold)"; tiles.forEach((x, j) => { if (j !== armed) x.style.outline = ""; }); });
      pool.append(b);
      return b;
    });
    buckets.forEach(([k, label]) => {
      const d = el("div", { class: "bucket", role: "button", tabindex: "0", "aria-label": label }, el("h4", null, label));
      d.addEventListener("click", (ev) => {
        if (ev.target.closest(".tile")) return;
        if (armed == null) return;
        placed[armed] = k;
        tiles[armed].style.outline = "";
        d.append(tiles[armed]);
        armed = null;
        f.setPrimary("Controleer", check, Object.keys(placed).length === words.length);
      });
      bEls[k] = d;
      area.append(d);
    });
    tiles.forEach((b, i) => b.addEventListener("dblclick", () => { delete placed[i]; pool.append(b); f.setPrimary("Controleer", check, Object.keys(placed).length === words.length); }));
    box.append(el("p", { class: "small muted" }, "Tik op een woord en daarna op het juiste vak."), pool, area);
    const check = () => { if (check.solved) return;
      const wrong = words.map((w, i) => (placed[i] !== w.k && !(w.alt || []).includes(placed[i]) ? i : -1)).filter((i) => i >= 0);
      if (!wrong.length) { check.solved = true; f.good("Alles staat juist!"); return done(); }
      const i = wrong[0];
      const ex = explain(words[i], placed[i]);
      wrong.forEach((j) => { delete placed[j]; tiles[j].classList.add("wrong"); pool.append(tiles[j]); setTimeout(() => tiles[j].classList.remove("wrong"), 900); });
      f.miss(ex.rule, ex.line, area, `${wrong.length} woord(en) staan niet juist.`);
      f.setPrimary("Controleer", check, false);
    };
    f.setPrimary("Controleer", check, false);
    // A pass explains the word that is hardest to place: one that is no verb, else a perfect or a future.
    VL.ex._explain = () => { const w = words.find((x) => x.k === "geen") || words.find((x) => x.k === "perf" || x.k === "fs") || words[0]; return explain(w, null); };
    VL.ex._solve = () => { words.forEach((w, i) => { placed[i] = w.k; bEls[w.k].append(tiles[i]); }); check(); };
    VL.ex._wrong = () => { words.forEach((w, i) => { const k = w.k === "geen" ? "praes" : "geen"; placed[i] = k; bEls[k].append(tiles[i]); }); check(); };
  }

  const TIJD_BUCKETS = [["praes", "praesens"], ["imperf", "imperfectum"], ["fs", "futurum simplex"], ["perf", "perfectum"], ["geen", "geen werkwoord"]];
  function tenseExplain(w, put) {
    if (w.k === "geen") return { rule: "R12", line: `${w.w} is geen werkwoord${w.why ? ": " + w.why : ""}.` };
    if (w.k === "perf" || put === "perf") return { rule: "R9", line: `${w.w}: ${w.det || "kijk naar de 2e stamtijd"}. Kaart 2: perfectum = 2e stamtijd + -i, -isti, -it, -imus, -istis, -erunt.` };
    return { rule: "R10", line: `${w.w}${w.det ? ": " + w.det : ""}. Kaart 2: imperfectum -ba-; futurum -b- of -a-/-e-; praesens: stam + uitgang.` };
  }

  // ---------------------------------------------------------------------------
  // T11 Tijden sorteren
  // ---------------------------------------------------------------------------
  reg("T11", {
    name: "Tijden sorteren",
    keys(opts) {
      const out = ["t3"];
      if (opts.only === "t3") return out;
      const pool = VL.bank.active().filter((s) => !s.text && s.tokens.some((t) => t.pv) && (!opts.cap || s.cap === opts.cap));
      for (let k = 0; k < Math.min(40, pool.length); k++) out.push("bank|" + sample(pool, 3).map((s) => s.id).join(","));
      return out;
    },
    make(key) {
      if (key === "t3") {
        const tx = VL.texts.find((t) => t.id === "t3");
        const words = [];
        Object.entries(tx.sort).forEach(([k, ws]) => ws.forEach((w) => {
          const r = M.analyse(w).find((x) => x.tijd);
          words.push({ w, k, det: r ? M.determineVerb(r) : null, why: k === "geen" ? (w === "post" ? "post is een voorzetsel (+ acc.)" : "het is een substantief") : null });
        }));
        return { rules: ["R9", "R10", "R12"], topics: ["tijden"], words, passage: tx.lines.join(" "), desc: "Tekst 3" };
      }
      const ids = key.split("|")[1].split(",");
      const ss = ids.map((id) => VL.bank.get(id)).filter(Boolean);
      if (!ss.length) return null;
      const words = [];
      ss.forEach((s) => s.tokens.forEach((t) => {
        // occidit, incendit: praes. and perf. look the same; both buckets are right.
        const alt = uniq(M.analyse(t.form || t.t).filter((r) => r.id === t.id && r.tijd && r.tijd !== t.tijd).map((r) => r.tijd));
        if (t.pv && !t.gloss && t.tijd) words.push({ w: t.t, mac: t.mac, k: t.tijd, alt, det: M.determineVerb(t) });
      }));
      const decoys = ss.flatMap((s) => s.tokens.filter((t) => !t.pv && !t.inf && (t.pos === "voorz" || t.pos === "bijw" || (t.cas && /(t|nt|s|m|tur|bus)$/.test(t.t)))));
      sample(decoys, 2).forEach((t) => words.push({ w: t.t, mac: t.mac, k: "geen", why: t.pos === "voorz" ? `${t.t} is een voorzetsel` : t.cas ? `${t.t} is ${M.CASE_LABEL[t.cas]} ${t.num}. van ${t.lemma}` : `${t.t} is een bijwoord` }));
      return { rules: uniq(["R12"].concat(words.some((w) => w.k === "perf") ? ["R9"] : [], words.some((w) => w.k === "fs") ? ["R10"] : [])), topics: ["tijden"], words: shuffle(words), passage: ss.map((s) => s.la).join(" "), desc: key };
    },
    render(f, it) {
      const box = f.stage("Sorteer de werkwoorden per tijd. Woorden die geen werkwoord zijn gaan in het laatste vak.");
      box.append(el("p", { class: "passage" }, it.passage));
      sortWidget(f, box, shuffle(it.words), TIJD_BUCKETS, tenseExplain, () => f.finish());
    },
  });

  // ---------------------------------------------------------------------------
  // T12 Naamval en functie
  // ---------------------------------------------------------------------------
  reg("T12", {
    name: "Naamval en functie",
    keys(opts) {
      const out = opts.klasse || opts.lemmas || opts.texts || opts.rules ? [] : (VL.caseItems || []).map((c) => `${c.s}|${c.i}`);
      VL.bank.active().forEach((s) => {
        if (opts.cap && s.cap !== opts.cap) return;
        if (opts.texts ? !opts.texts.includes(s.text) : (s.text && !opts.withTexts)) return;
        s.tokens.forEach((t, i) => {
          if (!t.cas || t.adj || !t.fn || t.gloss) return;
          const te = t.id && M.byId(t.id);
          if (opts.klasse && !(te && te.klasse === opts.klasse && ["subst", "naam"].includes(te.pos))) return;
          if (opts.lemmas && !opts.lemmas.includes(t.lemma)) return;
          if (opts.rules) { const m = TE.caseMistake(t, null, s.tokens); if (!opts.rules.includes(m.rule)) return; }
          out.push(`${s.id}|${i}`);
        });
      });
      return uniq(out);
    },
    make(key) {
      const [sid, i] = key.split("|");
      const s = VL.bank.get(sid);
      const t = s && s.tokens[+i];
      if (!t || !t.cas) return null;
      const m = TE.caseMistake(t, null, s.tokens);
      const f2 = TE.fnMistake(t, s.tokens);
      const D28 = (VL.caseItems || []).find((c) => c.s === sid && c.i === +i);
      const why = D28 ? VL.seeds.D[0][1].concat(VL.seeds.D[1][1])[D28.d][3] : null;
      return { rules: uniq([m.rule, f2.rule].filter(Boolean)), topics: ["naamvallen", "functies"], s, t, i: +i, why, desc: `${s.la} [${t.t}]` };
    },
    render(f, it) {
      const { s, t } = it;
      const box = f.stage("Geef de naamval en het getal van het vetgedrukte woord.");
      box.append(el("p", { class: "lat", style: "font-size:1.35rem", html: sentenceHtml(s, [it.i]) }));
      f.mc({
        into: box, options: caseOptions(t.cas, t.num, t.form), correct: `${t.cas}.${t.num}`, passRule: TE.caseMistake(t, null, s.tokens).rule,
        wrong: (v) => TE.caseMistake(t, v.split(".")[0], s.tokens),
        then: () => {
          const b2 = f.stage(`${t.t} = ${M.CASE_LABEL[t.cas]} ${t.num}. Welke functie?`);
          b2.append(el("p", { class: "lat", style: "font-size:1.35rem", html: sentenceHtml(s, [it.i]) }));
          const fo = fnOptions(t, s.tokens);
          f.mc({ into: b2, options: fo.options.map((o) => ({ label: o, value: o })), correct: fo.correct, cols: 1, tip: "fn",
            wrong: () => TE.fnMistake(t, s.tokens), rightLine: it.why || (TE.keyWord(t, s.tokens) ? `In het Nederlands: '${TE.keyWord(t, s.tokens)}'.` : null) });
        },
      });
    },
  });

  // ---------------------------------------------------------------------------
  // T13 Functies per naamval
  // ---------------------------------------------------------------------------
  // Rows follow the teacher's sheet "Schema van de naamvallen en hun functies (+rol)".
  const FUNCS = [
    ["onderwerp (O): wie of wat doet de handeling?", "nom"], ["naamwoordelijk deel (NWD) bij esse", "nom"], ["BVB bij een kern: vertaald met 'van'", "gen"],
    ["meewerkend voorwerp (MV): aan wie?", "dat"], ["lijdend voorwerp (LV): wie of wat ondergaat de handeling?", "acc"], ["BWB van richting na in of ad: waarheen?", "acc"],
    ["BWB van tijdsduur na per: hoelang?", "acc"], ["BWB van middel, zonder voorzetsel: waarmee?", "abl"], ["BWB van plaats na in of sub: waar?", "abl"],
    ["BWB van handelend persoon na a/ab bij een passief: door wie?", "abl"], ["BWB van begeleiding na cum", "abl"], ["aanspreking, gescheiden door een komma", "voc"],
    ["BWB van tijdstip zonder voorzetsel (nocte): wanneer?", "abl"], ["BWB van oorzaak zonder voorzetsel (fame): waardoor?", "abl"],
    ["BWB van plaats na ante of apud: waar?", "acc"], ["BWB van tijdstip na post: wanneer?", "acc"], ["BWB van wijze, zonder voorzetsel (magno studio): hoe?", "abl"],
  ];
  reg("T13", {
    name: "Functies per naamval",
    keys() { return ["0", "1", "2", "3"]; },
    make(key) {
      const k = +key;
      const rows = k === 0 ? FUNCS.slice(0, 7) : k === 1 ? FUNCS.slice(7, 14) : sample(FUNCS, 7, VL.u.rng(key));
      return { rules: ["R5", "R7", "R8"], topics: ["functies"], rows, desc: "Kaart 1 stap 2" };
    },
    render(f, it) {
      const box = f.stage("Bij welke naamval hoort elke functie?");
      const rows = it.rows.map(([txt, cas], i) => [String(i), txt, ["nom", "acc", "gen", "dat", "abl", "voc"].map((c) => [c, M.CASE_LABEL[c]])]);
      f.seg({
        into: box, rows,
        solution: () => Object.fromEntries(it.rows.map(([, c], i) => [String(i), c])),
        check(p) {
          const wrongKeys = it.rows.map(([, c], i) => (p[String(i)] !== c ? String(i) : null)).filter((x) => x != null);
          if (!wrongKeys.length) return { ok: true, title: "Alles juist!" };
          const [txt, c] = it.rows[+wrongKeys[0]];
          const rule = /na in/.test(txt) ? "R5" : /handelend/.test(txt) ? "R8" : /zonder voorzetsel/.test(txt) && c === "abl" ? "R7" : null;
          return { ok: false, wrongKeys, rule, line: `Kaart 1, stap 2: ${TE.CARD1_FN[c]}. ('${txt}' hoort bij de ${M.CASE_NAME[c]}.)` };
        },
      });
    },
  });

  // ---------------------------------------------------------------------------
  // T14 Voorzetsels
  // ---------------------------------------------------------------------------
  reg("T14", {
    name: "Voorzetsels",
    keys(opts) {
      const out = H.lexPool(opts, (e) => e.pos === "voorz").map((e) => "prep|" + e.id);
      VL.bank.active().forEach((s) => s.tokens.forEach((t, i) => {
        if (t.prep != null && ["in", "sub"].includes(s.tokens[t.prep].lemma) && !t.gloss) out.push(`${s.id}|${i}`);
      }));
      return out;
    },
    make(key) {
      if (key.startsWith("prep|")) {
        const e = M.byId(key.slice(5));
        if (!e) return null;
        return { word: e.id, rules: ["in", "sub"].includes(e.la) ? ["R5"] : e.la === "a" ? ["R8"] : ["R12"], topics: ["voorzetsels"], e, desc: e.la };
      }
      const [sid, i] = key.split("|");
      const s = VL.bank.get(sid);
      const t = s && s.tokens[+i];
      if (!t) return null;
      return { rules: ["R5"], topics: ["voorzetsels", "richting-plaats"], s, t, i: +i, desc: s.la };
    },
    render(f, it) {
      if (it.e) {
        const e = it.e;
        const right = e.regeert.join("+");
        const line = H.lexLine(e);
        return f.mc({
          q: `Welke naamval volgt na het voorzetsel ${D(e.mac)}${e.alts ? " (" + e.alts.join(", ") + ")" : ""}?`,
          options: [["acc", "+ accusatief"], ["abl", "+ ablatief"], ["acc+abl", "+ accusatief of + ablatief"]].map(([v, l]) => ({ label: l, value: v })), correct: right, cols: 1,
          wrong: () => ({ rule: it.rules[0], line }),
          then: () => {
            const opts = shuffle([e].concat(H.similar(e, 3, (x) => x.pos === "voorz"))).map((x) => ({ label: H.nlStr(x), value: x.id }));
            f.mc({ q: `Wat betekent ${D(e.mac)}?`, options: opts, correct: e.id, cols: 1, wrong: () => ({ rule: it.rules[0], line }) });
          },
        });
      }
      const { s, t } = it;
      const p = s.tokens[t.prep];
      const box = f.stage(`${p.t} + ${t.t}: richting of plaats?`);
      box.append(el("p", { class: "lat", style: "font-size:1.3rem", html: sentenceHtml(s, [t.prep, it.i]) }));
      f.mc({
        into: box, options: [{ label: "richting (waarheen?) → in + acc.", value: "richting" }, { label: "plaats (waar?) → in + abl.", value: "plaats" }], correct: t.rol, cols: 1,
        wrong: () => ({ rule: "R5", line: `${t.t} = ${M.CASE_LABEL[t.cas]} ${t.num}. ${TE.caseLine(t)}` }),
        rightLine: `${t.t} = ${M.CASE_LABEL[t.cas]} ${t.num}. → ${t.rol === "richting" ? "naar" : "in / op"}`,
      });
    },
  });

  // ---------------------------------------------------------------------------
  // T15 Voornaamwoorden
  // ---------------------------------------------------------------------------
  // Who can a pronoun point to: the nouns of the sentence; with only one noun also the other
  // pronouns (Cassandra vera dicit, sed nemo ei credit: Cassandra / nemo), never a one-button question.
  function refChoices(s, i) {
    const nouns = uniq(s.tokens.filter((u, j) => j !== i && u.cas && !u.adj && ["subst", "naam"].includes(u.pos)).map((u) => u.t));
    if (nouns.length >= 2) return nouns;
    return uniq(nouns.concat(s.tokens.filter((u, j) => j !== i && u.cas && u.pos === "vnw").map((u) => u.t)));
  }
  reg("T15", {
    name: "Voornaamwoorden",
    keys() {
      const out = VL.seeds.F1.map((_, k) => "F1|" + k).concat(VL.seeds.F2.map((_, k) => "F2|" + k));
      VL.bank.active().forEach((s) => s.tokens.forEach((t, i) => { if (typeof t.ref === "number" && refChoices(s, i).length >= 2) out.push(`ref|${s.id}|${i}`); }));
      return out;
    },
    make(key) {
      const [kind, a, b] = key.split("|");
      if (kind === "F1") { const row = VL.seeds.F1[+a]; return row ? { rules: ["R11"], topics: ["voornaamwoorden", "reflexief"], kind, row, desc: row[0] } : null; }
      if (kind === "F2") { const row = VL.seeds.F2[+a]; return row ? { rules: ["R11"], topics: ["voornaamwoorden"], kind, row, desc: row[0] } : null; }
      const s = VL.bank.get(a);
      const t = s && s.tokens[+b];
      return t ? { rules: ["R11"], topics: ["voornaamwoorden", "reflexief"], kind, s, t, i: +b, desc: s.la } : null;
    },
    render(f, it) {
      if (it.kind === "F2") {
        const [form, label, nl] = it.row;
        const rs = M.analyse(form).filter((r) => r.lemma === "is");
        const box = f.stage("Bepaal deze vorm van is, ea, id.", D(rs[0] ? rs[0].mac : form));
        return f.seg({
          into: box,
          rows: [["cas", "Naamval", ["nom", "acc", "gen", "dat", "abl"].map((c) => [c, M.CASE_LABEL[c]])], ["num", "Getal", [["enk", "enk."], ["mv", "mv."]]], ["genus", "Genus", [["m", "m."], ["v", "v."], ["o", "o."]]]],
          solution: () => ({ cas: rs[0].cas, num: rs[0].num, genus: rs[0].genus }),
          check(p) {
            const ok = rs.some((r) => r.cas === p.cas && r.num === p.num && r.genus === p.genus);
            if (ok) return { ok: true, title: `Juist: ${label}`, line: `Vertaling: ${nl}` };
            return { ok: false, rule: "R11", line: `Kaart 3 (is, ea, id): ${form} = ${label.replace(/\.$/, "")}.` };
          },
        });
      }
      let latHtml, words, correctIdx, refl, transl = null;
      if (it.kind === "F1") {
        const [sent, nl, ref] = it.row;
        const plainSent = sent.replace(/<[^>]+>/g, "");
        const bold = sent.match(/<b>(.*?)<\/b>/)[1];
        latHtml = sent.replace(/<b>/g, "<b><u>").replace(/<\/b>/g, "</u></b>");
        const toks = plainSent.replace(/[.,;:!?']/g, "").split(/\s+/);
        const nouns = toks.filter((w) => w !== bold && M.analyse(w).some((r) => r.pos === "subst" || r.pos === "naam") && !M.analyse(w).some((r) => r.pos === "ww" || r.pos === "vnw"));
        const refWord = ref.split(/[ ;(,]/)[0];
        const refLemma = (M.analyse(refWord).find((r) => r.pos === "subst" || r.pos === "naam") || { lemma: refWord }).lemma;
        words = uniq(nouns);
        correctIdx = words.findIndex((w) => M.analyse(w).some((r) => r.lemma === refLemma) || w === refWord);
        if (correctIdx < 0) { words.unshift(refWord); correctIdx = 0; }
        refl = ["se", "suus", "sua", "suum", "suam", "suo", "sibi", "sui"].includes(bold.toLowerCase());
        transl = nl;
        it.bold = bold;
        it.refNote = ref;
      } else {
        const { s, t } = it;
        latHtml = sentenceHtml(s, [it.i]);
        words = refChoices(s, it.i);
        correctIdx = words.indexOf(s.tokens[t.ref].t);
        refl = !!t.refl;
        transl = s.nlFull;
        it.bold = t.t;
      }
      const box = f.stage(`Naar wie verwijst ${it.bold}?`);
      box.append(el("p", { class: "lat", style: "font-size:1.3rem", html: latHtml }));
      const opts = words.slice(0, 4).map((w, k) => ({ label: w, value: String(k) }));
      if (correctIdx >= 4) opts[3] = { label: words[correctIdx], value: String(correctIdx) };
      const isIpse = /^ips/i.test(it.bold);
      f.mc({
        into: box, options: shuffle(opts), correct: String(correctIdx),
        wrong: () => ({ rule: "R11", line: refl ? `${it.bold} is reflexief: het wijst naar het onderwerp.` : isIpse ? "ipse = zelf: het hoort bij het woord waar het bij staat (Kaart 3)." : `${it.bold} is niet-reflexief: het wijst naar iemand anders dan het onderwerp. Kijk naar genus en getal (Kaart 3).` }),
        then: isIpse ? null : () => {
          const b2 = f.stage(`Is ${it.bold} reflexief of niet-reflexief?`);
          b2.append(el("p", { class: "lat", style: "font-size:1.3rem", html: latHtml }));
          f.mc({ into: b2, options: [{ label: "reflexief (wijst naar het onderwerp)", value: "r" }, { label: "niet-reflexief (iemand anders)", value: "n" }], correct: refl ? "r" : "n", cols: 1,
            wrong: () => ({ rule: "R11", line: "Kaart 3: se, sui, sibi en suus wijzen naar het onderwerp (reflexief). eius, eum, eos, earum wijzen naar iemand anders." }),
            rightLine: transl ? `Vertaling: ${transl}` : null });
        },
      });
    },
  });

  // ---------------------------------------------------------------------------
  // T16 Verwarringsparen (timed round)
  // ---------------------------------------------------------------------------
  function confusionItems() {
    const out = VL.seeds.C.map(([la, nl]) => ({ la, nl }));
    VL.lexicon.filter((e) => e.pos === "ww" && e.stamt && e.perf && H.inScope(e) && /^(vincere|vincire|iacere|cedere|caedere|accidere|occidere|tollere|tangere|ferre|referre|reddere|redire)$/.test(e.la))
      .forEach((e) => out.push({ la: M.strip(e.perf).replace(/i$/, "it"), nl: `${VL.dutch.verb(e, "perf", "actief", 3, "enk", { ovt: true })} (${e.la})` }));
    return out;
  }
  reg("T16", {
    name: "Verwarringsparen",
    keys() { return ["0", "1", "2", "3", "4", "5", "6", "7"]; },
    make(key) {
      const all = confusionItems();
      const r = VL.u.rng("T16" + key);
      return { rules: ["R9", "R12"], topics: ["verwarringsparen"], qs: sample(all, 8, r), all, desc: "ronde " + key };
    },
    render(f, it) {
      let k = 0, correct = 0;
      const t0 = Date.now();
      const LIMIT = 75;
      const timer = el("div", { class: "timer" }, el("i"));
      const clock = el("span", { class: "pill" }, "⏱ " + LIMIT);
      const iv = setInterval(() => {
        const left = Math.max(0, LIMIT - Math.round((Date.now() - t0) / 1000));
        clock.textContent = "⏱ " + left;
        timer.firstChild.style.width = (100 * (LIMIT - left)) / LIMIT + "%";
        if (!document.body.contains(clock)) clearInterval(iv);
        if (left === 0) { clearInterval(iv); end(true); }
      }, 500);
      const end = (timeout) => {
        clearInterval(iv);
        const sec = Math.round((Date.now() - t0) / 1000);
        const box = f.stage(timeout ? "De tijd is om!" : "Ronde klaar!");
        box.append(el("p", { class: "big-lat", style: "font-family:var(--sans)" }, `${correct}/${it.qs.length} in ${sec} s`));
        for (; k < it.qs.length; k++) f.mistakes.push(null);
        f.finish({ score: correct });
      };
      const ask = () => {
        if (k >= it.qs.length) return end(false);
        const q = it.qs[k];
        const box = f.stage(`Verwarringsparen ${k + 1}/${it.qs.length}: wat betekent dit?`);
        box.prepend(el("div", { class: "row" }, clock, el("div", { class: "grow" }, timer)));
        box.append(el("div", { class: "big-lat" }, q.la));
        const groupLine = (H.confusables(q.la.split(/[\s…]/)[0])[0] || {}).line;
        const others = sample(it.all.filter((x) => x.nl !== q.nl), 3).map((x) => x.nl);
        const btns = VL.ui.options(box, shuffle([q.nl].concat(others)).map((x) => ({ label: x, value: x })), (v, b) => {
          btns.forEach((x) => { x.disabled = true; if (x.dataset.v === q.nl) x.classList.add("right"); });
          if (v === q.nl) { correct++; f.good("Juist!"); }
          else {
            b.classList.add("wrong");
            const isPerf = M.analyse(q.la).some((r) => r.tijd === "perf");
            f.miss(isPerf ? "R9" : "R12", `${q.la} = ${q.nl}.${groupLine ? " Onthoud: " + groupLine : ""}`, b, "Opgelet, look-alike!");
          }
          k++;
          setTimeout(ask, v === q.nl ? 600 : 1800);
        }, { cols: 1 });
        VL.ex._solve = () => { const b = btns.find((x) => x.dataset.v === q.nl); if (b) b.click(); };
        VL.ex._wrong = () => { const b = btns.find((x) => x.dataset.v !== q.nl); if (b) b.click(); };
        // Pass in the timed round: the answer and its look-alikes; the next word comes after "Verder".
        VL.ex._pass = () => {
          if (btns[0].disabled) return;
          btns.forEach((x) => { x.disabled = true; if (x.dataset.v === q.nl) x.classList.add("right"); });
          const rule = M.analyse(q.la).some((r) => r.tijd === "perf") ? "R9" : "R12";
          f.notePass(rule);
          f.showPass({ answer: q.nl, rule, line: groupLine ? "Onthoud: " + groupLine : null });
          k++;
          f.setPrimary("Verder", () => { f.clear(); ask(); }, true);
        };
      };
      ask();
    },
  });

  // ---------------------------------------------------------------------------
  // T17 Woordgroep (tiles)
  // ---------------------------------------------------------------------------
  reg("T17", {
    name: "Woordgroep",
    keys(opts) {
      const out = VL.woordgroepen.map((_, k) => "wg|" + k);
      VL.bank.active().forEach((s) => {
        if (opts.cap && s.cap !== opts.cap) return;
        s.nl.forEach((c, ci) => {
          const toks = c.src.map((i) => s.tokens[i]);
          const prep = toks.find((t) => t.pos === "voorz");
          if (!prep || toks.length < 2 || toks.length > 3) return;
          if (!toks.every((t) => t.pos === "voorz" || t.prep != null || t.adj)) return;
          if (toks.some((t) => t.gloss)) return; // untaught text words
          const at = c.src.slice().sort((a, b) => a - b);
          if (at.some((x, k) => k && x !== at[k - 1] + 1)) return; // not one group in the sentence
          out.push(`${s.id}|${ci}`);
        });
      });
      return out;
    },
    make(key) {
      if (key.startsWith("wg|")) {
        const w = VL.woordgroepen[+key.slice(3)];
        const prep = M.candidates(w.la.split(" ")[0]).find((e) => e.pos === "voorz");
        return w ? { rules: [], topics: ["woordgroep", "voorzetsels"], la: w.la, nl: w.nl, extra: w.wrong, prep, desc: w.la } : null;
      }
      const [sid, ci] = key.split("|");
      const s = VL.bank.get(sid);
      const c = s && s.nl[+ci];
      if (!c) return null;
      const toks = c.src.slice().sort((a, b) => a - b).map((i) => s.tokens[i]);
      const p = toks.find((t) => t.pos === "voorz");
      const noun = toks.find((t) => t.prep != null);
      const rules = noun && ["in", "sub"].includes(p.lemma) ? ["R5"] : noun && noun.rol === "handelend persoon" ? ["R8"] : [];
      const extra = (c.alt || []).flatMap((a) => a.w.replace(/[,.!]/g, "").split(" "));
      const ctx = s.tokens.map((t, i) => (c.src.includes(i) ? `<b><u>${esc(t.t)}</u></b>` : esc(t.t))).join(" ");
      return { rules, topics: ["woordgroep", "voorzetsels"], la: toks.map((t) => t.t).join(" "), nl: c.w.replace(/[,.!]$/, ""), extra, prep: M.byId(p.id), noun, ctx, desc: key };
    },
    render(f, it) {
      const words = it.nl.split(" ");
      // Wrong tiles come only from the known mistakes; other meanings of the preposition (naar / bij,
      // van / door) can be right in another sentence, so they are never offered as wrong.
      const low = new Set(words.map((w) => w.toLowerCase()));
      const extra = uniq((it.extra || []).filter((w) => w && !low.has(w.toLowerCase())), (w) => w.toLowerCase()).slice(0, 3);
      const tiles = shuffle(words.map((w) => ({ w, ok: true })).concat(extra.map((w) => ({ w, ok: false }))));
      const box = f.stage("Vertaal de woordgroep met de tegels.", it.la);
      if (it.ctx) box.append(el("p", { class: "small muted", style: "text-align:center", html: "In de zin: " + it.ctx }));
      const line = el("div", { class: "answer-line", "data-empty": "Tik op de tegels." });
      const bank = el("div", { class: "tile-bank" });
      box.append(line, bank);
      const placed = [];
      const btns = tiles.map((t, i) => {
        const b = el("button", { class: "tile", type: "button" }, t.w);
        b.addEventListener("click", () => { placed.push(i); render(); });
        bank.append(b);
        return b;
      });
      const render = () => {
        line.innerHTML = "";
        placed.forEach((i, k) => line.append(el("button", { class: "tile", type: "button", onclick: () => { placed.splice(k, 1); render(); } }, tiles[i].w)));
        btns.forEach((b, i) => b.classList.toggle("used", placed.includes(i)));
        f.setPrimary("Controleer", check, placed.length > 0);
      };
      const check = () => { if (check.solved) return;
        const got = placed.map((i) => tiles[i].w).join(" ");
        if (got === it.nl) { check.solved = true; f.good("Juist: " + it.nl); return f.finish(); }
        const rule = it.rules[0] || null;
        f.miss(rule, (it.prep ? H.lexLine(it.prep) : "") + (it.noun ? `. ${it.noun.t} = ${M.CASE_LABEL[it.noun.cas]} ${it.noun.num}.` : ""), line, "Nog niet juist.");
      };
      f.setPrimary("Controleer", check, false);
      VL.ex._explain = () => ({ answer: it.nl, rule: it.rules[0] || null, line: (it.prep ? H.lexLine(it.prep) : "") + (it.noun ? `. ${it.noun.t} = ${M.CASE_LABEL[it.noun.cas]} ${it.noun.num}.` : "") });
      VL.ex._solve = () => { placed.length = 0; words.forEach((w) => placed.push(tiles.findIndex((t, i) => t.w === w && !placed.includes(i)))); render(); check(); };
      VL.ex._wrong = () => { placed.length = 0; placed.push(tiles.findIndex((t) => !t.ok) >= 0 ? tiles.findIndex((t) => !t.ok) : tiles.length - 1); placed.push(...tiles.map((_, i) => i).filter((i) => !placed.includes(i))); render(); check(); };
    },
  });

  // ---------------------------------------------------------------------------
  // T18 Signaalwoorden
  // ---------------------------------------------------------------------------
  const KIND = (e) => (e.pos === "voegw" ? (e.soort === "ondersch" ? "onderschikkend voegwoord" : "nevenschikkend voegwoord") : e.pos === "bijw" ? "bijwoord" : e.pos === "ontk" ? "ontkenning" : "vaste uitdrukking");
  reg("T18", {
    name: "Signaalwoorden",
    keys(opts) {
      return H.lexPool(opts, (e) => ["voegw", "bijw", "ontk", "uitdr"].includes(e.pos)).map((e) => "w|" + e.id).concat(VL.signalOrder.map((_, k) => "o|" + k));
    },
    make(key) {
      const [kind, a] = key.split("|");
      if (kind === "o") { const o = VL.signalOrder[+a]; return o ? { rules: ["R12"], topics: ["signaalwoorden", "woordvolgorde"], o, desc: o.la } : null; }
      const e = M.byId(a);
      return e ? { word: e.id, rules: ["R12"], topics: ["signaalwoorden"], e, desc: e.la } : null;
    },
    render(f, it) {
      if (it.o) {
        return f.mc({ q: `Kies de juiste Nederlandse bijzin voor: ${it.o.la}`, options: shuffle([it.o.ok].concat(it.o.wrong)).map((x) => ({ label: x, value: x })), correct: it.o.ok, cols: 1,
          wrong: () => ({ rule: "R12", line: it.o.why }), rightLine: it.o.why });
      }
      const e = it.e;
      const line = H.lexLine(e);
      const opts = shuffle([e].concat(H.similar(e, 3, (x) => ["voegw", "bijw", "ontk", "uitdr"].includes(x.pos)))).map((x) => ({ label: H.nlStr(x), value: x.id }));
      f.mc({
        q: "Wat betekent dit signaalwoord?", lat: D(e.mac), options: opts, correct: e.id, cols: 1, wrong: () => ({ rule: "R12", line }),
        then: () => {
          const kinds = ["onderschikkend voegwoord", "nevenschikkend voegwoord", "bijwoord"].concat(KIND(e) === "ontkenning" || KIND(e) === "vaste uitdrukking" ? [KIND(e)] : []);
          f.mc({ q: `Wat voor woord is ${D(e.mac)}?`, options: kinds.map((x) => ({ label: x, value: x })), correct: KIND(e), cols: 1,
            wrong: () => ({ rule: "R12", line: line + (e.soort === "ondersch" ? ". Na een onderschikkend voegwoord staat het Nederlandse werkwoord achteraan." : "") }) });
        },
      });
    },
  });

  // ---------------------------------------------------------------------------
  // T19 Tekstbegrip
  // ---------------------------------------------------------------------------
  function passageEl(tx, opts) {
    opts = opts || {};
    const box = el("div", { class: "passage", role: "group", "aria-label": tx.title });
    const wordEls = [];
    tx.lines.forEach((ln, li) => {
      const row = el("div", { class: "ln" }, el("span", { class: "n" }, String(li + 1)));
      const txt = el("span");
      ln.split(/(\s+)/).forEach((chunk) => {
        if (/^\s+$/.test(chunk) || !chunk) { txt.append(chunk); return; }
        const m = chunk.match(/^([^\p{L}]*)(\p{L}+)([^\p{L}]*)$/u);
        if (!m) { txt.append(chunk); return; }
        const g = tx.glosses[M.plain(m[2])];
        const w = el("span", { class: "pw" + (g ? " glossed" : ""), title: g || "" }, m[2]);
        w.dataset.w = M.plain(m[2]);
        w.dataset.line = li + 1;
        if (opts.onTap) w.addEventListener("click", () => opts.onTap(w));
        txt.append(m[1], w, m[3]);
        wordEls.push(w);
      });
      row.append(txt);
      box.append(row);
    });
    const used = Object.entries(tx.glosses).filter(([k]) => tx.lines.join(" ").toLowerCase().includes(k));
    const gl = el("div", { class: "glosses" }, "Woordenlijst bij de tekst: ", used.map(([k, v]) => `${k} (${v})`).join(", "));
    return { box, gl, wordEls };
  }
  reg("T19", {
    name: "Tekstbegrip",
    keys(opts) {
      return VL.texts.filter((t) => (!opts.text || t.id === opts.text) && (!opts.texts || opts.texts.includes(t.id))).flatMap((t) => t.questions.map((q, k) => (q.kind === "sort" ? null : `${t.id}|${k}`)).filter(Boolean)
        .concat((t.sentences || []).map((sid) => `${t.id}|s|${sid}`)));
    },
    make(key) {
      const [tid, k, sid] = key.split("|");
      const tx = VL.texts.find((t) => t.id === tid);
      if (!tx) return null;
      if (k === "s") {
        const s = VL.bank.get(sid);
        return s ? { rules: s.rules, topics: ["tekst", tid], tx, sid, desc: s.la } : null;
      }
      const q = tx.questions[+k];
      return q ? { rules: q.rules || [], topics: ["tekst", tid], tx, q, desc: q.q || q.word } : null;
    },
    render(f, it) {
      const { tx, q } = it;
      const head = el("div", null, el("h3", null, tx.title));
      if (it.sid) {
        // ontleding of a chosen line inside the text
        const s = VL.bank.get(it.sid);
        const box = f.stage(`Ontleed deze zin uit de tekst${s.lines ? ` (r. ${s.lines.join("-")})` : ""}.`);
        const host = el("div");
        box.append(host);
        f.setPrimary("Controleer", null, false);
        f.passOff(); // the ontleding has its own "Weet ik niet"
        return VL.ontleding.play(host, { sid: it.sid, mode: VL.ontleding.modeFor(s) }, { done(res) { res.rules.forEach((r) => f.mistakes.push(r)); if (!res.firstTry && !res.rules.length) f.mistakes.push(null); f.passes += res.passes || 0; f.finish(); } });
      }
      if (q.kind === "word") {
        const box = f.stage(q.q);
        const need = new Set(q.answer.map(M.plain));
        const got = new Set();
        const p = passageEl(tx, {
          onTap: (w) => {
            if (got.has(w.dataset.w)) return;
            // The word must be on the asked line(s): 'sex' in 'sex comites' (r. 25) is not Scylla's six heads.
            if (need.has(w.dataset.w) && (!q.lines || q.lines.includes(+w.dataset.line))) { w.classList.add("right"); got.add(w.dataset.w); VL.sound.play("good"); if (got.size === need.size) { f.good("Juist: " + q.answer.join(" ")); f.finish(); } return; }
            w.classList.add("wrong"); setTimeout(() => w.classList.remove("wrong"), 900);
            f.miss(q.rules ? q.rules[0] : "R12", `Tekst '${tx.title}'${q.lines ? ", r. " + q.lines.join(", ") : ""}: lees die regel nog eens. Kleine woorden tellen mee.`, w, "Dat woord is het niet.");
          },
        });
        box.prepend(head);
        box.append(p.box, p.gl);
        VL.ex._explain = () => ({ answer: q.answer.join(" "), rule: q.rules ? q.rules[0] : null, line: `Tekst '${tx.title}'${q.lines ? ", r. " + q.lines.join(", ") : ""}: daar staat het antwoord.` });
        VL.ex._solve = () => p.wordEls.filter((w) => need.has(w.dataset.w) && !got.has(w.dataset.w)).forEach((w) => w.click());
        VL.ex._wrong = () => { const w = p.wordEls.find((x) => !need.has(x.dataset.w)); if (w) w.click(); };
        return;
      }
      const p = passageEl(tx);
      if (q.word) p.wordEls.filter((w) => w.dataset.w === M.plain(q.word) && (!q.line || +w.dataset.line === q.line)).forEach((w) => { w.style.fontWeight = "700"; w.style.textDecoration = "underline"; });
      const wrap = el("div", null, head, p.box, p.gl);
      if (q.kind === "mc" || q.kind === "det") {
        const box = f.stage(null);
        box.append(wrap);
        return f.mc({ into: box, q: q.kind === "det" ? `Determineer ${q.word} (r. ${q.line}).` : q.q, options: shuffle(q.options).map((x) => ({ label: x, value: x })), correct: q.answer, cols: 1,
          wrong: () => ({ rule: (q.rules || [])[0] || null, line: q.kind === "det" ? "Kaart 2: imperfectum -ba-, futurum -b- of -a-/-e-, passief -r, -ris, -tur …" : `Tekst '${tx.title}'${q.q && /r\. \d/.test(q.q) ? ", " + q.q.match(/r\. [\d-]+/)[0] : ""}: lees die regels nog eens en zoek het antwoord in de tekst.` }),
          passLine: q.kind === "det" ? null : `Tekst '${tx.title}'${q.q && /r\. \d/.test(q.q) ? ", " + q.q.match(/r\. [\d-]+/)[0] : ""}: daar staat het antwoord. Lees die regels opnieuw.`,
          rightLine: q.split ? `Splitsing: ${q.split}` : null });
      }
      if (q.kind === "case") {
        const box = f.stage(null);
        box.append(wrap);
        const fakeTok = { t: q.word, form: q.word, cas: q.cas, num: q.num };
        const ref = (VL.bank.all().find((s) => s.text === tx.id && s.tokens.some((t) => M.plain(t.t) === M.plain(q.word) && t.cas === q.cas)) || null);
        const tok = ref ? ref.tokens.find((t) => M.plain(t.t) === M.plain(q.word) && t.cas === q.cas) : fakeTok;
        return f.mc({
          into: box, q: `r. ${q.line}: naamval en getal van ${q.word}?`, options: caseOptions(q.cas, q.num, q.word), correct: `${q.cas}.${q.num}`, passRule: (q.rules || [])[0] || null, tip: "T12",
          wrong: (v) => (ref ? TE.caseMistake(tok, v.split(".")[0], ref.tokens) : { rule: (q.rules || [])[0] || null, line: `Kaart 1: ${q.word} = ${M.CASE_LABEL[q.cas]} ${q.num}.` }),
          then: () => {
            const b2 = f.stage(null);
            b2.append(passageEl(tx).box);
            const pool = ["O", "LV", "NWD", "MV", "BWB van plaats", "BWB van richting", "BWB van tijdsduur", "BWB van middel", "BWB van wijze", "BWB van handelend persoon", "BWB van oorzaak"].filter((x) => x !== q.fn);
            const opts = shuffle([q.fn].concat(sample(pool, 3)));
            f.mc({ into: b2, q: `${q.word} = ${M.CASE_LABEL[q.cas]} ${q.num}. Welke functie?`, options: opts.map((x) => ({ label: x, value: x })), correct: q.fn, cols: 1, tip: "fn",
              wrong: () => ({ rule: (q.rules || [])[0] || null, line: `Kaart 1, stap 2: ${TE.CARD1_FN[q.cas]}.` }) });
          },
        });
      }
      f.finish();
    },
  });

  // ---------------------------------------------------------------------------
  // T23 Genus: six nouns, pick m., v. or o. for each
  // ---------------------------------------------------------------------------
  reg("T23", {
    name: "Genus: m., v. of o.?",
    keys() { return Array.from({ length: 24 }, (_, k) => String(k)); },
    make(key) {
      const pool = H.lexPool({}, (e) => e.pos === "subst" && ["m", "v", "o"].includes(e.genus));
      const rows = sample(pool, 6, VL.u.rng("genus" + key));
      return { rules: ["R2"], topics: ["genus"], rows, desc: rows.map((e) => e.la).join(", ") };
    },
    render(f, it) {
      const box = f.stage("Welk genus heeft elk woord?");
      f.seg({
        into: box,
        rows: it.rows.map((e, i) => [String(i), `${D(e.mac)} – ${H.nlStr(e)}`, [["m", "m."], ["v", "v."], ["o", "o."]]]),
        solution: () => Object.fromEntries(it.rows.map((e, i) => [String(i), e.genus])),
        check(p) {
          const wrongKeys = it.rows.map((e, i) => (p[String(i)] !== e.genus ? String(i) : null)).filter((x) => x != null);
          if (!wrongKeys.length) return { ok: true, title: "Alles juist!" };
          const e = it.rows[+wrongKeys[0]];
          return { ok: false, wrongKeys, rule: "R2", line: `${H.lexLine(e)}.` };
        },
      });
    },
  });

  // ---------------------------------------------------------------------------
  // T20 Cultuur
  // ---------------------------------------------------------------------------
  // Topic names as they appear in hints: "Cultuur (…)" (js/refs.js turns them into a link).
  const CULT_LABEL = { voorspellen: "voorspellen in de oudheid", paris: "Paris en Troje", troje: "de Trojaanse oorlog", "echt-troje": "het echte Troje", reizen: "reizen in de oudheid", odysseus: "Odysseus" };
  reg("T20", {
    name: "Cultuur",
    keys(opts) { return VL.culture.map((c, k) => ((!opts.topic || c.topic === opts.topic) && (!opts.topics || opts.topics.includes(c.topic)) ? String(k) : null)).filter(Boolean); },
    make(key) { const c = VL.culture[+key]; return c ? { rules: [], topics: c.topic === "grammatica" ? ["theorie"] : ["cultuur", "cultuur-" + c.topic], c, desc: c.q } : null; },
    render(f, it) {
      const c = it.c;
      f.mc({ q: c.q, options: shuffle([c.a].concat(c.w)).map((x) => ({ label: x, value: x })), correct: c.a, cols: 1,
        wrong: () => ({ line: c.topic === "grammatica" ? `Onthoud (samenvatting grammatica): ${c.a}.` : `Cultuur (${CULT_LABEL[c.topic] || c.topic}): ${c.a}.` }) });
    },
  });

  // ---------------------------------------------------------------------------
  // T21 Afleiding en stamverwant
  // ---------------------------------------------------------------------------
  const LANG = { "Fr.": "Franse", "Ndl.": "Nederlandse", "Eng.": "Engelse" };
  function aflParts(e) {
    return (e.afl || "").split(" / ").map((x) => x.trim()).map((x) => { const m = x.match(/^(Fr\.|Ndl\.|Lat\.|Eng\.)\s+(.+)$/); return m ? { lang: m[1], word: m[2].replace(/[()]/g, "").trim() } : null; }).filter(Boolean);
  }
  const STAMVERWANT = { iactare: "iacere#231" };
  const FAMILIES = [["rex", "regina", "regnum", "regnare", "regia", "regio"], ["magnus", "maior", "maximus", "maxime", "magis"], ["bonus", "melior", "optimus", "melius"]];
  reg("T21", {
    name: "Afleiding en stamverwant",
    keys(opts) {
      return H.lexPool(opts, (e) => aflParts(e).length || (e.kader && /^< /.test(e.note || ""))).map((e) => e.id);
    },
    make(key) {
      const e = M.byId(key);
      if (!e) return null;
      const parts = aflParts(e);
      const modern = parts.find((p) => p.lang !== "Lat.");
      const lat = parts.find((p) => p.lang === "Lat.") || (e.kader && /^< /.test(e.note || "") ? { lang: "Lat.", word: e.note.replace(/^< /, "").split(/[ ,(]/)[0] } : null);
      return { word: e.id, rules: [], topics: ["afleiding", "sec" + e.sec], e, modern, lat, desc: e.la };
    },
    render(f, it) {
      const e = it.e;
      const line = H.lexLine(e) + (e.afl ? ` (${e.afl})` : "");
      const pool = (pred) => shuffle([e].concat(H.similar(e, 3, (x) => pred(x) && x.la !== e.la))).map((x) => ({ label: D(x.mac), value: x.id }));
      if (it.modern && (!it.lat || VL.u.rand() < 0.6)) {
        return f.mc({ q: `Van welk Latijns woord komt het ${LANG[it.modern.lang] || ""} woord '${it.modern.word}'?`, options: pool((x) => x.pos === e.pos), correct: e.id,
          wrong: () => ({ line }), rightLine: `${D(e.mac)} = ${H.nlStr(e)}` });
      }
      const target = it.lat.word.replace(/[,;].*$/, "");
      // iactare < iacere 'werpen' (#231), not iacere 'liggen' (#191): with two candidates, take the one
      // whose macrons match, else the one the word list names as related (STAMVERWANT).
      const cands = M.candidates(M.plain(target));
      const relEntry = cands.find((x) => x.mac === target) || cands.find((x) => STAMVERWANT[e.la] === x.id) || cands[0] || null;
      const right = relEntry ? D(relEntry.mac) : target;
      // Never offer a true relative as a wrong answer (regnare: rex, regia; maxime: magnus).
      const named = new Set(aflParts(e).filter((p) => p.lang === "Lat.").flatMap((p) => p.word.split(/,\s*/)).map((w) => M.plain(w)));
      const fam = FAMILIES.find((g) => g.includes(M.plain(target)) || g.includes(e.la)) || [];
      const related = (x) => named.has(x.la) || fam.includes(x.la) || x.la.slice(0, 3) === M.plain(target).slice(0, 3) || x.la.slice(0, 3) === e.la.slice(0, 3);
      const others = H.similar(relEntry || e, 3, (x) => x.la !== e.la && !related(x) && (!relEntry || x.pos === relEntry.pos) && D(x.mac) !== right).map((x) => D(x.mac));
      f.mc({ q: `Welk Latijns woord is stamverwant met ${D(e.mac)} (${H.nlStr(e)})?`, options: shuffle([right].concat(others)).map((x) => ({ label: x, value: x })), correct: right,
        wrong: () => ({ line: `${line}. Stamverwant: ${target}.` }) });
    },
  });

  // ---------------------------------------------------------------------------
  // T22 Verhalend of mededelend
  // ---------------------------------------------------------------------------
  reg("T22", {
    name: "Verhalend of mededelend",
    // Without Caput 3: no items whose verb is a Caput 3 word (accepi).
    keys() { return VL.perfItems.map((p, k) => (M.analyse(p.form).some((r) => { const e = M.byId(r.id); return e && !H.inScope(e); }) ? null : String(k))).filter(Boolean); },
    make(key) { const p = VL.perfItems[+key]; return p ? { rules: ["R9"], topics: ["perfectum", "verhalend-mededelend"], p, desc: p.la } : null; },
    render(f, it) {
      const p = it.p;
      const html = esc(p.la).replace(new RegExp(`\\b${p.form}\\b`), `<b><u>${p.form}</u></b>`);
      const line = "Verhalend perfectum (in een verhaal) → OVT: clamavit = hij riep. Mededelend perfectum (in de directe rede, tussen aanhalingstekens) → VTT: redierunt = zij zijn teruggekeerd.";
      const box = f.stage(`Is ${p.form} hier verhalend of mededelend?`);
      box.append(el("p", { class: "lat", style: "font-size:1.3rem", html }));
      f.mc({
        into: box, options: [{ label: "verhalend (een verhaal) → OVT", value: "verhalend" }, { label: "mededelend (directe rede) → VTT", value: "mededelend" }], correct: p.kind, cols: 1,
        wrong: () => ({ rule: "R9", line }),
        then: () => {
          const b2 = f.stage(`Vertaal ${p.form}.`);
          b2.append(el("p", { class: "lat", style: "font-size:1.3rem", html }));
          f.mc({ into: b2, options: shuffle([p.ok].concat(p.wrong)).map((x) => ({ label: x, value: x })), correct: p.ok, cols: 1, wrong: () => ({ rule: "R9", line }) });
        },
      });
    },
  });

  VL.ex.helpers.passageEl = passageEl;
  VL.ex.helpers.fnOptions = fnOptions;
  VL.ex.helpers.caseOptions = caseOptions;
})();
