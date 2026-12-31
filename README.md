# Jurislingo

Estudo de Direito em lições curtas, no estilo Duolingo. Site 100% estático (HTML, CSS e JavaScript puros): não precisa de build nem de servidor.

**Acesse:** https://nilberthsouza.github.io/jurislingo/ · Licença [MIT](LICENSE)

## Prints

<table>
  <tr>
    <td align="center"><img src="docs/img/home.jpg" width="220" alt="Tela inicial"><br><sub>Tela inicial e revisão inteligente</sub></td>
    <td align="center"><img src="docs/img/trilha.jpg" width="220" alt="Trilha de lições"><br><sub>Trilha: cor do nó = nível da lição</sub></td>
    <td align="center"><img src="docs/img/teoria.jpg" width="220" alt="Cartão de teoria"><br><sub>Cartão de teoria no meio das questões</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/img/multipla-escolha.jpg" width="220" alt="Múltipla escolha"><br><sub>Múltipla escolha (a resposta muda de posição)</sub></td>
    <td align="center"><img src="docs/img/lacuna.jpg" width="220" alt="Completar a palavra"><br><sub>Completar a palavra que falta</sub></td>
    <td align="center"><img src="docs/img/caso-pratico.jpg" width="220" alt="Caso prático"><br><sub>Nível 2: casos práticos</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/img/escrita.jpg" width="220" alt="Questão de escrever"><br><sub>Níveis 3 e 4: escrever o conceito</sub></td>
    <td align="center"><img src="docs/img/simulado-questao.jpg" width="220" alt="Questão do simulado"><br><sub>Nível 5: simulado, alternativas de A a E</sub></td>
    <td align="center"><img src="docs/img/simulado-resultado.jpg" width="220" alt="Resultado do simulado"><br><sub>Resultado e gabarito comentado</sub></td>
  </tr>
</table>

## Conteúdo

| Trilha | Lições | Questões |
|---|---|---|
| Direito Administrativo | 10 | 330 |
| Direito Constitucional | 10 | 330 |
| Direito Penal | 11 | 363 |
| Direito Processual Penal | 10 | 330 |

Cada lição tem 33 questões e 3 cartões de teoria colocados no meio delas.

## Como funciona

- **Cartões de teoria** aparecem antes de cada bloco de questões, explicando os conceitos que serão cobrados.
- **Múltipla escolha**: a resposta muda de posição a cada vez que a questão aparece.
- **Associação**: ligue cada conceito à sua descrição.
- **Complete a palavra que falta**: digite o termo (acentos e maiúsculas são ignorados).
- **Repetição espaçada** (sistema de caixas): acertar sobe a questão de caixa e aumenta o intervalo até a próxima revisão (1, 2, 4, 8, 16, 32 dias). Errar devolve a questão à caixa 0, e o intervalo de quem tem histórico de erros cresce mais devagar. O sorteio da **Revisão inteligente** pesa o número de erros: o que você mais erra aparece mais vezes. Questões erradas na lição também voltam ao final da própria sessão e questões fracas de lições anteriores entram misturadas nas novas.
- O progresso (XP, sequência de dias, estrelas, histórico de erros) fica salvo no `localStorage` do navegador.

## Níveis de cada lição

Cada vez que você conclui uma lição, ela sobe de nível e muda de cor no caminho:

| Vez | Conteúdo | Aparência |
|---|---|---|
| 1ª | Fundamentos: múltipla escolha, associação, lacunas | verde/cor da trilha, ✓ |
| 2ª | 🎯 Casos práticos: identificar o conceito, certo/errado, qual situação exemplifica, associar casos | nó dourado |
| 3ª | ✍️ Questões normais + casos + muita escrita e lacunas | estrela azul |
| 4ª | 👑 Maestria: escrever conceitos, casos e lacunas, sem múltipla escolha de definições | estrela dourada |
| 5ª | 📝 Simulado: 20 questões no estilo de bancas difíceis (11 de A a E, estilo CESGRANRIO/FGV, e 9 de Certo/Errado, estilo CEBRASPE), sem gabarito na hora. Nota mínima: 70% | **estrela roxa** |

**Provas reais.** `data/provas.js` reúne as questões de Direito de provas antigas que vieram sem gabarito oficial (PCMG 2025, ANEEL 2025, SERPRO 2023 e avulsas). Enunciados resumidos; a resposta e o comentário de cada uma foram definidos no projeto e não são o gabarito da banca. Cada questão ganhou 3 variações (outro contexto, outra resposta, às vezes outro tema) em `data/provas-variacoes.js`. Aparecem na tela inicial, em «Provas reais», e o que você errar entra na revisão espaçada. Formatos: `["A", área, enunciado, correta, [4 erradas], explicação]` e `["C", área, afirmativa, true|false, explicação]`.

O simulado (nível 5) é todo escrito à mão: são 20 questões originais por lição (11 de A a E e 9 de Certo/Errado), em `data/simulado-*.js` (6 por lição) e `data/simulado2-*.js` (14 por lição). Não reaproveita a teoria nem os casos dos outros níveis: cobra jurisprudência, súmulas, pegadinhas de redação e exceções, no estilo das bancas difíceis. As questões são originais, escritas no estilo das bancas, e não provas reais. Formatos: `["A", enunciado, correta, [4 erradas], explicação]` e `["C", afirmativa, true|false, explicação]`. Os casos ficam em `data/casos-*.js`, no formato `["Conceito", "Situação", "Explicação"]`, na mesma ordem das lições. O conceito deve ser idêntico ao termo da lição (o validador confere).

## Publicar no GitHub Pages

1. Crie um repositório no GitHub e envie estes arquivos para a raiz (branch `main`).
2. Em **Settings → Pages**, escolha **Deploy from a branch**, branch `main`, pasta `/ (root)`.
3. Em alguns minutos o site fica em `https://SEU-USUARIO.github.io/NOME-DO-REPOSITORIO/`.

Para testar localmente: `python -m http.server 8000` e abra `http://localhost:8000`.

## Estrutura

```
index.html      página única
style.css       estilos (claro/escuro automático)
engine.js       geração das questões e repetição espaçada
app.js          interface
data/*.js       conteúdo de cada trilha
data/casos-*.js casos práticos (6 por lição) usados nos níveis 2 a 4
tools/validate.js   confere contagens e regras (node tools/validate.js)
```

## Editar ou ampliar o conteúdo

Cada lição em `data/*.js` tem:

- `i`: lista de pares `["Conceito", "Descrição"]`. Cada grupo de 4 pares vira um cartão de teoria e gera 8 questões de múltipla escolha e 1 de associação.
- `c`: frases com lacunas no formato `[[resposta]]`. Respostas alternativas se separam por `|`: `[[3|três]]`. Pode haver mais de uma lacuna por frase.

Depois de editar, rode `node tools/validate.js` para garantir pelo menos 25 questões por lição e 10 lições por trilha. Não troque a ordem dos itens de uma lição já em uso, porque o histórico de revisão é indexado pela posição.

## Aviso

O conteúdo é material de estudo, resumido e baseado na legislação e na jurisprudência vigentes na elaboração. Valores, prazos e entendimentos mudam: confira sempre o texto atualizado da lei e a orientação da banca do seu concurso.

## Licença

Código distribuído sob a licença [MIT](LICENSE). O conteúdo jurídico foi escrito de memória e não substitui a leitura da lei, da jurisprudência e de material atualizado.
