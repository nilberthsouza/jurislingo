(function () {
  "use strict";
  var E = window.Engine, TR = window.TRACKS;
  var qmap = E.buildAll(TR);
  var PV = E.buildProvas(qmap);   // provas reais sem gabarito oficial (data/provas.js)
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

  /* ---------- ícones (SVG) ---------- */
  var IC = {
    flame: '<path fill="currentColor" d="M12.5 2c.6 3.4 4.5 5.6 4.5 10a5 5 0 0 1-10 0c0-1.7.7-3 1.6-4 .1 1.3.9 2.2 1.9 2.4C9.6 7.5 10.8 4.2 12.5 2z"/>',
    star: '<path fill="currentColor" d="M12 2.5l2.9 6.2 6.8.8-5 4.7 1.4 6.7L12 17.5 5.9 20.9l1.4-6.7-5-4.7 6.8-.8z"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>',
    lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>',
    adm: '<path d="M3 9.5L12 4l9 5.5M5.5 10v8M10 10v8M14 10v8M18.5 10v8M3 20.5h18" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
    con: '<path d="M6 3.5h10.5A2.5 2.5 0 0 1 19 6v13.5H8.5A2.5 2.5 0 0 1 6 17V3.5zM6 17a2.5 2.5 0 0 0 2.5 2.5M9.5 8h6M9.5 11.5h6" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
    pen: '<path d="M12 3.5v17M6.5 20.5h11M5 7h14M5 7l-3 7a3.4 3.4 0 0 0 6 0L5 7zM19 7l-3 7a3.4 3.4 0 0 0 6 0l-3-7z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>',
    ppe: '<path d="M13.5 4.5l6 6M11 7l6 6-3.5 3.5-6-6L11 7zM9 13l-6 6M3.5 20.5h8" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
    play: '<path d="M8 5.5v13l11-6.5z" fill="currentColor"/>'
  };
  function ic(name) { return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">' + IC[name] + "</svg>"; }
  var LVC = { 1: null, 2: "#f59f00", 3: "#339af0", 4: "#fcc419", 5: "#845ef7" };
  var LVD = {
    1: "Teoria em cartões, múltipla escolha, associação e lacunas.",
    2: "Casos práticos: identifique o conceito na situação, julgue certo ou errado e associe casos a conceitos.",
    3: "Questões normais, casos práticos e muitas questões de escrever e completar.",
    4: "Maestria: escreva os conceitos, resolva casos e complete lacunas, quase sem alternativas.",
    5: "Simulado de 20 questões (A–E e Certo/Errado) no estilo de bancas difíceis. Sem gabarito na hora; nota mínima de 70% para a estrela roxa."
  };

  /* ---------- tela inicial ---------- */
  function renderHome() {
    var tr = track();
    setColor(tr.color);
    $("streak").innerHTML = ic("flame") + "<span>" + liveStreak() + "</span>";
    $("xp").innerHTML = ic("star") + "<span>" + S.xp + "</span>";

    $("tabs").innerHTML = TR.map(function (t) {
      var d = t.lessons.filter(function (L) { return isDone(L.id); }).length;
      return '<button class="tab' + (t.id === tr.id ? " on" : "") + '" data-t="' + t.id + '" style="--c:' + t.color + '">' +
        ic(t.id) + "<span>" + esc(t.short) + "</span><small>" + d + "/" + t.lessons.length + "</small></button>";
    }).join("");

    var now = Date.now();
    var fT = function (q) { return q.trackId === tr.id; };
    var dueT = E.dueIds(S, qmap, fT, now).length;
    var seenT = Object.keys(S.q).filter(function (id) { return qmap[id] && fT(qmap[id]); }).length;
    var dueAll = E.dueIds(S, qmap, null, now).length;
    var weak = E.weakest(S, qmap, fT, 5);

    var doneN = tr.lessons.filter(function (L) { return isDone(L.id); }).length;
    var mastered = Object.keys(S.q).filter(function (id) { return qmap[id] && qmap[id].trackId === tr.id && S.q[id].b >= 4; }).length;
    var totalQ = tr.lessons.reduce(function (a, L) { return a + (L.all || L.count); }, 0);
    var pct = Math.round(doneN / tr.lessons.length * 100), C = 2 * Math.PI * 33;
    $("hero").innerHTML =
      '<div class="hero-main"><div><span class="kicker">Trilha de estudo</span><h1>' + esc(tr.name) + "</h1><p>" +
      tr.lessons.length + " lições · " + totalQ + " questões</p></div>" +
      '<div class="ring"><svg viewBox="0 0 80 80"><circle class="bg" cx="40" cy="40" r="33"/><circle class="fg" cx="40" cy="40" r="33" stroke-dasharray="' + C.toFixed(1) +
      '" stroke-dashoffset="' + (C * (1 - pct / 100)).toFixed(1) + '"/></svg><b>' + pct + "%</b></div></div>" +
      '<div class="hero-stats"><div><b>' + doneN + "/" + tr.lessons.length + "</b><span>lições concluídas</span></div>" +
      '<div class="stat-btn" data-dom="1" role="button" tabindex="0" title="Ver as questões dominadas"><b>' + mastered + "</b><span>questões dominadas ›</span></div>" +
      "<div><b>" + dueT + "</b><span>para revisar</span></div></div>" +
      '<div class="legend" title="Cada vez que você conclui uma lição, ela sobe de nível"><span><i class="dot"></i>1 Fundamentos</span><span><i class="dot l2"></i>2 Casos</span>' +
      '<span><i class="dot l3"></i>3 Escrita</span><span><i class="dot l4"></i>4 Maestria</span><span><i class="dot l5"></i>5 Simulado</span></div>';

    var html = '<div class="review-head"><h2>Revisão inteligente</h2><span class="due' + (dueT ? "" : " zero") + '">' + dueT + "</span></div>";
    if (!seenT) {
      html += "<p>Conclua uma lição para ativar a revisão. As questões que você mais errar voltam com mais frequência.</p>";
    } else {
      html += "<p>" + (dueT ? dueT + (dueT === 1 ? " questão pendente" : " questões pendentes") + " em " + esc(tr.short) + ". O que você mais erra é sorteado primeiro e volta em intervalos menores."
        : "Nada pendente em " + esc(tr.short) + ". Você pode revisar mesmo assim.") + "</p>" +
        '<div class="btns"><button class="main" id="revTrack">Revisar ' + esc(tr.short) + "</button>" +
        '<button class="sec" id="revAll">Todas (' + dueAll + ")</button></div>";
    }
    if (weak.length) {
      html += '<details class="weak"' + (window.innerWidth >= 980 ? " open" : "") + "><summary>Seus pontos fracos (" + weak.length + ")</summary><ul>" + weak.map(function (w) {
        return "<li><span>" + esc(w.q.label) + "</span><b>" + w.s.w + " erro" + (w.s.w === 1 ? "" : "s") + "</b></li>";
      }).join("") + "</ul></details>";
    }
    $("review").innerHTML = html;
    renderProvas();

    var offs = [0, 1, 2, 1, 0, -1, -2, -1], firstCur = -1;
    tr.lessons.forEach(function (L, i) { if (firstCur < 0 && unlocked(tr, i) && !isDone(L.id)) firstCur = i; });
    $("path").innerHTML = '<svg class="pathsvg" id="pathsvg"></svg>' + tr.lessons.map(function (L, i) {
      var off = offs[i % offs.length], open = unlocked(tr, i), rec = S.lessons[L.id], runs = runsOf(L.id);
      var cls = "node" + (open ? "" : " locked") + (i === firstCur ? " current" : "") + (runs >= 2 ? " r" + runs : "");
      var best = rec && rec.sim ? Math.round(rec.sim * 100) : 0;
      var nst = rec && rec.stars ? rec.stars : 1;
      var stars = runs >= 1 && runs <= 2 ? '<span class="stars">' + (ic("star")).repeat(nst) + "</span>" : "";
      var side = off >= 0 ? "left" : "right";
      var glyph = !open ? ic("lock") : runs >= 3 ? ic("star") : runs >= 1 ? ic("check") : '<span class="num">' + (i + 1) + "</span>";
      var next = runs >= 5 ? "Simulado aprovado · melhor " + best + "%" : runs === 4 ? "Próximo: Simulado (20 questões)" : runs >= 1 ? "Próximo: " + LV[nextLevel(L.id)].name : L.count + " questões";
      var pips = "";
      for (var k = 1; k <= 5; k++) pips += '<i class="pip' + (runs >= k ? " on l" + k : "") + '"></i>';
      return '<div class="node-wrap ' + side + '" style="transform:translateX(' + (off * 18) + 'px)">' +
        '<button class="' + cls + '" data-l="' + i + '" ' + (open ? "" : 'aria-disabled="true"') + ' aria-label="Lição ' + (i + 1) + ": " + esc(L.t) + '">' + glyph + stars + "</button>" +
        '<div class="node-label">' + esc(L.t) + "<small>" + next + '</small><div class="pips" aria-hidden="true">' + pips + "</div></div></div>";
    }).join("");
    requestAnimationFrame(drawPath);
  }

  // Linha curva que liga os nós da trilha: sólida onde a lição já foi concluída, pontilhada no resto.
  function drawPath() {
    var box = $("path"), svg = $("pathsvg");
    if (!box || !svg) return;
    var nodes = box.querySelectorAll(".node");
    if (nodes.length < 2) return;
    var r0 = box.getBoundingClientRect(), pts = [];
    nodes.forEach(function (n) {
      var r = n.getBoundingClientRect();
      pts.push({ x: r.left - r0.left + r.width / 2, y: r.top - r0.top + r.height / 2, done: n.querySelector(".ic") && !n.classList.contains("locked") && /check|M12 2.5l2.9/.test(n.innerHTML) });
    });
    var tr = track(), d = "";
    for (var i = 0; i < pts.length - 1; i++) {
      var a = pts[i], b = pts[i + 1], my = (a.y + b.y) / 2;
      var done = isDone(tr.id + "." + i);
      d += '<path class="' + (done ? "done" : "todo") + '" d="M' + a.x.toFixed(1) + " " + a.y.toFixed(1) + " C" + a.x.toFixed(1) + " " + my.toFixed(1) + " " + b.x.toFixed(1) + " " + my.toFixed(1) + " " + b.x.toFixed(1) + " " + b.y.toFixed(1) + '"/>';
    }
    svg.setAttribute("viewBox", "0 0 " + r0.width + " " + r0.height);
    svg.innerHTML = d;
  }
  var rsT;
  window.addEventListener("resize", function () { clearTimeout(rsT); rsT = setTimeout(drawPath, 120); });

  /* ---------- ficha da lição ---------- */
  function openSheet(tr, li) {
    var L = tr.lessons[li], runs = runsOf(L.id), lv = nextLevel(L.id), col = LVC[lv] || tr.color, rec = S.lessons[L.id] || {};
    var n = L.levels && L.levels[lv] ? L.levels[lv].reduce(function (a, r) { return a + r.qs.length; }, 0) : L.count;
    var steps = [1, 2, 3, 4, 5].map(function (k) {
      return '<div class="' + (runs >= k ? "on" : k === lv ? "cur" : "") + '" style="--lc2:' + (LVC[k] || tr.color) + '"><i></i>' + LV[k].name.split(" ")[0] + "</div>";
    }).join("");
    var meta = '<span><b>' + n + "</b> questões</span>" + (lv === 5 ? "<span>nota mínima <b>70%</b></span>" : "<span>teoria + prática</span>") +
      (rec.acc ? "<span>melhor precisão <b>" + Math.round(rec.acc * 100) + "%</b></span>" : "") + (rec.sim ? "<span>melhor simulado <b>" + Math.round(rec.sim * 100) + "%</b></span>" : "");
    var sh = $("sheet");
    sh.style.setProperty("--lc", col);
    sh.innerHTML = '<div class="sh-top"><div class="sh-badge">' + (runs >= 3 ? ic("star") : runs >= 1 ? ic("check") : ic(tr.id)) + '</div><div><div class="eyebrow">Lição ' + (li + 1) + " · " + esc(tr.short) + "</div><h3>" + esc(L.t) + "</h3></div></div>" +
      '<div class="sh-level"><b>' + (runs >= 1 ? "Nível " + lv + " · " : "") + LV[lv].ico + " " + LV[lv].name + "</b><p>" + LVD[lv] + "</p></div>" +
      '<div class="sh-steps">' + steps + "</div>" +
      '<div class="sh-meta">' + meta + "</div>" +
      '<div class="sh-actions"><button class="ghost" id="shClose">Agora não</button><button class="main" id="shGo" data-l="' + li + '">' + (runs === 0 ? "Começar" : lv === 5 ? "Fazer simulado" : "Continuar") + "</button></div>";
    sh.showModal();
  }
  function masteredList(tr) {
    return Object.keys(S.q).filter(function (id) { return qmap[id] && qmap[id].trackId === tr.id && S.q[id].b >= 4; }).map(function (id) { return qmap[id]; });
  }
  function openMastered() {
    var tr = track(), list = masteredList(tr), sh = $("sheet");
    var groups = {};
    list.forEach(function (q) { var k = q.li >= 0 ? q.li : 99; (groups[k] = groups[k] || []).push(q); });
    var body = Object.keys(groups).map(Number).sort(function (a, b) { return a - b; }).map(function (k) {
      var title = k === 99 ? "Provas reais" : "Lição " + (k + 1) + ": " + tr.lessons[k].t;
      return '<h4 class="dom-h">' + esc(title) + " <small>" + groups[k].length + "</small></h4><ul class=\"dom-l\">" + groups[k].map(function (q) {
        return "<li>" + esc(q.label.length > 110 ? q.label.slice(0, 110) + "…" : q.label) + "</li>";
      }).join("") + "</ul>";
    }).join("");
    sh.innerHTML = '<div class="eyebrow">' + esc(tr.name) + "</div><h3>Questões dominadas (" + list.length + ")</h3>" +
      '<p class="dom-p">Questões que você acertou várias vezes seguidas e que já estão nas caixas mais altas da repetição espaçada. Elas voltam só de vez em quando.</p>' +
      (list.length ? '<div class="dom-wrap">' + body + "</div>" : '<p class="dom-p"><b>Ainda nenhuma.</b> Acerte uma questão em lições e revisões diferentes até ela subir de caixa.</p>') +
      '<div class="sh-actions"><button class="main" id="shClose">Fechar</button></div>';
    sh.showModal();
  }
  $("sheet").addEventListener("click", function (e) {
    if (e.target === $("sheet")) $("sheet").close();
    var go = e.target.closest("#shGo"), cl = e.target.closest("#shClose");
    if (cl) $("sheet").close();
    if (go) { var tr = track(), li = +go.dataset.l; $("sheet").close(); startLesson(tr, tr.lessons[li]); }
  });

  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-t]");
    if (t && $("tabs").contains(t)) { S.track = t.dataset.t; save(); renderHome(); return; }
    if (e.target.closest("[data-dom]")) { openMastered(); return; }
    var n = e.target.closest(".node");
    if (n && $("path").contains(n)) {
      var tr = track(), li = +n.dataset.l;
      if (!unlocked(tr, li)) { n.classList.remove("nope"); void n.offsetWidth; n.classList.add("nope"); return; }
      openSheet(tr, li);
      return;
    }
    if (e.target.id === "revTrack") startReview(track());
    if (e.target.id === "revAll") startReview(null);
    var pv = e.target.closest("[data-pv]");
    if (pv) startProva(pv.dataset.pv);
  });

  /* ---------- efeitos ---------- */
  function confetti(n) {
    var cv = $("confetti"), cx = cv.getContext("2d");
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    cv.width = innerWidth; cv.height = innerHeight;
    var cols = ["#f59f00", "#339af0", "#845ef7", "#2f9e44", "#e03131", "#fcc419"], ps = [];
    for (var i = 0; i < (n || 110); i++) ps.push({ x: innerWidth / 2, y: innerHeight * 0.38, vx: (Math.random() - .5) * 16, vy: -Math.random() * 15 - 4,
      w: 6 + Math.random() * 6, h: 4 + Math.random() * 6, r: Math.random() * 6, vr: (Math.random() - .5) * .4, c: cols[i % cols.length] });
    var t0 = performance.now();
    (function tick(t) {
      cx.clearRect(0, 0, cv.width, cv.height);
      ps.forEach(function (p) { p.vy += .42; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        cx.save(); cx.translate(p.x, p.y); cx.rotate(p.r); cx.fillStyle = p.c; cx.globalAlpha = Math.max(0, 1 - (t - t0) / 2600); cx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); cx.restore(); });
      if (t - t0 < 2600) requestAnimationFrame(tick); else cx.clearRect(0, 0, cv.width, cv.height);
    })(t0);
  }
  function xpPop(txt) {
    var d = document.createElement("div"); d.className = "xp-pop"; d.textContent = txt; document.body.appendChild(d);
    setTimeout(function () { d.remove(); }, 1000);
  }

  /* ---------- sessão (lição ou revisão) ---------- */
  var ss = null, ctx = null;

  function startLesson(tr, L) {
    var level = nextLevel(L.id);
    var queue = E.lessonQueue(L, S, qmap, level);
    begin({ mode: "lesson", tr: tr, L: L, queue: queue, color: tr.color, level: level });
  }
  function renderProvas() {
    if (!PV.length) { $("provas").hidden = true; return; }
    var tot = PV.reduce(function (a, p) { return a + p.qs.length; }, 0);
    $("provas").innerHTML = '<div class="review-head"><h2>Provas reais</h2><span class="due zero" style="color:var(--c)">' + tot + "</span></div>" +
      "<p>Questões de Direito de provas antigas que vieram sem gabarito. A resposta e o comentário de cada uma foram definidos neste projeto a partir da lei e da jurisprudência: confira antes de confiar. O que você errar entra na revisão inteligente.</p>" +
      '<ul class="pv-list">' + PV.map(function (p) {
        return '<li><div><b>' + esc(p.nome) + "</b><span>" + esc(p.banca) + " · " + p.qs.length + " questões (" + p.nOrig + " da prova + " + (p.qs.length - p.nOrig) + ' variações)</span></div><button class="sec" data-pv="' + p.id + '">Treinar</button></li>';
      }).join("") + "</ul>";
  }
  function startProva(id) {
    var set = PV.filter(function (p) { return p.id === id; })[0];
    if (!set) return;
    begin({ mode: "review", tr: null, queue: E.shuffle(set.qs).map(function (q) { return { q: q }; }), color: "#7048e8" });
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

  document.addEventListener("click", function (e) {
    var h = e.target.closest(".hint-blur");
    if (h) h.classList.add("on");
  });
  document.addEventListener("keydown", function (e) {
    var h = e.target.closest && e.target.closest(".hint-blur");
    if (h && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); h.classList.add("on"); }
  });

  function showQuestion(it) {
    var q = it.q;
    var isRev = ss.mode === "review" || (ss.L && q.li !== ss.L.index) || it.retry;
    var tag = ss.mode === "review" ? (q.id.indexOf("pv.") === 0 ? "Prova real" : "Revisão") : (it.retry ? "Tente de novo" : (ss.L && q.li !== ss.L.index ? "Revisão" : ""));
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
          '<p class="hint"><span class="hint-blur" role="button" tabindex="0" title="Toque para ver a dica">' + esc(q.hint) + "</span> <span class=\"hint-note\">Toque para revelar a dica. Acentos e maiúsculas não importam.</span></p>"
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
      var blanks = q.parts.filter(function (p) { return p.a; }), wrongs = [];
      Array.prototype.forEach.call(ctx.inputs, function (inp, i) {
        var good = !skipped && blanks[i].a.some(function (a) { return E.norm(a) === E.norm(inp.value); });
        inp.readOnly = true;
        inp.classList.add(good ? "ok" : "bad");
        if (!good) { wrongs.push({ typed: inp.value.trim(), right: blanks[i].a[0] }); inp.value = inp.value.trim() || "—"; }
      });
      ctx.wrongs = wrongs;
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
      if (ok) { ss.firstOk++; ss.xp += 10; xpPop("+10 XP"); } else ss.errors++;
    }
    if (ok) ss.resolved++; else ss.queue.push({ q: q, retry: true });
    progress();
    save();
    var hp = document.querySelector(".hint"); if (hp && q.kind === "write") hp.style.display = "none";
    var fb = ok
      ? '<b class="t">✔ Correto!' + (first ? " +10 XP" : "") + "</b>" + (q.kind === "match" ? "" : esc(q.expl))
      : '<b class="t">✘ Não foi dessa vez</b>' + (q.kind === "cloze" || q.kind === "write"
          ? (ctx.wrongs || []).map(function (w) { return "Você escreveu: " + esc(w.typed || "(nada)") + "\nResposta correta: <b>" + esc(w.right) + "</b>\n"; }).join("") + "\n" + esc(q.expl)
          : "Revise: " + esc(q.expl)) +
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
    if (approved) confetti(160);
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
    if (acc >= 0.7) confetti(acc >= 0.9 ? 150 : 90);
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
