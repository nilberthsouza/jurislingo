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
            if (ci % G !== g) return;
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
  function lessonQueue(L, S, qmap) {
    var extras = pickReview(S, qmap, function (q) { return q.trackId === L.trackId && q.li !== L.index; }, 3, Date.now())
      .filter(function (q) { return S.q[q.id].d <= Date.now(); });
    var queue = [];
    L.rounds.forEach(function (rd, ri) {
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
    if (q.kind === "cloze") {
      return q.parts.filter(function (p) { return p.a; }).every(function (p, i) {
        var given = norm(answer[i] || "");
        return p.a.some(function (alt) { return norm(alt) === given; });
      });
    }
    return answer === q.answer;
  }

  var Engine = {
    buildAll: buildAll, record: record, rec: rec, pickReview: pickReview, dueIds: dueIds,
    weakest: weakest, lessonQueue: lessonQueue, check: check, shuffle: shuffle, norm: norm,
    parseCloze: parseCloze, weight: weight
  };
  if (typeof module !== "undefined" && module.exports) module.exports = Engine;
  else root.Engine = Engine;
})(typeof window !== "undefined" ? window : globalThis);
