// Valida o conteúdo: node tools/validate.js
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, "..");
const sandbox = { window: {}, globalThis: {} };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
for (const f of ["adm", "constitucional", "pen", "ppe"]) vm.runInContext(fs.readFileSync(path.join(root, "data", f + ".js"), "utf8"), sandbox);
for (const f of ["adm", "con", "pen", "ppe"]) vm.runInContext(fs.readFileSync(path.join(root, "data", "casos-" + f + ".js"), "utf8"), sandbox);
for (const f of ["adm", "con", "pen", "ppe"]) vm.runInContext(fs.readFileSync(path.join(root, "data", "simulado-" + f + ".js"), "utf8"), sandbox);
for (const f of ["adm", "con", "pen", "ppe"]) for (const n of [1, 2]) {
  const fp = path.join(root, "data", `simulado2-${f}-${n}.js`);
  if (fs.existsSync(fp)) vm.runInContext(fs.readFileSync(fp, "utf8"), sandbox);
}
vm.runInContext(fs.readFileSync(path.join(root, "data", "provas.js"), "utf8"), sandbox);
global.PROVAS = sandbox.window.PROVAS;
vm.runInContext(fs.readFileSync(path.join(root, "data", "provas-variacoes.js"), "utf8"), sandbox);
global.PROVAS_VAR = sandbox.window.PROVAS_VAR;
global.SIM2 = sandbox.window.SIM2;
global.CASES = sandbox.window.CASES;
global.SIM = sandbox.window.SIM;
const E = require(path.join(root, "engine.js"));
const TR = sandbox.window.TRACKS;
const qmap = E.buildAll(TR);

let errors = 0;
const bad = (m) => { errors++; console.log("ERRO:", m); };

