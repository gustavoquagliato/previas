// Montagem de elementos e a caixa de diálogo do app. Texto sempre como texto, nunca HTML.
export function h(tag, props = {}, ...children) {
  const element = document.createElement(tag);
  for (const [name, value] of Object.entries(props)) {
    if (name.startsWith('on')) element.addEventListener(name.slice(2), value);
    else if (name in element) element[name] = value;
    else element.setAttribute(name, value);
  }
  element.append(...children.filter(Boolean));
  return element;
}

let urls = [];
export const imageUrl = (blob) => urls[urls.push(URL.createObjectURL(blob)) - 1];
export function releaseUrls() {
  urls.forEach((url) => URL.revokeObjectURL(url));
  urls = [];
}

// Devolve o texto digitado (ou true, sem campo) e null ao cancelar.
export function ask({ title, text, value, confirm = 'OK', danger = false }) {
  return new Promise((resolve) => {
    const input = value === undefined ? null : h('input', { value, required: true, autocomplete: 'off', 'aria-label': title });
    const dialog = h('dialog', {},
      h('form', { method: 'dialog' },
        h('h2', {}, title),
        text && h('p', {}, text),
        input,
        h('menu', {},
          h('button', { type: 'button', onclick: () => dialog.close() }, 'Cancelar'),
          h('button', { value: 'ok', className: danger ? 'danger' : 'primary' }, confirm))));
    dialog.addEventListener('close', () => {
      dialog.remove();
      const typed = input?.value.trim();
      resolve(dialog.returnValue !== 'ok' || typed === '' ? null : typed ?? true);
    });
    document.body.append(dialog);
    dialog.showModal();
  });
}
