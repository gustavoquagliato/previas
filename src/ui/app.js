// Navegação pelo endereço: '' lista, #job/<id> trabalho, #job/<id>/<foto> editor, #presets.
import { createStore, indexedBackend } from '../store.js';
import { releaseUrls } from './dom.js';
import { jobsScreen } from './jobs.js';
import { jobScreen } from './job.js';
import { presetsScreen } from './presets.js';
import { editorScreen } from './editor.js';

const root = document.getElementById('app');
const store = createStore(indexedBackend());

let cleanup = null; // o editor devolve o que precisa fechar

async function render(notice = '') {
  cleanup?.();
  cleanup = null;
  try {
    const luts = await store.getLuts();
    const [screen, id, photoId] = location.hash.slice(1).split('/');
    releaseUrls();
    if (!luts.color || !luts.bw || screen === 'presets') await presetsScreen(root, store, render, notice);
    else if (screen === 'job' && photoId) cleanup = await editorScreen(root, store, id, photoId);
    else if (screen === 'job') await jobScreen(root, store, id, render, notice);
    else await jobsScreen(root, store);
  } catch (error) {
    root.textContent = `O app não conseguiu abrir: ${error.message}`;
  }
}

window.addEventListener('hashchange', () => render());
navigator.storage?.persist?.();
if (!['localhost', '127.0.0.1'].includes(location.hostname)) navigator.serviceWorker?.register('sw.js');
render();
