// Tela inicial: lista de trabalhos.
import { h, ask, imageUrl } from './dom.js';

const day = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short', year: 'numeric' });

export async function jobsScreen(root, store, alive = () => true) {
  const jobs = await store.listJobs();
  const rows = await Promise.all(jobs.map(async (job) => {
    const photos = await store.listPhotos(job.id);
    const cover = photos[0] ? h('img', { className: 'cover', src: imageUrl(photos[0].thumb), alt: '' }) : h('span', { className: 'cover' });
    const info = `${day.format(job.createdAt)} · ${photos.length} ${photos.length === 1 ? 'foto' : 'fotos'} · ${job.state}`;
    return h('li', {}, h('a', { href: `#job/${job.id}` }, cover, h('span', {}, h('strong', {}, job.name), h('small', {}, info))));
  }));
  if (!alive()) return;
  const create = async () => {
    const name = await ask({ title: 'Novo trabalho', value: '', confirm: 'Criar' });
    if (name) location.hash = `job/${(await store.createJob(name)).id}`;
  };
  root.replaceChildren(
    h('header', {}, h('h1', {}, 'Prévias'), h('button', { className: 'plain', onclick: () => { location.hash = 'presets'; } }, 'Presets')),
    rows.length ? h('ul', { className: 'jobs' }, ...rows) : h('p', { className: 'empty' }, 'Nenhum trabalho ainda.'),
    h('div', { className: 'bar' }, h('button', { className: 'primary', onclick: create }, 'Novo trabalho')));
}
