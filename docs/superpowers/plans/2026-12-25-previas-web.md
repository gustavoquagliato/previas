# Prévias Web v1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** App web para iPhone que edita as fotos com estrela com o visual do Gustavo e entrega JPEG para o WhatsApp.

**Architecture:** Página estática, sem servidor. A matemática de imagem são funções puras sobre pixels, rodando num Web Worker (sem WebGL, para haver uma só implementação, testável no Node). Fotos e receitas ficam no IndexedDB.

**Tech Stack:** HTML, CSS e JavaScript (módulos ES), sem dependências e sem build. Testes com `node --test` (Node 20+). Safari do iOS 17+ (OffscreenCanvas).

**Spec:** `2026-12-25-previas-web-design.md` (na raiz do projeto)

## Global Constraints

- Nenhuma foto sai do iPhone sem o Gustavo compartilhar. Nenhuma requisição de rede leva foto, nome de trabalho ou LUT.
- O original nunca é alterado.
- Saída: JPEG sRGB, lado maior 2048 px, qualidade 0.9, nome `<trabalho>-001.jpg` (PB: `<trabalho>-001-pb.jpg`).
- Cópia de trabalho: lado maior 3072 px, qualidade 0.95 (sobra para recorte 9:16).
- Câmeras aceitas: `Canon EOS RP` e `Canon EOS R6m2`. A estrela não é exigida (o Camera Connect não a envia; teste de 26/12/2026).
- Grão: intensidade 28, tamanho 30. Ligado por padrão na PB, desligado na colorida.
- Vinheta: -10 colorida, -18 PB; midpoint 50, feather 70.
- Interface em português, cinza neutro escuro, sem marca ou ícones da Adobe.
- `.cube` e fotos nunca entram no git.

## Review Focus

- Foto em pé: sai na orientação certa (`imageOrientation: 'from-image'`). Task 9.
- 100 fotos seguidas: processa uma por vez e fecha cada bitmap, sem o Safari recarregar. Task 7.
- App fechado no meio da edição: ao reabrir, continua das fotos que faltam. Task 10.
- Armazenamento cheio: avisa quantas fotos entraram, sem perder os trabalhos. Task 8.
- Foto do celular sem modelo ou sem EXIF (HEIC, print): entra pelo botão Adicionar do celular; no seletor principal é contada como ignorada. Task 1.

## Arquivos

```
index.html, app.css, manifest.json, sw.js
probe.html                  teste do seletor (Task 1)
tools/lut.html              gera a imagem de teste e o .cube no Mac (Task 2)
src/core/meta.js            EXIF e XMP
src/core/lut.js             ler, gerar e aplicar LUT
src/core/auto.js            exposição e balanço de branco
src/core/effects.js         ajustes, vinheta, grão
src/core/geometry.js        recorte e giro
src/core/pipeline.js        ordem das etapas
src/worker.js               renderiza fora da interface
src/store.js                IndexedDB
src/ui/{jobs,job,editor}.js telas
test/*.test.js
```

Tipos usados por todas as tasks:

```js
// Image: { width, height, data: Uint8ClampedArray /* RGBA */ }
// Lut:   { size, data: Float32Array /* size^3 * 3, R varia mais rápido, 0..1 */ }
// Recipe: { bw: boolean, grain: boolean,
//   adjust: { exposure /* -2..2 EV */, contrast, temp, tint, highlights, shadows /* -100..100 */ },
//   auto: { ev, gains: [r, g, b] },
//   crop: null | { ratio: '4:5'|'9:16', cx, cy /* 0..1 */ }, angle /* -10..10 graus */ }
```

---

### Task 1: Leitura de metadados e teste do seletor

**Files:** Create `package.json` (`"type":"module"`, `"test":"node --test"`), `.gitignore` (`*.cube`, `*.jpg`, `*.heic`), `src/core/meta.js`, `probe.html`, `test/meta.test.js`

**Interfaces:**
- Produces: `readMeta(buf: ArrayBuffer): {model: string|null, rating: number, takenAt: string|null}` e `accepts(meta): boolean`

