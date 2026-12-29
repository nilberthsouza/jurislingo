(function () {
  "use strict";
  var E = window.Engine, TR = window.TRACKS;
  var qmap = E.buildAll(TR);
  var KEY = "jurislingo.v1";
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  };

  /* ---------- estado salvo no navegador ---------- */
  function load() {
    try { var s = JSON.parse(localStorage.getItem(KEY)); if (s && s.q) return s; } catch (e) {}
    return { xp: 0, streak: 0, last: "", lessons: {}, q: {}, unlock: false, track: TR[0].id };
  }
  var S = load();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  function today(d) {
    d = d || new Date();
    return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2);
  }
  function touchStreak() {
    var t = today();
    if (S.last === t) return;
    var y = new Date(); y.setDate(y.getDate() - 1);
    S.streak = S.last === today(y) ? S.streak + 1 : 1;
    S.last = t;
  }
  function liveStreak() {
    if (!S.last) return 0;
    var y = new Date(); y.setDate(y.getDate() - 1);
    return (S.last === today() || S.last === today(y)) ? S.streak : 0;
  }

  function track() { return TR.filter(function (t) { return t.id === S.track; })[0] || TR[0]; }
  function setColor(c) { document.documentElement.style.setProperty("--c", c); }
  var LV = {
    1: { name: "Fundamentos", ico: "📘" },
    2: { name: "Casos práticos", ico: "🎯" },
    3: { name: "Escrita + casos", ico: "✍️" },
    4: { name: "Maestria", ico: "👑" },
    5: { name: "Simulado", ico: "📝" }
  };
  var PASS = 0.7; // nota mínima do simulado para a estrela roxa
  function runsOf(id) {
    var r = S.lessons[id];
    if (!r) return 0;
    return r.runs !== undefined ? r.runs : (r.done ? 1 : 0);
  }
  function isDone(id) { return runsOf(id) >= 1; }
  function nextLevel(id) { return Math.min(5, runsOf(id) + 1); }
  function unlocked(tr, li) { return S.unlock || li === 0 || isDone(tr.id + "." + (li - 1)); }

  /* ---------- tela inicial ---------- */
  function renderHome() {
    var tr = track();
    setColor(tr.color);
    $("streak").textContent = "🔥 " + liveStreak();
    $("xp").textContent = "⭐ " + S.xp;

    $("tabs").innerHTML = TR.map(function (t) {
      return '<button class="tab' + (t.id === tr.id ? " on" : "") + '" data-t="' + t.id + '" style="--c:' + t.color + '">' +
        '<span class="ic">' + t.icon + "</span>" + esc(t.short) + "</button>";
    }).join("");

    var doneN = tr.lessons.filter(function (L) { return isDone(L.id); }).length;
    var mastered = Object.keys(S.q).filter(function (id) { return qmap[id] && qmap[id].trackId === tr.id && S.q[id].b >= 4; }).length;
    var totalQ = tr.lessons.reduce(function (a, L) { return a + (L.all || L.count); }, 0);
    $("hero").innerHTML = "<h1>" + tr.icon + " " + esc(tr.name) + "</h1>" +
      "<p>" + tr.lessons.length + " lições · " + totalQ + " questões</p>" +
      '<div class="meter"><i style="width:' + (doneN / tr.lessons.length * 100) + '%"></i></div>' +
      "<small>" + doneN + " de " + tr.lessons.length + " lições concluídas · " + mastered + " questões dominadas</small>" +
      '<small class="legend">Repita as lições para subir de nível: 2ª vez 🎯 casos práticos (nó dourado) · 3ª vez ✍️ escrita + casos (★ azul) · 4ª vez 👑 maestria (★ dourada) · 5ª vez 📝 simulado de 20 questões A–E e Certo/Errado (★ roxa, nota mínima 70%)</small>';

    var now = Date.now();
    var fT = function (q) { return q.trackId === tr.id; };
    var dueT = E.dueIds(S, qmap, fT, now).length;
    var seenT = Object.keys(S.q).filter(function (id) { return qmap[id] && fT(qmap[id]); }).length;
    var dueAll = E.dueIds(S, qmap, null, now).length;
    var weak = E.weakest(S, qmap, fT, 5);
    var html = "<h2>🔁 Revisão inteligente</h2>";
    if (!seenT) {
      html += "<p>Complete uma lição para ativar a revisão. As questões que você mais errar voltam com mais frequência.</p>";
    } else {
      html += "<p>" + dueT + " pendente" + (dueT === 1 ? "" : "s") + " em " + esc(tr.short) + ". O que você mais erra é sorteado com prioridade e volta em intervalos menores.</p>" +
        '<div class="btns"><button class="main" id="revTrack">Revisar ' + esc(tr.short) + "</button>" +
        '<button class="sec" id="revAll">Todas as trilhas (' + dueAll + ")</button></div>";
    }
    if (weak.length) {
      html += '<div class="weak-title">Seus pontos fracos</div><ul class="weak">' + weak.map(function (w) {
        return "<li><span>" + esc(w.q.label) + "</span><b>" + w.s.w + " erro" + (w.s.w === 1 ? "" : "s") + "</b></li>";
      }).join("") + "</ul>";
    }
    $("review").innerHTML = html;

    var offs = [0, 1, 2, 1, 0, -1, -2, -1], firstCur = -1;
    tr.lessons.forEach(function (L, i) { if (firstCur < 0 && unlocked(tr, i) && !isDone(L.id)) firstCur = i; });
    $("path").innerHTML = tr.lessons.map(function (L, i) {
      var off = offs[i % offs.length], open = unlocked(tr, i), rec = S.lessons[L.id], runs = runsOf(L.id);
      var cls = "node" + (open ? "" : " locked") + (i === firstCur ? " current" : "") + (runs >= 2 ? " r" + runs : "");
      var best = rec && rec.sim ? Math.round(rec.sim * 100) : 0;
      var stars = runs >= 1 && runs <= 2 ? '<span class="stars">' + "★".repeat((rec && rec.stars) || 1) + "</span>" : "";
      var side = off >= 0 ? "left" : "right";
      var glyph = !open ? "🔒" : runs >= 3 ? "★" : runs >= 1 ? "✓" : i + 1;
      var next = runs >= 5 ? "🟣 Simulado aprovado · melhor " + best + "%" : runs === 4 ? "Próximo: 📝 Simulado (20 questões)" : runs >= 1 ? "Próximo: " + LV[nextLevel(L.id)].ico + " " + LV[nextLevel(L.id)].name : L.count + " questões";
      return '<div class="node-wrap ' + side + '" style="transform:translateX(' + (off * 26) + 'px)">' +
        '<button class="' + cls + '" data-l="' + i + '" ' + (open ? "" : 'aria-disabled="true"') + ' aria-label="Lição ' + (i + 1) + ": " + esc(L.t) + '">' +
        glyph + stars + "</button>" +
        '<div class="node-label">' + esc(L.t) + "<small>" + next + "</small></div></div>";
    }).join("");
  }

  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-t]");
    if (t && $("tabs").contains(t)) { S.track = t.dataset.t; save(); renderHome(); return; }
    var n = e.target.closest(".node");
    if (n && $("path").contains(n)) {
      var tr = track(), li = +n.dataset.l;
      if (!unlocked(tr, li)) return;
      startLesson(tr, tr.lessons[li]);
      return;
    }
    if (e.target.id === "revTrack") startReview(track());
    if (e.target.id === "revAll") startReview(null);
  });

  /* ---------- sessão (lição ou revisão) ---------- */
  var ss = null, ctx = null;

  function startLesson(tr, L) {
    var level = nextLevel(L.id);
    var queue = E.lessonQueue(L, S, qmap, level);
    begin({ mode: "lesson", tr: tr, L: L, queue: queue, color: tr.color, level: level });
  }
  function startReview(tr) {
    var f = tr ? function (q) { return q.trackId === tr.id; } : null;
    var qs = E.pickReview(S, qmap, f, 15, Date.now());
    if (!qs.length) return;
    begin({ mode: "review", tr: tr, queue: qs.map(function (q) { return { q: q }; }), color: tr ? tr.color : "#e8590c" });
  }
  function begin(o) {
    var ids = {};
    o.queue.forEach(function (it) { if (it.q) ids[it.q.id] = 1; });
    ss = { mode: o.mode, tr: o.tr, L: o.L, level: o.level || 1, sim: o.mode === "lesson" && o.level === 5, results: [], queue: o.queue, total: Object.keys(ids).length,
      resolved: 0, firstOk: 0, xp: 0, errors: 0, item: null };
    setColor(o.color);
    $("player").hidden = false;
    document.body.style.overflow = "hidden";
    nextItem();
  }
  function closePlayer() {
    $("player").hidden = true;
    document.body.style.overflow = "";
    ss = null; ctx = null;
    renderHome();
  }
  $("pClose").onclick = function () {
    if (ss && ss.queue.length === 0 && !ss.item) return closePlayer();
    if (confirm("Sair da sessão? O progresso desta lição será perdido (os erros e acertos já ficam registrados).")) closePlayer();
  };

  function setFoot(cls, fb, label, disabled) {
    var f = $("pFoot");
    f.className = "pfoot" + (cls ? " " + cls : "");
    $("pFb").innerHTML = fb || "";
    $("pMain").textContent = label;
    $("pMain").disabled = !!disabled;
  }
  function progress() {
    $("pBar").style.width = (ss.total ? ss.resolved / ss.total * 100 : 0) + "%";
    $("pCount").textContent = ss.resolved + "/" + ss.total;
  }

  function nextItem() {
    progress();
    if (!ss.queue.length) return finish();
    var it = ss.queue.shift();
    ss.item = it;
    $("pSkip").hidden = true;
    $("pBody").scrollTop = 0;
    if (it.card) return showCard(it.card);
    showQuestion(it);
  }

  function showCard(c) {
    ctx = { phase: "card" };
    $("pBody").innerHTML = '<span class="tag">' + (c.level === 2 ? "🎯 Exemplos" : "📖 Teoria") + " · parte " + c.part + "/" + c.of + (ss && ss.mode === "lesson" && ss.level > 1 ? " · Nível " + ss.level + " " + LV[ss.level].ico : "") + "</span><h2>" + esc(c.title) + "</h2>" +
      '<div class="theory"><dl>' + c.items.map(function (p) {
        return "<dt>" + esc(p[0]) + "</dt><dd>" + esc(p[1]) + "</dd>";
      }).join("") + "</dl></div>" +
      '<p class="hint">' + (c.level === 2 ? "Veja como cada conceito aparece na prática: as próximas questões são casos." : "Leia com atenção: as próximas questões cobram estes conceitos.") + "</p>";
    setFoot("", "", "Entendi", false);
  }

  function showQuestion(it) {
    var q = it.q;
    var isRev = ss.mode === "review" || (ss.L && q.li !== ss.L.index) || it.retry;
    var tag = ss.mode === "review" ? "Revisão" : (it.retry ? "Tente de novo" : (ss.L && q.li !== ss.L.index ? "Revisão" : ""));
    var head = tag ? '<span class="tag rev">🔁 ' + tag + "</span>" : (q.tg ? '<span class="tag">' + q.tg + "</span>" : "");
    if (ss.sim) head = '<span class="tag">' + q.tg + " · " + (ss.resolved + 1) + "/" + ss.total + "</span>";
    ctx = { phase: "answer", sel: null };

    if (q.kind === "mc") {
      var opts = q.fixed ? q.options.slice() : E.shuffle(q.options);
      ctx.opts = opts;
      $("pBody").innerHTML = head + "<h2>" + esc(q.title) + '</h2><div class="prompt">' + esc(q.body) + '</div><div class="opts">' +
        opts.map(function (o, i) {
          return '<button class="opt" data-i="' + i + '"><span class="k">' + (q.letters ? "ABCDE".charAt(i) : i + 1) + "</span><span>" + esc(o) + "</span></button>";
        }).join("") + "</div>";
      setFoot("", "", ss.sim ? "Responder" : "Verificar", true);
      var btns = $("pBody").querySelectorAll(".opt");
      btns.forEach(function (b) {
        b.onclick = function () { selectOpt(+b.dataset.i); };
      });
    } else if (q.kind === "cloze" || q.kind === "write") {
      var n = 0;
      var h = q.parts.map(function (p) {
        if (p.s !== undefined) return esc(p.s);
        var w = Math.max(6, Math.ceil(p.a[0].length * 1.15) + 2);
        return '<input type="text" data-n="' + (n++) + '" style="width:' + w + 'ch" autocomplete="off" autocapitalize="none" spellcheck="false" aria-label="lacuna ' + n + '">';
      }).join("");
      $("pBody").innerHTML = q.kind === "write"
        ? head + "<h2>" + esc(q.title) + '</h2><div class="prompt">' + esc(q.body) + '</div><div class="prompt cloze writeline">' + h + "</div>" +
          '<p class="hint">' + esc(q.hint) + ". Acentos e maiúsculas não importam.</p>"
        : head + "<h2>" + esc(q.title) + '</h2><div class="prompt cloze">' + h + "</div>" +
          '<p class="hint">Digite o termo exato. Acentos e maiúsculas não importam.</p>';
      setFoot("", "", "Verificar", true);
      $("pSkip").hidden = false;
      var inputs = $("pBody").querySelectorAll("input");
      ctx.inputs = inputs;
      inputs.forEach(function (inp, i) {
        inp.addEventListener("input", function () {
          var all = Array.prototype.every.call(inputs, function (x) { return x.value.trim(); });
          $("pMain").disabled = !all;
        });
        inp.addEventListener("keydown", function (ev) {
          if (ev.key === "Enter") {
            ev.preventDefault(); ev.stopPropagation();
            if (i < inputs.length - 1) inputs[i + 1].focus();
            else if (!$("pMain").disabled) $("pMain").click();
          }
        });
      });
      if (inputs[0]) inputs[0].focus();
    } else if (q.kind === "match") {
      showMatch(q, head);
    }
  }

  function selectOpt(i) {
    if (!ctx || ctx.phase !== "answer" || !ctx.opts) return;
    ctx.sel = ctx.opts[i];
    $("pBody").querySelectorAll(".opt").forEach(function (b) { b.classList.toggle("sel", +b.dataset.i === i); });
    $("pMain").disabled = false;
  }

  function showMatch(q, head) {
    var left = E.shuffle(q.pairs.map(function (p, i) { return { i: i, t: p[0] }; }));
    var right = E.shuffle(q.pairs.map(function (p, i) { return { i: i, t: p[1] }; }));
    $("pBody").innerHTML = head + "<h2>" + esc(q.title) + '</h2><div class="cards-wrap"><div class="mcol" id="mL">' +
      left.map(function (x) { return '<button class="mbtn" data-i="' + x.i + '">' + esc(x.t) + "</button>"; }).join("") +
      '</div><div class="mcol" id="mR">' +
      right.map(function (x) { return '<button class="mbtn" data-i="' + x.i + '">' + esc(x.t) + "</button>"; }).join("") +
      '</div></div><p class="hint">Toque em um conceito e depois na descrição correspondente.</p>';
    setFoot("", "", "Associe todos os pares", true);
    var sel = null, matched = 0, mistakes = 0;
    ctx.matchLive = true;
    var L = $("mL"), R = $("mR");
    L.onclick = function (e) {
      var b = e.target.closest(".mbtn"); if (!b || b.classList.contains("done") || ctx.phase !== "answer") return;
      L.querySelectorAll(".mbtn").forEach(function (x) { x.classList.remove("sel"); });
      b.classList.add("sel"); sel = b;
    };
    R.onclick = function (e) {
      var b = e.target.closest(".mbtn"); if (!b || b.classList.contains("done") || !sel || ctx.phase !== "answer") return;
      if (b.dataset.i === sel.dataset.i) {
        b.classList.add("done"); sel.classList.add("done"); sel.classList.remove("sel"); sel = null; matched++;
        if (matched === q.pairs.length) grade(mistakes === 0);
      } else {
        mistakes++;
        b.classList.add("err"); sel.classList.add("err");
        var a = b, c = sel;
        setTimeout(function () { a.classList.remove("err"); c.classList.remove("err"); c.classList.remove("sel"); }, 450);
        sel = null;
      }
    };
  }

  $("pSkip").onclick = function () {
    if (!ctx || ctx.phase !== "answer" || !ss.item.q || (ss.item.q.kind !== "cloze" && ss.item.q.kind !== "write")) return;
    Array.prototype.forEach.call(ctx.inputs, function (i) { i.value = ""; });
    verify(true);
  };

  function verify(skipped) {
    var q = ss.item.q, ok;
    if (q.kind === "mc") {
      ok = E.check(q, ctx.sel);
      if (!ss.sim) $("pBody").querySelectorAll(".opt").forEach(function (b) {
        var o = ctx.opts[+b.dataset.i];
        b.disabled = true;
        if (o === q.answer) b.classList.add("ok");
        else if (o === ctx.sel) b.classList.add("bad");
        b.classList.remove("sel");
      });
    } else {
      var vals = Array.prototype.map.call(ctx.inputs, function (i) { return i.value; });
      ok = !skipped && E.check(q, vals);
      var blanks = q.parts.filter(function (p) { return p.a; });
      Array.prototype.forEach.call(ctx.inputs, function (inp, i) {
        var good = !skipped && blanks[i].a.some(function (a) { return E.norm(a) === E.norm(inp.value); });
        inp.readOnly = true;
        inp.classList.add(good ? "ok" : "bad");
        if (!good) inp.value = blanks[i].a[0];
      });
    }
    grade(ok);
  }

  function grade(ok) {
    var it = ss.item, q = it.q, first = !it.retry;
    ctx.phase = "feedback";
    $("pSkip").hidden = true;
    if (ss.sim) {   // simulado: sem gabarito imediato; o resultado vem no final
      E.record(S, q.id, ok);
      ss.results.push({ q: q, ok: ok, given: ctx.sel });
      if (ok) ss.firstOk++; else ss.errors++;
      ss.resolved++;
      save();
      return nextItem();
    }
    if (first) {
      E.record(S, q.id, ok);
      if (ok) { ss.firstOk++; ss.xp += 10; } else ss.errors++;
    }
    if (ok) ss.resolved++; else ss.queue.push({ q: q, retry: true });
    progress();
    save();
    var fb = ok
      ? '<b class="t">✔ Correto!' + (first ? " +10 XP" : "") + "</b>" + (q.kind === "match" ? "" : esc(q.expl))
      : '<b class="t">✘ Não foi dessa vez</b>' + (q.kind === "cloze" || q.kind === "write" ? "Resposta: " : "Revise: ") + esc(q.expl) +
        '\n<small>Esta questão voltará ao final da sessão e entrará com prioridade nas próximas revisões.</small>';
    if (ok && q.kind === "match") fb = '<b class="t">✔ Tudo associado!' + (first ? " +10 XP" : "") + "</b>";
    setFoot(ok ? "ok" : "bad", fb, "Continuar", false);
  }

  $("pMain").onclick = function () {
    if (!ss || !ctx) return;
    if (ctx.phase === "card" || ctx.phase === "feedback") return nextItem();
    if (ctx.phase === "answer") {
      var q = ss.item.q;
      if (q.kind === "match") return;
      verify(false);
    }
  };

  document.addEventListener("keydown", function (e) {
    if ($("player").hidden || !ctx) return;
    var tag = e.target && e.target.tagName;
    if (tag === "INPUT") return;
    if (e.key === "Enter") {
      if (tag === "BUTTON" && e.target.id === "pMain") return; // o próprio botão já dispara o clique
      if (!$("pMain").disabled) { e.preventDefault(); $("pMain").click(); }
    } else if (/^[1-9]$/.test(e.key) && ctx.phase === "answer" && ctx.opts) {
      if (+e.key <= ctx.opts.length) selectOpt(+e.key - 1);
    } else if (/^[a-eA-E]$/.test(e.key) && ctx.phase === "answer" && ctx.opts && ss.item && ss.item.q && ss.item.q.letters) {
      selectOpt("abcde".indexOf(e.key.toLowerCase()));
    }
  });

  /* ---------- fim da sessão ---------- */
  function finishSim() {
    var acc = ss.total ? ss.firstOk / ss.total : 0;
    var approved = acc >= PASS;
    var prev = S.lessons[ss.L.id] || {};
    var runs = runsOf(ss.L.id);
    var newRuns = approved ? 5 : runs;
    ss.xp = ss.firstOk * 5 + (approved ? 60 : 10);
    S.xp += ss.xp;
    S.lessons[ss.L.id] = { done: true, runs: newRuns, acc: prev.acc || 0, stars: prev.stars || 1, sim: Math.max(prev.sim || 0, acc) };
    touchStreak();
    save();
    ss.item = null;
    $("pBar").style.width = "100%";
    var wrong = ss.results.filter(function (r) { return !r.ok; });
    var list = wrong.map(function (r) {
      var q = r.q, ans = q.letters ? "ABCDE".charAt(q.options.indexOf(q.answer)) + ") " + q.answer : q.answer;
      return '<li><div class="qs">' + esc(q.body) + '</div><div class="ga"><b>Gabarito:</b> ' + esc(ans) + '</div><div class="ex">' + esc(q.expl) + "</div></li>";
    }).join("");
    $("pBody").innerHTML = '<div class="end"><div class="big">' + (approved ? "🟣" : "📝") + "</div><h2>" + (approved ? "Simulado aprovado!" : "Simulado concluído") + "</h2>" +
      "<p>" + (approved ? "Estrela roxa conquistada nesta lição. Parabéns!" : "Nota mínima para a estrela roxa: " + Math.round(PASS * 100) + "%. Estude o gabarito e tente de novo.") + "</p>" +
      '<div class="grid"><div><b>' + ss.firstOk + "/" + ss.total + "</b><span>Acertos</span></div>" +
      "<div><b>" + Math.round(acc * 100) + "%</b><span>Nota</span></div>" +
      "<div><b>+" + ss.xp + "</b><span>XP</span></div></div>" +
      (wrong.length ? '<h3 class="gab">Gabarito comentado das questões erradas</h3><ol class="gabl">' + list + "</ol>" : '<p class="lvmsg lv5">Gabaritou! Nenhuma questão errada.</p>') + "</div>";
    ctx = { phase: "end" };
    setFoot("", "", "Concluir", false);
    $("pMain").onclick = function () { $("pMain").onclick = mainHandler; closePlayer(); };
    $("pCount").textContent = "";
  }

  function finish() {
    if (ss.sim) return finishSim();
    var acc = ss.total ? ss.firstOk / ss.total : 1;
    var stars = acc >= 0.9 ? 3 : acc >= 0.7 ? 2 : 1;
    var bonus = ss.mode === "lesson" ? 20 + (ss.level - 1) * 10 : 10;
    var newRuns = 0;
    ss.xp += bonus;
    S.xp += ss.xp;
    if (ss.mode === "lesson") {
      var prev = S.lessons[ss.L.id] || {};
      newRuns = Math.max(runsOf(ss.L.id), Math.min(4, runsOf(ss.L.id) + 1));
      S.lessons[ss.L.id] = { done: true, runs: newRuns, acc: Math.max(prev.acc || 0, acc), stars: Math.max(prev.stars || 0, stars) };
    }
    touchStreak();
    save();
    ss.item = null;
    $("pBar").style.width = "100%";
    var emoji = acc >= 0.9 ? "🏆" : acc >= 0.7 ? "🎉" : "💪";
    var msg = acc >= 0.9 ? "Excelente! Domínio sólido."
      : acc >= 0.7 ? "Muito bem! Os erros entram na revisão."
      : "Faz parte: o que você errou voltará em breve para fixar.";
    $("pBody").innerHTML = '<div class="end"><div class="big">' + emoji + "</div><h2>" +
      (ss.mode === "lesson" ? "Lição concluída!" : "Revisão concluída!") + "</h2><p>" + msg + "</p>" +
      '<div class="grid"><div><b>' + Math.round(acc * 100) + "%</b><span>Precisão</span></div>" +
      "<div><b>+" + ss.xp + "</b><span>XP</span></div>" +
      "<div><b>" + ss.errors + "</b><span>Erros</span></div></div>" +
      (ss.mode === "lesson" ? '<div style="font-size:32px;color:#f59f00">' + "★".repeat(stars) + "☆".repeat(3 - stars) + "</div>" + levelMsg(newRuns) : "") + "</div>";
    ctx = { phase: "end" };
    setFoot("", "", "Concluir", false);
    $("pMain").onclick = function () {
      $("pMain").onclick = mainHandler;
      closePlayer();
    };
    $("pCount").textContent = "";
  }
  function levelMsg(r) {
    var m = {
      1: "Nível 1 concluído. Volte a esta lição para o nível 2: 🎯 casos práticos.",
      2: "🥇 Nível 2 concluído: o nó ficou dourado! Próximo: ✍️ escrita + casos.",
      3: "⭐ Estrela azul conquistada! Próximo: 👑 maestria, para a estrela dourada.",
      4: "🌟 Estrela dourada! Agora encare o 📝 simulado de 20 questões para ganhar a estrela roxa."
    }[r];
    return m ? '<p class="lvmsg lv' + r + '">' + m + "</p>" : "";
  }
  var mainHandler = $("pMain").onclick;

  /* ---------- menu ---------- */
  $("menuBtn").onclick = function () { $("optUnlock").checked = !!S.unlock; $("menu").showModal(); };
  $("optClose").onclick = function () { $("menu").close(); };
  $("optUnlock").onchange = function (e) { S.unlock = e.target.checked; save(); renderHome(); };
  $("optReset").onclick = function () {
    if (confirm("Apagar todo o progresso, XP e histórico de revisão deste navegador?")) {
      localStorage.removeItem(KEY); S = load(); $("menu").close(); renderHome();
    }
  };

  renderHome();
})();
