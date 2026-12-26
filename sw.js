// Guarda só os arquivos do app, para abrir sem internet. Fotos e LUTs ficam no IndexedDB.
// Mudou algum arquivo? Suba a versão.
const CACHE = 'previas-v1';
const FILES = [
  './',
  'index.html',
  'app.css',
  'manifest.json',
  'icons/icon-180.png',
  'icons/icon-512.png',
  'src/core/auto.js',
  'src/core/blur.js',
  'src/core/effects.js',
  'src/core/geometry.js',
  'src/core/lut.js',
  'src/core/meta.js',
  'src/core/mix.js',
  'src/core/pipeline.js',
  'src/core/soft.js',
  'src/import.js',
  'src/queue.js',
  'src/recipes.js',
  'src/render.js',
  'src/share.js',
  'src/store.js',
  'src/ui/app.js',
  'src/ui/deliver.js',
  'src/ui/dom.js',
  'src/ui/editor.js',
  'src/ui/job.js',
  'src/ui/jobs.js',
  'src/ui/presets.js',
  'src/worker.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
});
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(caches.match(event.request, { ignoreSearch: true }).then((hit) => hit ?? fetch(event.request)));
});
