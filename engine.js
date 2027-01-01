/* Motor do Jurislingo: gera questões a partir do conteúdo e cuida da repetição espaçada.
   Sem dependência de DOM, para poder ser testado no Node. */
(function (root) {
  "use strict";

  /* ---------- utilidades ---------- */
  function hstr(s) {
    var h = 1779033703 ^ s.length;
    for (var i = 0; i < s.length; i++) {
      h = Math.imul(h ^ s.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    return h >>> 0;
  }
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function shuffle(arr, r) {
    r = r || Math.random;
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(r() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function norm(s) {
    return String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/g, "");
  }
  function parseCloze(text) {
    var parts = [], re = /\[\[(.*?)\]\]/g, last = 0, m;
    while ((m = re.exec(text))) {
      if (m.index > last) parts.push({ s: text.slice(last, m.index) });
      parts.push({ a: m[1].split("|").map(function (x) { return x.trim(); }) });
      last = re.lastIndex;
    }
    if (last < text.length) parts.push({ s: text.slice(last) });
    return parts;
  }

  /* ---------- geração das questões ---------- */
  function distractors(L, k, field, id) {
    var r = rng(hstr(id));
    var own = L.i[k][field];
    var idx = [];
    L.i.forEach(function (it, j) { if (j !== k && it[field] !== own) idx.push(j); });
    return shuffle(idx, r).slice(0, 3).map(function (j) { return L.i[j][field]; });
  }

  /* ---------- níveis 2 a 4: casos práticos e escrita ---------- */
  function accepted(term) {
    var out = [term];
    var np = term.replace(/\s*\(.*?\)\s*/g, " ").trim();
    if (np && out.indexOf(np) < 0) out.push(np);
    var ci = term.indexOf(":");
    if (ci > 0) { var after = term.slice(ci + 1).trim(); if (after) out.push(after); }
    return out;
  }
  function hintOf(term) {
    var words = term.replace(/\s*\(.*?\)\s*/g, " ").trim().split(/\s+/).length;
    return words + (words === 1 ? " palavra" : " palavras") + " · começa com «" + term.charAt(0).toUpperCase() + "»";
  }

  function buildLevels(tr, L, li, qmap) {
    var cs = ((root.CASES || {})[tr.id] || [])[li] || [];
    var G = L.rounds.length, id = L.id;
    var terms = L.i.map(function (it) { return it[0]; });
    var tIdx = {};
    L.i.forEach(function (it, k) { tIdx[it[0]] = k; });
    function mk(q) { q.trackId = tr.id; q.li = li; qmap[q.id] = q; return q; }

    var W = L.i.map(function (it, k) {
      return mk({ id: id + ".w" + k, kind: "write", tg: "✍️ Escreva", title: "Escreva o conceito que corresponde à descrição",
        body: it[1], parts: [{ a: accepted(it[0]) }], hint: hintOf(it[0]), label: it[0], expl: it[0] + ": " + it[1] });
    });
    var C = cs.map(function (c, ci) {
      var term = c[0], sit = c[1], full = c[2].indexOf(term + ":") === 0 ? c[2] : term + ": " + c[2];
      var others = terms.filter(function (t) { return t !== term; });
      var r = rng(hstr(id + ".t" + ci));
      var wrong = shuffle(others, r)[0];
      var truth = r() < 0.5;
      var otherSit = cs.filter(function (_, j) { return j !== ci; }).map(function (x) { return x[1]; });
      return {
        k: tIdx[term], term: term, sit: sit, ex: c[2],
        mc: mk({ id: id + ".x" + ci, kind: "mc", tg: "🎯 Caso prático", title: "Qual conceito se aplica a esta situação?", body: sit,
          answer: term, options: [term].concat(shuffle(others, rng(hstr(id + ".x" + ci))).slice(0, 3)), label: "Caso: " + term, expl: full }),
        tf: mk({ id: id + ".t" + ci, kind: "mc", fixed: true, tg: "🎯 Caso prático", title: "Certo ou errado?",
          body: sit + "\n\nConceito indicado: " + (truth ? term : wrong), answer: truth ? "Certo" : "Errado", options: ["Certo", "Errado"],
          label: "Caso: " + term, expl: truth ? full : "«" + wrong + "» não se aplica aqui. O correto é: " + full }),
        app: mk({ id: id + ".p" + ci, kind: "mc", tg: "🎯 Caso prático", title: "Qual situação exemplifica este conceito?", body: term,
          answer: sit, options: [sit].concat(shuffle(otherSit, rng(hstr(id + ".p" + ci))).slice(0, 3)), label: "Exemplo de " + term, expl: full }),
        wr: mk({ id: id + ".y" + ci, kind: "write", tg: "✍️ Escreva", title: "Escreva o conceito aplicável a esta situação", body: sit,
          parts: [{ a: accepted(term) }], hint: hintOf(term), label: "Caso: " + term, expl: full })
      };
    });
    var cm = [];
    function caseMatch(gi, grp) {
      if (grp.length < 2) return;
      cm[gi] = (mk({ id: id + ".n" + gi, kind: "match", tg: "🎯 Caso prático", title: "Associe cada conceito à situação que o exemplifica",
        pairs: grp.map(function (c) { return [c[0], c[1]]; }), label: "Casos · " + L.t,
        expl: grp.map(function (c) { return c[0] + ": " + c[2]; }).join("\n") }));
    }

    L.levels = { 1: L.rounds, 2: [], 3: [], 4: [] };
    if (!C.length) { L.levels[2] = L.levels[3] = L.levels[4] = L.rounds; }
    else {
      for (var g = 0; g < G; g++) {
        var base = L.rounds[g], idxs = [];
        base.card.items.forEach(function (p) { idxs.push(tIdx[p[0]]); });
        var mine = C.filter(function (c) { return c.k === undefined ? false : idxs.indexOf(c.k) >= 0; });
        var cl = base.qs.filter(function (q) { return q.kind === "cloze"; });
        var mt = base.qs.filter(function (q) { return q.kind === "match"; });
        var mcs = idxs.map(function (k, j) { return qmap[id + (j % 2 ? ".b" : ".a") + k]; });
        var ccard = { kind: "card", title: L.t + " · exemplos", part: g + 1, of: G, level: 2,
          items: mine.map(function (c) { return [c.term, L.i[c.k][1] + "\n\nExemplo: " + c.sit]; }) };

        var q2 = [];
        mine.forEach(function (c) { q2.push(c.mc, c.tf, c.app); });
        caseMatch(g, mine.map(function (c) { return [c.term, c.sit, c.ex]; }).slice(0, 3));
        if (cm[g]) q2.push(cm[g]);
        q2 = q2.concat(cl);
        L.levels[2].push(mine.length ? { card: ccard, qs: q2 } : { card: base.card, qs: q2.length ? q2 : base.qs });

        var q3 = mcs.concat(mt);
        if (mine[0]) q3.push(mine[0].mc);
        if (mine[1]) q3.push(mine[1].tf);
        idxs.forEach(function (k) { q3.push(W[k]); });
        mine.forEach(function (c) { q3.push(c.wr); });
        L.levels[3].push({ card: base.card, qs: q3.concat(cl) });

        var q4 = [];
        idxs.forEach(function (k) { q4.push(W[k]); });
        mine.forEach(function (c) { q4.push(c.wr, c.tf, c.app); });
        L.levels[4].push({ card: base.card, qs: q4.concat(cl) });
      }
    }

    /* ---------- nível 5: simulado de 20 questões (A–E e Certo/Errado) ---------- */
    var hand = (((root.SIM || {})[tr.id] || [])[li] || []).concat(((root.SIM2 || {})[tr.id] || [])[li] || []);
    var BA = "📝 Estilo CESGRANRIO / FGV", BC = "📝 Estilo CEBRASPE";
    var stmt = function (k) { return L.i[k][0] + ": " + L.i[k][1]; };
    var sim = [];
    hand.forEach(function (h, hi) {
      var qid = id + ".s" + hi;
      if (h[0] === "A") {
        sim.push(mk({ id: qid, kind: "mc", letters: true, tg: BA, title: "Assinale a alternativa correta.", body: h[1],
          answer: h[2], options: [h[2]].concat(h[3]), label: "Simulado: " + h[1].slice(0, 90), expl: h[2] + "\n" + h[4] }));
      } else {
        sim.push(mk({ id: qid, kind: "mc", fixed: true, tg: BC, title: "Julgue o item a seguir.", body: h[1],
          answer: h[2] ? "Certo" : "Errado", options: ["Certo", "Errado"], label: "Simulado: " + h[1].slice(0, 90),
          expl: (h[2] ? "Item certo. " : "Item errado. ") + h[3] }));
      }
    });
    if (hand.length && hand.length < 20 && C.length >= 4) {   // complemento montado só quando faltam questões escritas à mão
      for (var n = 0; n < 4; n++) {   // «assinale a INCORRETA», montadas a partir da teoria
        var qi = id + ".s" + (6 + n), r1 = rng(hstr(qi));
        var pick = shuffle(L.i.map(function (_, k) { return k; }), r1).slice(0, 5);
        var wrongK = pick[0], wrongDef = pick[1];
        var falseStmt = L.i[wrongK][0] + ": " + L.i[wrongDef][1];
        var trues = pick.slice(1).map(stmt);
        sim.push(mk({ id: qi, kind: "mc", letters: true, tg: BA, title: "Assinale a alternativa INCORRETA.",
          body: "Sobre «" + L.t + "»:", answer: falseStmt, options: [falseStmt].concat(trues),
          label: "Simulado (incorreta): " + L.t, expl: "Incorreta: a definição não corresponde ao conceito. O correto é: " + stmt(wrongK) }));
      }
      for (var m = 0; m < 4; m++) {   // A–E de casos práticos
        var c = C[m], qa = id + ".s" + (10 + m);
        var oth = shuffle(terms.filter(function (t) { return t !== c.term; }), rng(hstr(qa))).slice(0, 4);
        sim.push(mk({ id: qa, kind: "mc", letters: true, tg: BA, title: "Assinale o conceito que se aplica à situação descrita.", body: c.sit,
          answer: c.term, options: [c.term].concat(oth), label: "Simulado (caso): " + c.term, expl: c.term + ": " + c.ex }));
      }
      [4, 5, 1].forEach(function (ci, j) {   // Certo/Errado de casos
        var c2 = C[ci], qc = id + ".s" + (14 + j), r2 = rng(hstr(qc));
        var wrong2 = shuffle(terms.filter(function (t) { return t !== c2.term; }), r2)[0], truth2 = r2() < 0.5;
        sim.push(mk({ id: qc, kind: "mc", fixed: true, tg: BC, title: "Julgue o item a seguir.",
          body: c2.sit + "\n\nO conceito aplicável a essa situação é «" + (truth2 ? c2.term : wrong2) + "».", answer: truth2 ? "Certo" : "Errado",
          options: ["Certo", "Errado"], label: "Simulado (caso): " + c2.term,
          expl: (truth2 ? "Item certo. " : "Item errado: o correto é " + c2.term + ". ") + c2.term + ": " + c2.ex }));
      });
      var ks = shuffle(L.i.map(function (_, k) { return k; }), rng(hstr(id + ".sit"))).slice(0, 3);
      ks.forEach(function (k, j) {   // Certo/Errado de teoria
        var qt = id + ".s" + (17 + j), r3 = rng(hstr(qt));
        var other = shuffle(L.i.map(function (_, x) { return x; }).filter(function (x) { return x !== k; }), r3)[0], truth3 = r3() < 0.5;
        var text = L.i[k][0] + ": " + (truth3 ? L.i[k][1] : L.i[other][1]);
        sim.push(mk({ id: qt, kind: "mc", fixed: true, tg: BC, title: "Julgue o item a seguir.", body: text, answer: truth3 ? "Certo" : "Errado",
          options: ["Certo", "Errado"], label: "Simulado: " + L.i[k][0],
          expl: (truth3 ? "Item certo. " : "Item errado: a definição pertence a outro conceito. ") + stmt(k) }));
      });
    }
    L.sim = shuffle(sim, rng(hstr(id + ".order")));
    L.levels[5] = [{ card: null, qs: L.sim }];
    var seen = {};
    [1, 2, 3, 4, 5].forEach(function (n) {
      L.levels[n].forEach(function (rd) { rd.qs.forEach(function (q) { seen[q.id] = 1; }); });
    });
    L.all = Object.keys(seen).length;
  }

  function normTxt(s) { return String(s).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""); }

  function buildAll(tracks) {
    var qmap = {};
    tracks.forEach(function (tr) {
      tr.lessons.forEach(function (L, li) {
        L.id = tr.id + "." + li;
        L.trackId = tr.id;
        L.index = li;
        var n = L.i.length, G = Math.ceil(n / 4);
        L.rounds = [];
        L.count = 0;
        var clozeRound = L.c.map(function (text) {   // rodada em que a teoria de cada lacuna já foi apresentada
          var ans = parseCloze(text).filter(function (p) { return p.a; }).map(function (p) { return normTxt(p.a[0]); });
          for (var gg = 0; gg < G; gg++) {
            var seenTxt = normTxt(L.i.slice(0, gg * 4 + 4).map(function (it) { return it[0] + " " + it[1]; }).join(" "));
            if (ans.every(function (a) { return seenTxt.indexOf(a.length > 5 ? a.slice(0, a.length - 2) : a) >= 0; })) return gg;
          }
          return G - 1;
        });
        for (var g = 0; g < G; g++) {
          var idxs = [];
          for (var k = g * 4; k < Math.min(n, g * 4 + 4); k++) idxs.push(k);
          var qs = [];
          idxs.forEach(function (k) {
            var it = L.i[k];
            var id1 = L.id + ".a" + k, id2 = L.id + ".b" + k;
            qs.push({
              id: id1, kind: "mc", trackId: tr.id, li: li,
              title: "Qual conceito corresponde à descrição?",
              body: it[1], answer: it[0],
              options: [it[0]].concat(distractors(L, k, 0, id1)),
              label: it[0], expl: it[0] + ": " + it[1]
            });
            qs.push({
              id: id2, kind: "mc", trackId: tr.id, li: li,
              title: "O que significa este conceito?",
              body: it[0], answer: it[1],
              options: [it[1]].concat(distractors(L, k, 1, id2)),
              label: it[0], expl: it[0] + ": " + it[1]
            });
          });
          if (idxs.length >= 2) {
            qs.push({
              id: L.id + ".m" + g, kind: "match", trackId: tr.id, li: li,
              title: "Associe cada conceito à sua descrição",
              pairs: idxs.map(function (k) { return L.i[k]; }),
              label: "Associação · " + L.t,
              expl: idxs.map(function (k) { return L.i[k][0] + ": " + L.i[k][1]; }).join("\n")
            });
          }
          L.c.forEach(function (text, ci) {
            if (clozeRound[ci] !== g) return;
            var parts = parseCloze(text);
            qs.push({
              id: L.id + ".c" + ci, kind: "cloze", trackId: tr.id, li: li,
              title: "Complete a palavra que falta",
              parts: parts,
              label: parts.map(function (p) { return p.s !== undefined ? p.s : "___"; }).join(""),
              expl: parts.map(function (p) { return p.s !== undefined ? p.s : p.a[0]; }).join("")
            });
          });
          L.rounds.push({
            card: { kind: "card", title: L.t, part: g + 1, of: G, items: idxs.map(function (k) { return L.i[k]; }) },
            qs: qs
          });
          qs.forEach(function (q) { qmap[q.id] = q; L.count++; });
        }
        buildLevels(tr, L, li, qmap);
      });
    });
    return qmap;
  }

  /* ---------- repetição espaçada ---------- */
  var DAYS = [0, 1, 2, 4, 8, 16, 32];
  var DAY = 86400000;

  function rec(S, id) {
    return S.q[id] || (S.q[id] = { b: 0, d: 0, w: 0, r: 0 });
  }
  // Registra a primeira tentativa de uma questão.
  // Erro: volta à caixa 0 e fica pendente de imediato.
  // Acerto: sobe de caixa; o intervalo encolhe conforme o histórico de erros (quem mais erra volta mais vezes).
  function record(S, id, ok, now) {
    now = now || Date.now();
    var q = rec(S, id);
    if (ok) {
      q.r++;
      q.b = Math.min(q.b + 1, DAYS.length - 1);
      var f = 1 / (1 + 0.45 * q.w);
      q.d = now + Math.max(DAYS[q.b] * f, 0.04) * DAY;
    } else {
      q.w++;
      q.b = 0;
      q.d = now;
    }
    return q;
  }
  function weight(q, now) {
    var overdue = Math.max(0, (now - q.d) / DAY);
    var w = 1 + 2.5 * q.w - 0.4 * q.b + Math.min(overdue, 10) * 0.5;
    if (q.d > now) w *= 0.15;
    return Math.max(w, 0.05);
  }
  function dueIds(S, qmap, filter, now) {
    now = now || Date.now();
    return Object.keys(S.q).filter(function (id) {
      return qmap[id] && S.q[id].d <= now && (!filter || filter(qmap[id]));
    });
  }
  // Sorteio ponderado sem reposição: o que mais errou tem maior chance e aparece mais vezes.
  function pickReview(S, qmap, filter, n, now, exclude) {
    now = now || Date.now();
    exclude = exclude || {};
    var pool = Object.keys(S.q).filter(function (id) {
      return qmap[id] && !exclude[id] && (!filter || filter(qmap[id]));
    });
    var chosen = [];
    while (chosen.length < n && pool.length) {
      var ws = pool.map(function (id) { return weight(S.q[id], now); });
      var tot = ws.reduce(function (a, b) { return a + b; }, 0);
      var x = Math.random() * tot, i = 0;
      while (i < ws.length - 1 && x > ws[i]) { x -= ws[i]; i++; }
      chosen.push(pool[i]);
      pool.splice(i, 1);
    }
    return chosen.map(function (id) { return qmap[id]; });
  }
  function weakest(S, qmap, filter, n) {
    return Object.keys(S.q)
      .filter(function (id) { return qmap[id] && S.q[id].w > 0 && (!filter || filter(qmap[id])); })
      .sort(function (a, b) { return (S.q[b].w - S.q[b].r * 0.25) - (S.q[a].w - S.q[a].r * 0.25); })
      .slice(0, n)
      .map(function (id) { return { q: qmap[id], s: S.q[id] }; });
  }

  /* ---------- fila de uma lição ---------- */
  // Cada rodada: cartão de teoria no meio das questões, depois as questões embaralhadas.
  // Questões fracas de lições anteriores da mesma trilha entram misturadas (repetição espaçada).
  function lessonQueue(L, S, qmap, level) {
    if (level === 5 && L.sim && L.sim.length) return L.sim.map(function (q) { return { q: q }; });
    var rounds = (L.levels && L.levels[level || 1]) || L.rounds;
    var extras = pickReview(S, qmap, function (q) { return q.trackId === L.trackId && q.li !== L.index; }, 3, Date.now())
      .filter(function (q) { return S.q[q.id].d <= Date.now(); });
    var queue = [];
    rounds.forEach(function (rd, ri) {
      queue.push({ card: rd.card });
      var qs = shuffle(rd.qs);
      if (ri > 0 && extras.length) qs.splice(Math.floor(Math.random() * qs.length), 0, extras.shift());
      qs.forEach(function (q) { queue.push({ q: q }); });
    });
    // sobras (se havia menos rodadas que extras)
    extras.forEach(function (q) { queue.push({ q: q }); });
    return queue;
  }

  function check(q, answer) {
    if (q.kind === "cloze" || q.kind === "write") {
      return q.parts.filter(function (p) { return p.a; }).every(function (p, i) {
        var given = norm(answer[i] || "");
        return p.a.some(function (alt) { return norm(alt) === given; });
      });
    }
    return answer === q.answer;
  }

  /* ---------- provas reais sem gabarito oficial (data/provas.js): entram no mapa de questões e na revisão espaçada ---------- */
  function buildProvas(qmap) {
    return (root.PROVAS || []).map(function (set) {
      var short = set.nome.split(" · ")[0];
      var vars = ((root.PROVAS_VAR || {})[set.id] || []);
      var nOrig = set.itens.length;
      var qs = set.itens.concat(vars).map(function (h, n) {
        var id = "pv." + set.id + "." + n, tg = (n >= nOrig ? "🔀 Variação · " : "📄 ") + short;
        var q;
        if (h[0] === "A") {
          q = { id: id, kind: "mc", letters: true, trackId: h[1], li: -1, tg: tg, title: "Assinale a alternativa correta.", body: h[2],
            answer: h[3], options: [h[3]].concat(h[4]), label: short + ": " + h[2].replace(/\n[\s\S]*/, "").slice(0, 90), expl: h[3] + "\n" + h[5] };
        } else {
          q = { id: id, kind: "mc", fixed: true, trackId: h[1], li: -1, tg: tg, title: "Julgue o item a seguir.", body: h[2],
            answer: h[3] ? "Certo" : "Errado", options: ["Certo", "Errado"], label: short + ": " + h[2].slice(0, 90),
            expl: (h[3] ? "Item certo. " : "Item errado. ") + h[4] };
        }
        qmap[id] = q;
        return q;
      });
      return { id: set.id, nome: set.nome, banca: set.banca, qs: qs, nOrig: nOrig };
    });
  }

  var Engine = {
    buildAll: buildAll, buildProvas: buildProvas, record: record, rec: rec, pickReview: pickReview, dueIds: dueIds,
    weakest: weakest, lessonQueue: lessonQueue, check: check, shuffle: shuffle, norm: norm,
    parseCloze: parseCloze, weight: weight
  };
  if (typeof module !== "undefined" && module.exports) module.exports = Engine;
  else root.Engine = Engine;
})(typeof window !== "undefined" ? window : globalThis);
