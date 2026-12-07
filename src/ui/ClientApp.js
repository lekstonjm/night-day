// Mode client (multijoueur) : on choisit une boisson sur son téléphone, un QR code s’affiche
// pour le barista ; on scanne ensuite le QR de la boisson servie pour la boire.
import { RECIPES, recipesForMode } from '../data/recipes.js';
import { VESSELS } from '../data/vessels.js';
import { $, h, toast, fmtMoney } from './dom.js';
import { encodePayload, qrCanvas, Scanner, decodePayload, unpackDrink } from '../multi/qr.js';
import { DrinkView } from '../drink/DrinkView.js';
import { audio } from '../audio/audio.js';

export class ClientApp {
  constructor({ onQuit }) {
    this.onQuit = onQuit;
    this.root = $('#client');
    this.root.classList.remove('hidden');
    this.mode = localStorage.getItem('nd-mode') || (new Date().getHours() >= 18 || new Date().getHours() < 5 ? 'night' : 'day');
    this.name = localStorage.getItem('nd-name') || '';
    this.history = JSON.parse(localStorage.getItem('nd-history') || '[]');
    this.renderMenu();
  }

  setTheme() {
    document.body.classList.toggle('night', this.mode === 'night');
    document.body.classList.toggle('day', this.mode === 'day');
  }

  renderMenu() {
    this.setTheme();
    const r = this.root;
    r.innerHTML = `
      <header class="c-head"><button class="icon-btn" id="c-back">←</button><h1>La carte</h1><button class="icon-btn" id="c-scan" title="Scanner ma boisson">📷</button></header>
      <div class="tabs"><button data-m="day" class="${this.mode === 'day' ? 'on' : ''}">☀️ Coffee shop</button><button data-m="night" class="${this.mode === 'night' ? 'on' : ''}">🌙 Cocktails</button></div>
      <label class="c-name">Votre prénom <input id="c-name" maxlength="16" value="${this.name}" placeholder="ex. Camille"></label>
      <div class="c-list"></div>
      ${this.history.length ? '<h3 class="c-h3">Mes boissons</h3><div class="c-hist"></div>' : ''}`;
    $('#c-back').onclick = () => this.onQuit();
    $('#c-scan').onclick = () => this.scanDrink();
    r.querySelectorAll('.tabs button').forEach((b) => { b.onclick = () => { this.mode = b.dataset.m; this.renderMenu(); }; });
    $('#c-name').oninput = (e) => { this.name = e.target.value.trim(); localStorage.setItem('nd-name', this.name); };
    const list = r.querySelector('.c-list');
    for (const id of recipesForMode(this.mode)) {
      const rc = RECIPES[id];
      const card = h('button', { class: 'c-item' });
      card.innerHTML = `<div class="c-i-top"><b>${rc.name}</b><span>${fmtMoney(rc.price)}</span></div><p>${rc.desc}</p><small>${VESSELS[rc.vessel].label}</small>`;
      card.onclick = () => this.order(id);
      list.appendChild(card);
    }
    const hist = r.querySelector('.c-hist');
    if (hist) for (const d of this.history.slice(0, 6)) {
      const b = h('button', { class: 'chip' }, `${d.recipe} ${'★'.repeat(d.stars || 0)}`);
      b.onclick = () => this.drink(d);
      hist.appendChild(b);
    }
  }

  async order(recipeId) {
    audio.init();
    if (!this.name) { toast('Indiquez votre prénom pour le barista', 'warn'); $('#c-name').focus(); return; }
    const rc = RECIPES[recipeId];
    const id = Math.random().toString(36).slice(2, 8);
    const url = encodePayload('o', { i: id, r: recipeId, n: this.name });
    const r = this.root;
    r.innerHTML = `
      <header class="c-head"><button class="icon-btn" id="c-back">←</button><h1>Ma commande</h1><span></span></header>
      <div class="c-order">
        <div class="c-o-name">${rc.name}</div>
        <div class="c-o-for">pour ${this.name}</div>
        <div class="qr-holder big"></div>
        <p>Montrez ce QR code au barista.<br>Quand votre boisson est prête, scannez le QR code qu’il vous présente.</p>
        <button class="btn accent big" id="c-get">📷 Récupérer ma boisson</button>
      </div>`;
    $('#c-back').onclick = () => this.renderMenu();
    $('#c-get').onclick = () => this.scanDrink();
    const c = await qrCanvas(url, Math.min(innerWidth - 60, 340));
    r.querySelector('.qr-holder').appendChild(c);
    try { await navigator.wakeLock?.request('screen'); } catch { /* */ }
  }

  scanDrink() {
    audio.init();
    new Scanner((text) => {
      const p = decodePayload(text);
      if (!p || p.kind !== 'd') return toast('Ce n’est pas un QR code de boisson', 'warn');
      audio.sfx('scan');
      const d = unpackDrink(p.data);
      this.history = [d, ...this.history.filter((x) => x.id !== d.id)].slice(0, 12);
      localStorage.setItem('nd-history', JSON.stringify(this.history));
      this.drink(d);
    }, { title: 'Scanner ma boisson' });
  }

  drink(d) {
    new DrinkView(d, { onClose: () => this.renderMenu() });
  }
}
