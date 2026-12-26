// Guarda só os arquivos do app, para abrir sem internet. Fotos e LUTs ficam no IndexedDB.
// Mudou algum arquivo? node tools/sw-version.mjs (o teste cobra).
// A versão nova vale depois de fechar o app por completo e abrir de novo.
const CACHE = 'previas-bfdd351423';
const FILES = [
  './',
  'index.html',
  'app.css',
  'manifest.json',
  'icons/icon-180.png',
  'icons/icon-512.png',
  'src/core/auto.js',
  'src/core/blur.js',
  'src/core/cache.js',
  'src/core/effects.js',
  'src/core/geometry.js',
  'src/core/lut.js',
  'src/core/meta.js',
  'src/core/mix.js',
  'src/core/pipeline.js',
  'src/core/soft.js',
  'src/gestures.js',
  'src/import.js',
  'src/latest.js',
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
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: 'reload' })))));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
});
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(caches.match(event.request, { ignoreSearch: true }).then((hit) => hit ?? fetch(event.request)));
});
