// Editor de uma foto. Cada mudança é guardada na hora; a prévia final é
// gerada ao sair (ou em "Gerar prévias", se o app fechar antes).
import { h, ask, imageUrl } from './dom.js';
import { createRenderer, savePreview } from '../render.js';
import { copyRecipe, needsPreview, recipeOf, setBw, twinOf } from '../recipes.js';
import { pan, pinch, swipeStep, REST } from '../gestures.js';
import { defaultRecipe } from '../core/pipeline.js';

let clipboard = null;

const SLIDERS = [
  ['exposure', 'Exposição', -2, 2, 0.05],
  ['contrast', 'Contraste', -100, 100, 1],
  ['highlights', 'Realces', -100, 100, 1],
  ['shadows', 'Sombras', -100, 100, 1],
  ['temp', 'Temperatura', -100, 100, 1],
  ['tint', 'Tom', -100, 100, 1],
];

const noPageZoom = (event) => event.preventDefault();

export async function editorScreen(root, store, jobId, photoId, alive = () => true) {
  const photos = await store.listPhotos(jobId);
  if (!alive()) return;
  const index = photos.findIndex((p) => p.id === photoId);
  const photo = photos[index];
  if (!photo) {
    location.hash = `job/${jobId}`;
    return;
  }
  const renderer = await createRenderer(store);
  if (!alive()) return renderer.close();
  let recipe = recipeOf(photo);
  let changed = needsPreview(photo);
  let shown = '', original = '', running = false, queued = false, holding = false;
  let side = 1024; // menor enquanto o controle é arrastado, maior com zoom
  let view = REST; // zoom e posição

  const image = h('img', { className: 'photo', alt: `Foto ${index + 1}`, draggable: false });
  const status = h('p', { className: 'state', role: 'status' });
  const show = () => { image.src = holding && original ? original : shown; };
  let notice = null;
  const say = (text) => {
    status.textContent = text;
    clearTimeout(notice);
    notice = setTimeout(() => { status.textContent = `${index + 1} de ${photos.length}`; }, 3000);
  };

  // Uma renderização por vez; mudanças no meio viram só mais uma, a última.
  async function draw() {
    if (running) {
      queued = true;
      return;
    }
    running = true;
    do {
      queued = false;
      status.textContent = 'Ajustando…';
      try {
        const result = await renderer.render(photo, { recipe, maxSide: side });
        recipe = { ...recipe, auto: result.auto };
        URL.revokeObjectURL(shown);
        URL.revokeObjectURL(original);
        shown = URL.createObjectURL(result.blob);
        original = '';
        show();
        status.textContent = `${index + 1} de ${photos.length}`;
      } catch (error) {
        status.textContent = `Não deu para mostrar: ${error.message}`;
      }
    } while (queued);
    running = false;
  }

  // Mostra sem guardar, enquanto o dedo está no controle.
  const preview = (next) => {
    recipe = next;
    side = 640;
    draw();
  };

  const sharp = () => (view.scale > 1.5 ? 2048 : 1024);

  async function change(next) {
    recipe = next;
    side = sharp();
    changed = true;
    try {
      await store.updatePhoto(photo.id, { recipe, preview: null, previewThumb: null });
    } catch (error) {
      status.textContent = `Não deu para guardar: ${error.message}`;
      return;
    }
    refresh();
    draw();
  }

  const hold = async (on) => {
    holding = on;
    if (on && !original) {
      try {
        const result = await renderer.render(photo, { recipe, maxSide: 1024, raw: true });
        original = URL.createObjectURL(result.blob);
      } catch {
        // Sem o original, continua mostrando a editada.
      }
    }
    show();
  };
  const stage = h('div', { className: 'stage' }, image, status);
  const fingers = new Map(); // pointerId → posição em relação ao centro
  let start = null, timer = null, pinched = false;
  const at = (event) => {
    const box = stage.getBoundingClientRect();
    return { x: event.clientX - box.left - box.width / 2, y: event.clientY - box.top - box.height / 2 };
  };
  const area = () => ({ width: stage.clientWidth, height: stage.clientHeight });
  const zoom = (next) => {
    view = next;
    image.style.transform = `translate(${view.x}px, ${view.y}px) scale(${view.scale})`;
  };
  // Com zoom, pede a imagem maior para não borrar.
  const resolve = () => {
    if (side === sharp()) return;
    side = sharp();
    draw();
  };
  const release = () => {
    clearTimeout(timer);
    if (holding) hold(false);
  };
  stage.addEventListener('pointerdown', (event) => {
    stage.setPointerCapture(event.pointerId);
    fingers.set(event.pointerId, at(event));
    release();
    if (fingers.size === 1) {
      start = at(event);
      pinched = false;
      timer = setTimeout(() => hold(true), 350); // segurar mostra o original
    } else pinched = true;
  });
  stage.addEventListener('pointermove', (event) => {
    if (!fingers.has(event.pointerId)) return;
    const before = [...fingers.values()];
    const last = fingers.get(event.pointerId), now = at(event);
    fingers.set(event.pointerId, now);
    if (Math.hypot(now.x - start.x, now.y - start.y) > 10) clearTimeout(timer);
    if (fingers.size === 2) zoom(pinch(view, before, [...fingers.values()], area()));
    else if (fingers.size === 1 && !holding) zoom(pan(view, now.x - last.x, now.y - last.y, area()));
  });
  const lift = (event) => {
    if (!fingers.delete(event.pointerId)) return;
    const wasHolding = holding;
    release();
    if (fingers.size) return;
    resolve();
    if (event.type !== 'pointerup' || pinched || wasHolding || view.scale > 1) return;
    const end = at(event);
    const step = swipeStep(end.x - start.x, end.y - start.y);
    if (step && photos[index + step]) go(step);
  };
  stage.addEventListener('pointerup', lift);
  stage.addEventListener('pointercancel', lift);
  stage.addEventListener('dblclick', () => {
    zoom(view.scale > 1 ? REST : { scale: 2.5, x: 0, y: 0 });
    resolve();
  });
  stage.addEventListener('contextmenu', (event) => event.preventDefault());
  document.addEventListener('gesturestart', noPageZoom);

  const controls = [];
  const slider = (label, min, max, step, read, write) => {
    const output = h('output', {});
    const input = h('input', {
      type: 'range', min, max, step, 'aria-label': label,
      oninput: () => {
        output.textContent = input.value;
        preview(write(Number(input.value)));
      },
      onchange: () => change(write(Number(input.value))),
    });
    controls.push(() => {
      input.value = read();
      output.textContent = input.value;
    });
    return h('label', { className: 'slider' }, h('span', {}, label), output, input);
  };
  const toggle = (label, on, next) => {
    const button = h('button', { onclick: () => change(next()) }, label);
    controls.push(() => button.setAttribute('aria-pressed', String(on())));
    return button;
  };
  const cropTo = (ratio) => ({ ...recipe, crop: ratio && { ratio, cx: recipe.crop?.cx ?? 0.5, cy: recipe.crop?.cy ?? 0.5 } });

  const adjust = SLIDERS.map(([key, label, min, max, step]) =>
    slider(label, min, max, step, () => recipe.adjust[key], (v) => ({ ...recipe, adjust: { ...recipe.adjust, [key]: v } })));
  const position = slider('Posição do corte', 0, 1, 0.01, () => recipe.crop?.cx ?? 0.5,
    (v) => ({ ...recipe, crop: recipe.crop && { ...recipe.crop, cx: v, cy: v } }));
  controls.push(() => { position.hidden = !recipe.crop; });
  const angle = slider('Girar', -10, 10, 0.5, () => recipe.angle, (v) => ({ ...recipe, angle: v }));

  const paste = h('button', { onclick: () => change(copyRecipe(clipboard, recipe)).then(() => say('Ajustes colados.')) }, 'Colar ajustes');
  const clean = () => ({ ...defaultRecipe(), auto: recipe.auto });
  const reset = h('button', { onclick: () => change(clean()).then(() => say('Ajustes desfeitos.')) }, 'Desfazer ajustes');
  // Sem nada mudado, o botão fica apagado em vez de parecer quebrado.
  controls.push(() => { reset.disabled = JSON.stringify(recipe, ['bw', 'grain', 'adjust', 'crop', 'angle', 'ratio', 'cx', 'cy', 'exposure', 'contrast', 'temp', 'tint', 'highlights', 'shadows']) === JSON.stringify(clean(), ['bw', 'grain', 'adjust', 'crop', 'angle', 'ratio', 'cx', 'cy', 'exposure', 'contrast', 'temp', 'tint', 'highlights', 'shadows']); });
  const twinButton = h('button', { onclick: () => keepBoth() });
  controls.push(() => { twinButton.textContent = recipe.bw ? 'Duplicar colorida' : 'Duplicar em PB'; });
  controls.push(() => { paste.disabled = !clipboard; });
  const refresh = () => controls.forEach((update) => update());

  let leaving = false;
  const leave = async (to) => {
    if (leaving) return;
    leaving = true;
    root.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    status.textContent = 'Salvando…';
    try {
      if (changed) await savePreview(store, renderer, photo);
    } catch {
      // Fica sem prévia; "Gerar prévias" tenta de novo.
    }
    if (alive()) location.hash = to;
  };
  const go = (step) => leave(`job/${jobId}/${photos[index + step].id}`);

  const keepBoth = async () => {
    const twin = twinOf(photo, recipe);
    const name = twin.recipe.bw ? 'PB' : 'colorida';
    const result = await store.addPhoto(jobId, twin);
    say(result.added ? `Cópia ${name} criada na grade do trabalho.` : result.reason === 'full' ? 'Armazenamento cheio.' : `Essa cópia ${name} já existe.`);
  };
  const remove = async () => {
    if (!(await ask({ title: 'Excluir esta foto?', text: 'O original continua no Fotos.', confirm: 'Excluir', danger: true }))) return;
    await store.deletePhotos([photo.id]);
    location.hash = `job/${jobId}`;
  };

  root.replaceChildren(
    h('header', {},
      h('button', { className: 'plain', onclick: () => leave(`job/${jobId}`) }, 'Pronto'),
      h('h1', {}, ''),
      h('button', { className: 'plain', disabled: index === 0, onclick: () => go(-1) }, 'Anterior'),
      h('button', { className: 'plain', disabled: index === photos.length - 1, onclick: () => go(1) }, 'Próxima')),
    stage,
    h('div', { className: 'panel' },
      h('div', { className: 'chips' },
        toggle('PB', () => recipe.bw, () => setBw(recipe, !recipe.bw)),
        toggle('Grão', () => recipe.grain, () => ({ ...recipe, grain: !recipe.grain })),
        toggle('Inteira', () => !recipe.crop, () => cropTo(null)),
        toggle('4:5', () => recipe.crop?.ratio === '4:5', () => cropTo('4:5')),
        toggle('9:16', () => recipe.crop?.ratio === '9:16', () => cropTo('9:16'))),
      position,
      angle,
      ...adjust,
      h('h2', { className: 'section' }, 'Esta foto'),
      h('div', { className: 'two' },
        h('button', { onclick: () => { clipboard = structuredClone(recipe); refresh(); say('Ajustes copiados. Abra outra foto e toque em Colar.'); } }, 'Copiar ajustes'),
        paste,
        reset,
        twinButton,
        h('button', { className: 'danger wide', onclick: remove }, 'Excluir foto'))));
  refresh();
  draw();

  return () => {
    clearTimeout(timer);
    document.removeEventListener('gesturestart', noPageZoom);
    renderer.close();
    URL.revokeObjectURL(shown);
    URL.revokeObjectURL(original);
  };
}
