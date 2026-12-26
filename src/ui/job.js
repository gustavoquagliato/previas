// Tela de um trabalho: escolher fotos, gerar prévias, selecionar e entregar.
import { h, ask, imageUrl } from './dom.js';
import { importFiles, importSummary } from '../import.js';
import { keepAwake, runQueue } from '../queue.js';
import { createRenderer, savePreview } from '../render.js';
import { needsPreview, recipeOf, setBw } from '../recipes.js';
import { deliver } from './deliver.js';

// Geração em andamento: continua mesmo se a tela mudar.
let generating = null; // {jobId, text}

export async function jobScreen(root, store, id, rerender, notice = '', alive = () => true) {
  const job = (await store.listJobs()).find((j) => j.id === id);
  if (!job) {
    location.hash = '';
    return;
  }
  const photos = await store.listPhotos(id);
  if (!alive()) return;
  const here = () => location.hash === `#job/${id}`;
  const busy = generating?.jobId === id;
  const status = h('p', { className: 'notice', role: 'status', id: `status-${id}`, hidden: !notice && !busy }, busy ? generating.text : notice);
  const say = (text) => {
    const element = document.getElementById(`status-${id}`);
    if (!element) return;
    element.hidden = false;
    element.textContent = text;
  };
  const pending = photos.filter(needsPreview).length;
  const selected = new Set();
  let selecting = false;

  const pick = (label, source) => {
    const input = h('input', {
      type: 'file', multiple: true, accept: 'image/*',
      onchange: async () => {
        const files = [...input.files];
        if (!files.length) return;
        root.querySelectorAll('.bar button, .bar .button').forEach((b) => b.classList.add('disabled'));
        say('Lendo as fotos…');
        let message;
        try {
          message = importSummary(await keepAwake(() => importFiles(store, id, files, source, (n, total) => say(`Adicionando ${n} de ${total}…`))));
        } catch (error) {
          message = `Não deu para adicionar: ${error.message}`;
        }
        if (here()) rerender(message);
      },
    });
    return h('label', { className: 'button' }, label, input);
  };

  async function generate() {
    if (generating) return say('Já há prévias sendo geradas.');
    generating = { jobId: id, text: 'Preparando…' };
    rerender();
    const tell = (text) => {
      generating.text = text;
      say(text);
    };
    let message, renderer, asleep = false;
    try {
      renderer = await createRenderer(store);
      const result = await keepAwake(async () => runQueue(
        await store.listPhotos(id),
        (photo) => savePreview(store, renderer, photo),
        (n, total) => tell(`Gerando ${n} de ${total}… deixe o app aberto e a tela ligada.${asleep ? ' Toque na tela de vez em quando.' : ''}`)),
        { onUnavailable: () => { asleep = true; } });
      message = `${result.done} ${result.done === 1 ? 'prévia pronta' : 'prévias prontas'}.`;
      if (result.failed.length) message += ` ${result.failed.length} falharam: ${result.failed[0].error.message}`;
    } catch (error) {
      message = `Não deu para gerar: ${error.message}`;
    } finally {
      renderer?.close();
      generating = null;
    }
    if (here()) rerender(message);
  }

  const rename = async () => {
    const name = await ask({ title: 'Renomear trabalho', value: job.name, confirm: 'Salvar' });
    if (!name) return;
    await store.renameJob(id, name);
    rerender();
  };
  const remove = async () => {
    const sure = await ask({
      title: `Excluir “${job.name}”?`,
      text: 'Apaga só o que está no app. Os originais continuam no Fotos.',
      confirm: 'Excluir', danger: true,
    });
    if (!sure) return;
    await store.deleteJob(id);
    location.hash = '';
  };
  const finish = async () => {
    await store.finishJob(id);
    rerender('Trabalho finalizado.');
  };

  const chosen = () => photos.filter((p) => selected.has(p.id));
  const applyToChosen = async (change) => {
    for (const photo of chosen())
      await store.updatePhoto(photo.id, { recipe: change(recipeOf(photo)), preview: null, previewThumb: null });
    rerender('Feito. Toque em Gerar prévias para atualizar.');
  };
  const removeChosen = async () => {
    const n = selected.size;
    if (!(await ask({ title: `Excluir ${n} ${n === 1 ? 'foto' : 'fotos'}?`, text: 'Os originais continuam no Fotos.', confirm: 'Excluir', danger: true }))) return;
    await store.deletePhotos([...selected]);
    rerender();
  };

  const tiles = photos.map((photo, i) => {
    const tile = h('button', {
      className: 'tile', 'aria-label': `Foto ${i + 1}`,
      onclick: () => {
        if (!selecting) {
          location.hash = `job/${id}/${photo.id}`;
          return;
        }
        if (!selected.delete(photo.id)) selected.add(photo.id);
        tile.setAttribute('aria-pressed', String(selected.has(photo.id)));
        drawBar();
      },
    },
    h('img', { src: imageUrl(photo.previewThumb ?? photo.thumb), alt: '', loading: 'lazy' }),
    needsPreview(photo) && h('span', { className: 'badge' }, 'sem prévia'),
    photo.preview && photo.recipe?.bw && h('span', { className: 'badge' }, 'PB'));
    return tile;
  });

  const bar = h('div', { className: 'bar wrap' });
  function drawBar() {
    if (selecting) {
      const none = selected.size === 0;
      const act = (label, run, className = '') => h('button', { className, disabled: none, onclick: run }, label);
      const allBw = chosen().every((p) => recipeOf(p).bw);
      const allGrain = chosen().every((p) => recipeOf(p).grain);
      bar.replaceChildren(
        act(allBw && !none ? 'Colorido' : 'PB', () => applyToChosen((r) => setBw(r, !allBw))),
        act(allGrain && !none ? 'Sem grão' : 'Com grão', () => applyToChosen((r) => ({ ...r, grain: !allGrain }))),
        act('Excluir', removeChosen, 'danger'),
        h('button', { onclick: () => rerender() }, 'Cancelar'));
      return;
    }
    const make = pending > 0 && h('button', { className: 'primary', disabled: busy, onclick: generate }, `Gerar prévias (${pending})`);
    const send = !pending && photos.length > 0 && h('button', { className: 'primary', onclick: () => deliver(store, job, photos) }, 'Compartilhar');
    bar.replaceChildren(...[pick('Do celular', 'phone'), pick('Escolher fotos', 'camera'), make, send].filter(Boolean));
  }
  drawBar();

  root.replaceChildren(
    h('header', {},
      h('button', { className: 'plain', onclick: () => { location.hash = ''; } }, 'Voltar'),
      h('h1', {}, job.name),
      photos.length > 0 && h('button', { className: 'plain', disabled: busy, onclick: () => { selecting = true; drawBar(); say('Toque nas fotos.'); } }, 'Selecionar')),
    h('div', { className: 'actions' },
      h('button', { className: 'plain', onclick: rename }, 'Renomear'),
      job.state === 'aberto' && photos.length > 0 && !pending && h('button', { className: 'plain', onclick: finish }, 'Finalizar'),
      h('button', { className: 'plain danger', disabled: busy, onclick: remove }, 'Excluir trabalho')),
    status,
    photos.length
      ? h('div', { className: 'grid' }, ...tiles)
      : h('p', { className: 'empty' }, 'Toque em Escolher fotos e marque as que têm ★.'),
    bar);
}
