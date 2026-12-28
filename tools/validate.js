// Valida o conteúdo: node tools/validate.js
const fs = require("fs"), path = require("path"), vm = require("vm");
const root = path.join(__dirname, "..");
const sandbox = { window: {}, globalThis: {} };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
for (const f of ["adm", "constitucional", "pen", "ppe"]) vm.runInContext(fs.readFileSync(path.join(root, "data", f + ".js"), "utf8"), sandbox);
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
    tq += L.count;
    console.log(`${tr.id} L${String(li + 1).padStart(2)} ${String(L.count).padStart(3)} questões (mc ${kinds.mc}, assoc ${kinds.match}, lacunas ${kinds.cloze}) · ${L.rounds.length} cartões · ${L.t}`);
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