- [ ] **Step 1:** `git init`. Escrever o teste, com um auxiliar `fakeJpeg({model, rating, form})` que monta SOI + APP1 EXIF (IFD0 tag `0x0110`; `0x9003` no sub-IFD) + APP1 XMP.

```js
test('lê modelo e estrela como atributo e como elemento', () => {
  for (const form of ['attr', 'elem'])
    assert.equal(readMeta(fakeJpeg({model: 'Canon EOS R6m2', rating: 3, form})).rating, 3);
});
test('sem EXIF ou não JPEG não quebra', () => {
  assert.deepEqual(readMeta(new ArrayBuffer(8)), {model: null, rating: 0, takenAt: null});
});
test('só Canon com estrela', () => {
  assert.equal(accepts({model: 'Canon EOS RP', rating: 1}), true);
  assert.equal(accepts({model: 'Canon EOS RP', rating: 0}), false);
  assert.equal(accepts({model: 'iPhone 16 Pro', rating: 5}), false);
});
```

- [ ] **Step 2:** `npm test` → FAIL (`readMeta` não existe).
- [ ] **Step 3:** Implementar em `meta.js`: percorrer os segmentos APP1, TIFF nos dois endians.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** `probe.html`: `<input type=file multiple accept="image/*">` e tabela com nome, tipo, tamanho em bytes, dimensões, modelo e estrela. Commit `feat: metadata reader and picker probe`.
- [ ] **Step 6 (GATE, Gustavo):** `python3 -m http.server 8000`, abrir `http://<ip-do-mac>:8000/probe.html` no iPhone na mesma rede e escolher fotos das duas câmeras. Anotar o resultado em `docs/testes.md`. Se a estrela não chegar, `accepts` passa a exigir só o modelo e a tela pede para escolher apenas as com estrela.

### Task 2: LUT dos presets

**Files:** Create `src/core/lut.js`, `tools/lut.html`, `test/lut.test.js`

**Interfaces:**
- Produces: `parseCube(text): Lut`, `toCube(lut): string`, `haldImage(size=33): Image`, `lutFromHald(image, size=33): Lut`, `applyLut(image, lut): void` (trilinear, no próprio buffer)

- [ ] **Step 1:** Testes:

```js
test('identidade: hald → lut → aplicar não muda a imagem (±1)', ...);
test('toCube → parseCube preserva os valores (±1e-4)', ...);
test('lutFromHald usa o centro de cada bloco, imune a ruído nas bordas', ...);
test('parseCube rejeita arquivo com número errado de linhas', () =>
  assert.throws(() => parseCube('LUT_3D_SIZE 2\n0 0 0\n'), /linhas/));
```

- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementar. Cada cor do HALD é um bloco de 8×8 px; ler a média dos 4×4 centrais.
- [ ] **Step 4:** `npm test` → PASS. `tools/lut.html`: botão que baixa o HALD em PNG e campo que recebe o JPEG exportado e baixa o `.cube`. Commit `feat: cube LUT from preset export`.
- [ ] **Step 5 (GATE, Gustavo):** importar o HALD no Lightroom, aplicar cada preset com vinheta, grão, textura, claridade, nitidez, redução de ruído, correção de lente, aberração cromática e o filtro embutido desligados; exportar JPEG sRGB, qualidade 100, tamanho original. Gerar `colorido.cube` e `pb.cube`.

### Task 3: Ajustes, vinheta e grão

**Files:** Create `src/core/effects.js`, `test/effects.test.js`

**Interfaces:**
- Produces: `applyAdjust(image, adjust)`, `applyVignette(image, amount, midpoint=50, feather=70)`, `applyGrain(image, amount=28, size=30, seed)`; todas alteram o buffer.

- [ ] **Step 1:** Testes: ajuste zerado não muda pixels; `exposure: 1` dobra a luz linear; realces +/- não mexem em preto puro e sombras não mexem em branco puro; vinheta -18 mantém o centro e escurece o canto; grão com a mesma `seed` dá o mesmo resultado, média muda menos de 1 nível e preto e branco puros não mudam.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementar. Vinheta: `1 + amount/100 * smoothstep((midpoint-feather/2)/100, (midpoint+feather/2)/100, r)`, `r` = 1 no canto. Grão: ruído de luminância, desvio `amount/100*0.12`, peso `4L(1-L)`, célula `(1+size/100*2) * ladoMaior/2048` px.
- [ ] **Step 4:** `npm test` → PASS. Commit `feat: adjustments, vignette and grain`.

