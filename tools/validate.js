// Valida o conteúdo: node tools/validate.js
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, "..");
const sandbox = { window: {}, globalThis: {} };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
for (const f of ["adm", "constitucional", "pen", "ppe"]) vm.runInContext(fs.readFileSync(path.join(root, "data", f + ".js"), "utf8"), sandbox);
for (const f of ["adm", "con", "pen", "ppe"]) vm.runInContext(fs.readFileSync(path.join(root, "data", "casos-" + f + ".js"), "utf8"), sandbox);
global.CASES = sandbox.window.CASES;
const E = require(path.join(root, "engine.js"));
const TR = sandbox.window.TRACKS;
const qmap = E.buildAll(TR);

let errors = 0;
const bad = (m) => { errors++; console.log("ERRO:", m); };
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
    tq += L.count;
    console.log(`${tr.id} L${String(li + 1).padStart(2)} ${String(L.count).padStart(3)} questões (mc ${kinds.mc}, assoc ${kinds.match}, lacunas ${kinds.cloze}) · ${L.rounds.length} cartões · níveis 2/3/4: ${L.levelSizes[2]}/${L.levelSizes[3]}/${L.levelSizes[4]} · ${L.t}`);
  });
  console.log(`== ${tr.name}: ${tr.lessons.length} lições, ${tq} questões\n`);
  total += tq;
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
