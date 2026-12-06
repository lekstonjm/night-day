export const $ = (s) => document.querySelector(s);

export function h(tag, attrs = {}, text) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  if (text != null) el.textContent = text;
  return el;
}

export const fmtMoney = (v) => v.toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });

export function toast(msg, kind = '') {
  const box = $('#toasts');
  const t = h('div', { class: 'toast ' + kind }, msg);
  box.appendChild(t);
  while (box.children.length > 3) box.firstChild.remove();
  setTimeout(() => t.classList.add('out'), 2600);
  setTimeout(() => t.remove(), 3100);
}

let modalClose = null;
export function modal(content, buttons = [], { wide = false, onClose } = {}) {
  const root = $('#modal');
  root.innerHTML = '';
  root.className = 'modal-root open';
  const card = h('div', { class: 'modal' + (wide ? ' wide' : '') });
  card.appendChild(content);
  if (buttons.length) {
    const row = h('div', { class: 'modal-btns' });
    for (const b of buttons) {
      const el = h('button', { class: 'btn ' + (b.cls || '') });
      el.innerHTML = b.label;
      el.onclick = b.onClick;
      row.appendChild(el);
    }
    card.appendChild(row);
  }
  root.appendChild(card);
  modalClose = onClose || null;
  root.onclick = (e) => {
    if (e.target === root && onClose) { closeModal(); onClose(); }
  };
}
export function closeModal() {
  const root = $('#modal');
  root.className = 'modal-root';
  root.innerHTML = '';
  modalClose = null;
}

export function popMenu(x, y, title, items, above = false) {
  closePop();
  const pop = h('div', { class: 'popmenu' });
  pop.appendChild(h('div', { class: 'pm-title' }, title));
  for (const it of items) {
    const b = h('button', { class: 'pm-item' });
    b.innerHTML = it.label;
    b.onclick = (e) => { e.stopPropagation(); closePop(); it.onClick(); };
    pop.appendChild(b);
  }
  document.body.appendChild(pop);
  const r = pop.getBoundingClientRect();
  const px = Math.min(Math.max(8, x - r.width / 2), innerWidth - r.width - 8);
  let py = above ? y - r.height : y + 12;
  if (py + r.height > innerHeight - 8) py = y - r.height - 12;
  pop.style.left = px + 'px';
  pop.style.top = Math.max(8, py) + 'px';
  setTimeout(() => document.addEventListener('pointerdown', outside, { once: true }), 0);
  function outside(e) { if (!pop.contains(e.target)) closePop(); else document.addEventListener('pointerdown', outside, { once: true }); }
}
window.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePop(); });
export function closePop() {
  document.querySelectorAll('.popmenu').forEach((p) => p.remove());
}