### Task 4: Exposição e balanço de branco automáticos

**Files:** Create `src/core/auto.js`, `test/auto.test.js`

**Interfaces:**
- Produces: `measure(image): {ev: number, gains: [number, number, number]}`, `applyAuto(image, auto)`

- [ ] **Step 1:** Testes: imagem escura dá `ev > 0`; clara dá `ev < 0`; `ev` fica em ±1; dominante azul reduz o ganho azul; ganhos ficam em 0.9..1.1; imagem toda preta dá `ev` 1 e ganhos `[1,1,1]`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementar: alvo de mediana de luminância 0.45; cinza médio só com pixels entre 0.1 e 0.9, com 50% de força.
- [ ] **Step 4:** `npm test` → PASS. Commit `feat: auto exposure and white balance`.

### Task 5: Recorte e giro

**Files:** Create `src/core/geometry.js`, `test/geometry.test.js`

**Interfaces:**
- Produces: `cropRect(w, h, crop, angle): {x, y, width, height}`, `outputSize(rect, max=2048): {width, height}`

- [ ] **Step 1:** Testes: `cropRect(3000,2000,{ratio:'4:5',cx:.5,cy:.5},0)` → 1600×2000; centro fora da borda é trazido para dentro; com `angle: 5` o retângulo não inclui canto vazio; `outputSize` nunca amplia.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm test` → PASS. Commit `feat: crop and straighten geometry`.

### Task 6: Pipeline e worker

**Files:** Create `src/core/pipeline.js`, `src/worker.js`, `test/pipeline.test.js`

**Interfaces:**
- Consumes: Tasks 2 a 5.
- Produces: `defaultRecipe(bw=false): Recipe`, `renderPixels(image, recipe, luts: {color: Lut, bw: Lut}, seed): Image`; no worker, `render(workBlob, recipe, maxSide): Promise<Blob>`.

- [ ] **Step 1:** Testes: `defaultRecipe(true).grain === true` e `defaultRecipe(false).grain === false`; com LUTs identidade e receita neutra sem vinheta a imagem não muda; `bw` usa `luts.bw` e vinheta -18.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementar na ordem: auto, LUT, ajustes, vinheta, grão. O worker faz giro e recorte no canvas antes, assim a vinheta segue o recorte.
- [ ] **Step 4:** `npm test` → PASS. Commit `feat: render pipeline and worker`.

### Task 7: Teste de velocidade (GATE)

**Files:** Create `bench.html`

- [ ] **Step 1:** Página que recebe os 2 `.cube` e até 100 fotos, renderiza em série e mostra segundos por foto e total; fecha cada `ImageBitmap`.
- [ ] **Step 2 (Gustavo):** rodar no iPhone com 100 fotos. Passa se terminar sem recarregar em até 5 min; anotar em `docs/testes.md`. Junto, comparar 20 prévias de luzes diferentes com o Lightroom (meta: 16 sem correção). Se as cores não passarem, refazer a LUT pelo método dos pares (plano à parte).
- [ ] **Step 3:** Commit `test: device benchmark`. **Não seguir para a Task 8 sem os dois resultados.**

### Task 8: Armazenamento

**Files:** Create `src/store.js`, `test/store.test.js` (o IndexedDB fica atrás de `{get, put, delete, list}`; o teste usa um em memória)

**Interfaces:**
- Produces: `createStore(backend)` com `createJob(name)`, `renameJob(id, name)`, `finishJob(id)`, `deleteJob(id)`, `listJobs()`, `addPhoto(jobId, {key, work, thumb, recipe})`, `updatePhoto(id, patch)`, `deletePhotos(ids)`, `listPhotos(jobId)`, `setLut(kind, text)`, `getLuts()`; `photoKey(file, meta): string` = `nome|bytes|takenAt`

- [ ] **Step 1:** Testes: chave repetida não duplica; excluir trabalho apaga suas fotos; lista vem do mais recente; `QuotaExceededError` vira `{added: false, reason: 'full'}` e mantém o que já existia.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implementar; pedir `navigator.storage.persist()` no app.
- [ ] **Step 4:** `npm test` → PASS. Commit `feat: job storage`.

### Task 9: Telas de trabalhos e importação

**Files:** Create `index.html`, `app.css`, `src/ui/jobs.js`, `src/ui/job.js`, `src/import.js`, `test/import.test.js`

**Interfaces:**
- Produces: `classify(metas, source: 'camera'|'phone'): {accepted: number[], ignored: number}`

- [ ] **Step 1:** Testes: em `camera` aplica `accepts`; em `phone` aceita tudo, inclusive sem modelo.
- [ ] **Step 2:** `npm test` → FAIL; implementar; → PASS.
- [ ] **Step 3:** Telas: importar as duas LUTs no primeiro uso; lista com capa, nome, data, quantidade e estado; Novo trabalho; Escolher fotos; Adicionar do celular; renomear; excluir com confirmação; grade. Decodificar com `createImageBitmap(file, {imageOrientation: 'from-image'})`.
- [ ] **Step 4:** Verificar no navegador com fotos de teste: foto em pé aparece em pé; ignoradas são contadas. Aprovar o visual com o Gustavo. Commit `feat: job screens and import`.

### Task 10: Gerar prévias

**Files:** Create `src/queue.js`, `test/queue.test.js`; Modify `src/ui/job.js`

**Interfaces:**
- Produces: `runQueue(photos, renderOne, onProgress): Promise<{done, failed}>`

- [ ] **Step 1:** Testes: pula foto que já tem prévia (retomada); uma falha não para a fila; processa uma por vez.
- [ ] **Step 2:** `npm test` → FAIL; implementar; → PASS.
- [ ] **Step 3:** Botão Gerar prévias, progresso e `navigator.wakeLock` (pedir de novo ao voltar ao app). Commit `feat: preview generation`.

### Task 11: Revisão e edição

**Files:** Create `src/ui/editor.js`, `src/recipes.js`, `test/recipes.test.js`

**Interfaces:**
- Produces: `copyRecipe(from, to): Recipe` (leva `adjust`, `bw`, `grain`; não leva `auto`, `crop`, `angle`)

- [ ] **Step 1:** Teste de `copyRecipe` conforme a regra acima; `npm test` → FAIL; implementar; → PASS.
- [ ] **Step 2:** Tela cheia: controles deslizantes, botões PB e Grão, recorte 4:5 e 9:16, régua de giro, segurar para ver o original, copiar e colar, seleção múltipla (PB, Grão, excluir). "Manter as duas" cria uma segunda entrada PB. Prévia interativa a 1024 px.
- [ ] **Step 3:** Verificar cada função no navegador e no iPhone. Commit `feat: editor`.

### Task 12: Entrega

**Files:** Create `src/share.js`, `test/share.test.js`; Modify `src/ui/job.js`

**Interfaces:**
- Produces: `fileNames(jobName, photos): string[]`

- [ ] **Step 1:** Testes: `'Ana & João / 12'` vira nome seguro, sem `/`; numeração com 3 dígitos; sufixo `-pb`. FAIL → implementar → PASS.
- [ ] **Step 2:** Compartilhar com `navigator.share({files})`; renderizar os arquivos antes e compartilhar num segundo toque (o Safari exige o gesto); dividir em lotes se `canShare` recusar. Marca d'água opcional (PNG importado, canto inferior direito, 18% da largura). Finalizar trabalho.
- [ ] **Step 3:** Testar o envio no WhatsApp e confirmar o tamanho 2048 px. Commit `feat: share and finish`.

### Task 13: Ícone, uso sem internet e publicação

**Files:** Create `manifest.json`, `sw.js`, `icons/`

- [ ] **Step 1:** Service worker que guarda só os arquivos do app, com versão no nome do cache.
- [ ] **Step 2 (pedir OK ao Gustavo antes):** criar repositório público no GitHub e ligar o GitHub Pages. O código fica público.
- [ ] **Step 3:** No iPhone: adicionar à tela inicial, importar as LUTs, ligar o modo avião e fazer um trabalho completo. Commit `feat: offline install`.
