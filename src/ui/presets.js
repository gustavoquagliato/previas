// Importação dos dois .cube. Ficam só no aparelho.
import { h } from './dom.js';
import { parseCube } from '../core/lut.js';

export async function presetsScreen(root, store, rerender, notice = '', alive = () => true) {
  const luts = await store.getLuts();
  if (!alive()) return;
  const field = (kind, label) => {
    const input = h('input', {
      type: 'file',
      onchange: async () => {
        const file = input.files[0];
        if (!file) return;
        try {
          const text = await file.text();
          parseCube(text); // recusa arquivo errado antes de guardar
          await store.setLut(kind, text);
          rerender();
        } catch (error) {
          rerender(`${file.name}: ${error.message}`);
        }
      },
    });
    return h('label', { className: luts[kind] ? 'button' : 'button primary' }, `${label}: ${luts[kind] ? 'importado · trocar' : 'escolher .cube'}`, input);
  };
  const mark = h('input', {
    type: 'file', accept: 'image/png',
    onchange: async () => {
      if (!mark.files[0]) return;
      try {
        await store.setLut('watermark', mark.files[0]);
        rerender();
      } catch (error) {
        rerender(`Não deu para guardar: ${error.message}`);
      }
    },
  });
  const ready = luts.color && luts.bw;
  root.replaceChildren(
    h('header', {}, h('h1', {}, 'Presets'), ready && h('button', { className: 'plain', onclick: () => { location.hash = ''; } }, 'Pronto')),
    h('div', { className: 'setup' },
      h('p', {}, 'Escolha os dois arquivos do seu visual. Eles ficam só neste aparelho.'),
      field('color', 'Colorido'),
      field('bw', 'Preto e branco'),
      h('label', { className: 'button' }, `Marca d’água (opcional): ${luts.watermark ? 'trocar PNG' : 'escolher PNG'}`, mark),
      notice && h('p', { className: 'notice', role: 'status' }, notice)));
}
