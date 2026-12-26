// Folha de envio. Os arquivos ficam prontos antes: o Safari só compartilha
// direto de um toque.
import { h, imageUrl } from './dom.js';
import { batches, buildFiles } from '../share.js';

export async function deliver(store, job, photos) {
  const { watermark } = await store.getLuts();
  const body = h('div', { className: 'panel' });
  const dialog = h('dialog', { className: 'sheet' }, h('h2', {}, 'Compartilhar'), body,
    h('menu', {}, h('button', { onclick: () => dialog.close() }, 'Fechar')));
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();

  async function prepare(withMark) {
    body.replaceChildren(h('p', {}, 'Preparando…'));
    try {
      const files = await buildFiles(job.name, photos, withMark ? watermark : null);
      const share = navigator.canShare?.({ files: files.slice(0, 1) });
      const groups = share ? batches(files, (list) => navigator.canShare({ files: list })) : [files];
      const buttons = share
        ? groups.map((group, i) => {
          const label = groups.length > 1 ? `Enviar parte ${i + 1} de ${groups.length} (${group.length})` : `Enviar ${group.length}`;
          const button = h('button', {
            className: 'primary',
            onclick: () => navigator.share({ files: group }).then(
              () => { button.textContent = `${label} ✓`; },
              (error) => { if (error.name !== 'AbortError') button.textContent = `Não enviou: ${error.message}`; }),
          }, label);
          return button;
        })
        : files.map((file) => h('a', { className: 'button', href: imageUrl(file), download: file.name }, file.name));
      const mark = watermark && h('button', { 'aria-pressed': String(withMark), onclick: () => prepare(!withMark) }, 'Marca d’água');
      body.replaceChildren(...[mark, !share && h('p', {}, 'Este navegador não compartilha; baixe os arquivos.'), ...buttons].filter(Boolean));
    } catch (error) {
      body.replaceChildren(h('p', {}, `Não deu para preparar: ${error.message}`));
    }
  }
  prepare(Boolean(watermark));
}