/* ordem: nada pode ser cobrado antes de o conceito ser apresentado no cartão (níveis 1 a 4) */
const nz = (x) => String(x).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
let gaps = 0;
for (const tr of TR) tr.lessons.forEach((L) => {
  for (const n of [1, 2, 3, 4]) L.levels[n].forEach((rd, g) => {
    const taught = new Set(), txt = [];
    L.rounds.slice(0, g + 1).forEach((r) => r.card.items.forEach((it) => { taught.add(it[0]); txt.push(nz(it[0] + " " + it[1])); }));
    const all = txt.join(" ");
    rd.qs.forEach((q) => {
      const m = /\.([xtpy])(\d+)$/.exec(q.id);
      if (m && q.label) {
        const term = q.label.replace(/^(Caso|Exemplo de): /, "").replace(/^Exemplo de /, "");
        if (!taught.has(term)) bad(`${q.id} (nível ${n}, rodada ${g + 1}) cobra «${term}» antes do cartão`);
      }
      if (q.kind === "cloze") {
        const ok = q.parts.filter((p) => p.a).every((p) => { const a = nz(p.a[0]); return all.indexOf(a.length > 5 ? a.slice(0, a.length - 2) : a) >= 0; });
        if (!ok) gaps++;
      }
    });
  });
});
if (gaps) bad(`${gaps} lacunas cobram resposta que nenhum cartão apresentou (níveis 1-4)`);
let total = 0;
for (const tr of TR) {
  if (tr.lessons.length < 10) bad(tr.name + " tem menos de 10 lições");
  let tq = 0;
  tr.lessons.forEach((L, li) => {
    const kinds = { mc: 0, match: 0, cloze: 0 };
    L.rounds.forEach((r) => r.qs.forEach((q) => kinds[q.kind]++));
    if (L.count < 25) bad(`${tr.id} lição ${li + 1} tem só ${L.count} questões`);
    if (L.rounds.length < 2) bad(`${tr.id} lição ${li + 1} tem poucos cartões`);
    const terms = new Set();
    L.i.forEach(([t, d]) => {
      if (terms.has(t)) bad(`${L.id} termo repetido: ${t}`);
      terms.add(t);
      if (!t || !d) bad(`${L.id} item vazio`);
    });
    L.rounds.forEach((r) => r.qs.forEach((q) => {
      if (q.kind === "mc") {
        if (new Set(q.options).size !== 4) bad(`${q.id} não tem 4 opções distintas`);
        if (!q.options.includes(q.answer)) bad(`${q.id} sem resposta`);
      }
      if (q.kind === "cloze") {
        const blanks = q.parts.filter((p) => p.a);
        if (!blanks.length) bad(`${q.id} cloze sem lacuna`);
        // a resposta oficial tem de ser aceita
        if (!E.check(q, blanks.map((b) => b.a[0]))) bad(`${q.id} resposta própria rejeitada`);
        if (E.check(q, blanks.map(() => "zzz"))) bad(`${q.id} aceita lixo`);
      }
    }));
    // níveis 2 a 4: casos práticos e escrita
    const cs = (sandbox.window.CASES[tr.id] || [])[li] || [];
    if (cs.length !== 6) bad(`${L.id} deve ter 6 casos, tem ${cs.length}`);
    const cterms = new Set();
    cs.forEach(([t, sit, ex]) => {
      if (!terms.has(t)) bad(`${L.id} caso com conceito inexistente: ${t}`);
      if (cterms.has(t)) bad(`${L.id} dois casos para o mesmo conceito: ${t}`);
      cterms.add(t);
      if (!sit || !ex) bad(`${L.id} caso vazio (${t})`);
    });
    for (const lv of [2, 3, 4]) {
      const n = new Set();
      L.levels[lv].forEach((r) => r.qs.forEach((q) => {
        n.add(q.id);
        if (q.kind === "mc") {
          if (new Set(q.options).size !== q.options.length) bad(`${q.id} opções repetidas`);
          if (!q.options.includes(q.answer)) bad(`${q.id} sem resposta`);
          if (!q.fixed && q.options.length !== 4) bad(`${q.id} não tem 4 opções`);
        }
        if (q.kind === "write") {
          if (!E.check(q, [q.parts[0].a[0]])) bad(`${q.id} resposta própria rejeitada`);
          if (E.check(q, ["zzz"])) bad(`${q.id} aceita lixo`);
        }
      }));
      if (n.size < 25 && lv !== 4) bad(`${L.id} nível ${lv} tem só ${n.size} questões`);
      if (n.size < 20) bad(`${L.id} nível ${lv} tem só ${n.size} questões`);
      L.levelSizes = (L.levelSizes || {}); L.levelSizes[lv] = n.size;
    }
    // nível 5: simulado
    const hand = ((sandbox.window.SIM[tr.id] || [])[li] || []).concat(((sandbox.window.SIM2 || {})[tr.id] || [])[li] || []);
    if (hand.length !== 20) bad(`${L.id} simulado deve ter 20 questões autorais, tem ${hand.length}`);
    hand.forEach((h, hi) => {
      if (h[0] === "A") {
        if (h.length !== 5 || h[3].length !== 4) bad(`${L.id}.s${hi} formato A inválido`);
        if (new Set([h[2]].concat(h[3])).size !== 5) bad(`${L.id}.s${hi} alternativas repetidas`);
      } else if (h[0] === "C") {
        if (h.length !== 4 || typeof h[2] !== "boolean") bad(`${L.id}.s${hi} formato C inválido`);
      } else bad(`${L.id}.s${hi} tipo desconhecido`);
    });
    if (new Set(hand.map((h) => h[1])).size !== hand.length) bad(`${L.id} enunciados repetidos no simulado`);
    if (hand.filter((h) => h[0] === "A").length !== 11) bad(`${L.id} deve ter 11 A–E autorais (tem ${hand.filter((h) => h[0] === "A").length})`);
    if (hand.filter((h) => h[0] === "C").length !== 9) bad(`${L.id} deve ter 9 Certo/Errado autorais (tem ${hand.filter((h) => h[0] === "C").length})`);
    const ver = hand.filter((h) => h[0] === "C").map((h) => h[2]);
    if (ver.length && (ver.filter(Boolean).length < 3 || ver.filter((x) => !x).length < 3)) bad(`${L.id} Certo/Errado desbalanceado`);
    if (L.sim.length !== 20) bad(`${L.id} simulado tem ${L.sim.length} questões em vez de 20`);
    L.sim.forEach((q) => {
      if (!q.options.includes(q.answer)) bad(`${q.id} sem resposta`);
      if (new Set(q.options).size !== q.options.length) bad(`${q.id} opções repetidas`);
      if (q.letters && q.options.length !== 5) bad(`${q.id} A–E sem 5 alternativas`);
      if (!q.letters && q.options.length !== 2) bad(`${q.id} certo/errado inválido`);
    });
    if (new Set(L.sim.map((q) => q.id)).size !== 20) bad(`${L.id} ids repetidos no simulado`);
    const nAE = L.sim.filter((q) => q.letters).length;
    L.levelSizes[5] = `${nAE}AE+${20 - nAE}CE`;
    tq += L.count;
    console.log(`${tr.id} L${String(li + 1).padStart(2)} ${String(L.count).padStart(3)} questões (mc ${kinds.mc}, assoc ${kinds.match}, lacunas ${kinds.cloze}) · ${L.rounds.length} cartões · níveis 2/3/4/5: ${L.levelSizes[2]}/${L.levelSizes[3]}/${L.levelSizes[4]}/${L.levelSizes[5]} · ${L.t}`);
  });
  console.log(`== ${tr.name}: ${tr.lessons.length} lições, ${tq} questões\n`);
  total += tq;
}
// provas reais sem gabarito (data/provas.js)
const AREAS = ["adm", "con", "pen", "ppe"], setIds = new Set();
for (const set of E.buildProvas(qmap)) {
  if (setIds.has(set.id)) bad("prova repetida: " + set.id);
  setIds.add(set.id);
  set.qs.forEach((q) => {
    if (!AREAS.includes(q.trackId)) bad(q.id + " área inválida: " + q.trackId);
    if (!q.options.includes(q.answer)) bad(q.id + " a resposta não está nas opções");
    if (new Set(q.options).size !== q.options.length) bad(q.id + " opções repetidas");
    if (q.letters && q.options.length !== 5) bad(q.id + " deve ter 5 alternativas");
    if (!q.fixed && !q.letters) bad(q.id + " formato inesperado");
    if (!q.expl || q.expl.length < 30) bad(q.id + " sem comentário");
  });
  const v = set.qs.length - set.nOrig;
  if (v !== set.nOrig * 3) bad(`prova ${set.id}: esperava ${set.nOrig * 3} variações e tem ${v}`);
  const ce = set.qs.filter((q) => q.fixed).map((q) => q.answer === "Certo");
  if (ce.length >= 6 && (ce.filter(Boolean).length < ce.length * 0.25 || ce.filter((x) => !x).length < ce.length * 0.25)) bad(`prova ${set.id}: Certo/Errado desbalanceado`);
  const bodies = set.qs.map((q) => q.body);
  if (new Set(bodies).size !== bodies.length) bad(`prova ${set.id}: enunciados repetidos`);
  console.log(`prova ${set.id}: ${set.qs.length} questões (${set.nOrig} originais + ${v} variações)`);
}
console.log("TOTAL de questões:", total, "| ids únicos:", Object.keys(qmap).length);

