// Tela de um trabalho: escolher fotos e ver a grade.
import { h, ask, imageUrl } from './dom.js';
import { importFiles, importSummary } from '../import.js';

export async function jobScreen(root, store, id, rerender, notice = '') {
  const job = (await store.listJobs()).find((j) => j.id === id);
  if (!job) {
    location.hash = '';
    return;
  }
  const photos = await store.listPhotos(id);
  const status = h('p', { className: 'notice', role: 'status', hidden: !notice }, notice);

  const pick = (label, source, primary) => {
    const input = h('input', {
      type: 'file', multiple: true, accept: 'image/*',
      onchange: async () => {
        const files = [...input.files];
        if (!files.length) return;
        root.querySelectorAll('.bar .button').forEach((b) => b.classList.add('disabled'));
        status.hidden = false;
        status.textContent = 'Lendo as fotos…';
        let message;
        try {
          message = importSummary(await importFiles(store, id, files, source, (n, total) => {
            status.textContent = `Adicionando ${n} de ${total}…`;
          }));
        } catch (error) {
          message = `Não deu para adicionar: ${error.message}`;
        }
        if (location.hash === `#job/${id}`) rerender(message);
      },
    });
    return h('label', { className: primary ? 'button primary' : 'button' }, label, input);
  };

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

  root.replaceChildren(
    h('header', {},
      h('button', { className: 'plain', onclick: () => { location.hash = ''; } }, 'Voltar'),
      h('h1', {}, job.name)),
    h('div', { className: 'actions' },
      h('button', { className: 'plain', onclick: rename }, 'Renomear'),
      h('button', { className: 'plain danger', onclick: remove }, 'Excluir trabalho')),
    status,
    photos.length
      ? h('div', { className: 'grid' }, ...photos.map((p, i) => h('img', { src: imageUrl(p.thumb), alt: `Foto ${i + 1}`, loading: 'lazy' })))
      : h('p', { className: 'empty' }, 'Toque em Escolher fotos e marque as que têm ★.'),
    h('div', { className: 'bar' }, pick('Adicionar do celular', 'phone', false), pick('Escolher fotos', 'camera', true)));
}
