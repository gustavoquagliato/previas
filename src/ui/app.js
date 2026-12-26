// Navegação pelo endereço: '' lista, #job/<id> trabalho, #presets.
import { createStore, indexedBackend } from '../store.js';
import { releaseUrls } from './dom.js';
import { jobsScreen } from './jobs.js';
import { jobScreen } from './job.js';
import { presetsScreen } from './presets.js';

const root = document.getElementById('app');
const store = createStore(indexedBackend());

async function render(notice = '') {
  try {
    const luts = await store.getLuts();
    const [screen, id] = location.hash.slice(1).split('/');
    releaseUrls();
    if (!luts.color || !luts.bw || screen === 'presets') await presetsScreen(root, store, render, notice);
    else if (screen === 'job') await jobScreen(root, store, id, render, notice);
    else await jobsScreen(root, store);
  } catch (error) {
    root.textContent = `O app não conseguiu abrir: ${error.message}`;
  }
}

window.addEventListener('hashchange', () => render());
navigator.storage?.persist?.();
render();