// Teste da repetição espaçada
const S = { q: {} };
const ids = Object.keys(qmap).slice(0, 40);
const t0 = 1_000_000_000_000;
E.record(S, ids[0], false, t0); E.record(S, ids[0], false, t0);
E.record(S, ids[1], true, t0);
const d = (id) => ((S.q[id].d - t0) / 86400000).toFixed(2);
console.log("errou 2x -> vence em", d(ids[0]), "dia(s); acertou -> vence em", d(ids[1]), "dia(s)");
E.record(S, ids[2], true, t0); E.record(S, ids[2], true, t0); E.record(S, ids[2], true, t0);
S.q[ids[3]] = { b: 3, d: t0, w: 4, r: 3 };
S.q[ids[4]] = { b: 3, d: t0, w: 0, r: 3 };
let c3 = 0, c4 = 0;
for (let k = 0; k < 2000; k++) {
  const p = E.pickReview(S, qmap, null, 1, t0 + 86400000)[0].id;
  if (p === ids[3]) c3++; if (p === ids[4]) c4++;
}
console.log(`sorteio: questão com 4 erros ${c3}x vs sem erros ${c4}x (em 2000)`);
if (!(c3 > c4 * 2)) bad("peso de erros insuficiente");

console.log(errors ? `\n${errors} erro(s)` : "\nOK: tudo validado");
process.exit(errors ? 1 : 0);
