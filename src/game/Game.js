import { BarScene } from '../scene/BarScene.js';
import { STATIONS, ACTIONS, stationActions, actionLabel } from '../data/stations.js';
import { INGREDIENTS } from '../data/ingredients.js';
import { RECIPES, recipesForMode, flatSteps } from '../data/recipes.js';
import { VESSELS } from '../data/vessels.js';
import { Drink, evaluate, progress } from './drink.js';
import { audio } from '../audio/audio.js';
import { Scanner, decodePayload, encodePayload, packDrink, qrCanvas } from '../multi/qr.js';
import { DrinkView } from '../drink/DrinkView.js';
import { $, h, toast, modal, closeModal, popMenu, closePop, fmtMoney } from '../ui/dom.js';

const NAMES = ['Camille', 'Léon', 'Inès', 'Hugo', 'Margaux', 'Arthur', 'Zoé', 'Jules', 'Louise', 'Gabriel', 'Chloé', 'Raphaël', 'Alma', 'Victor', 'Jeanne', 'Sacha', 'Lina', 'Noé', 'Rose', 'Basile', 'Anouk', 'Félix', 'Elsa', 'Oscar'];
const SERVICE_LEN = 200; // secondes
const MAX_ORDERS = 4;

let orderUid = 1;

export class Game {
  constructor({ type, onQuit, startMode = 'day' }) {
    this.type = type; // 'solo' | 'bar'
    this.onQuit = onQuit;
    this.mode = 'day';
    this.dayNum = 1;
    this.money = 0;
    this.orders = [];
    this.slots = [null, null, null];
    this.active = 0;
    this.stationBusy = {};
    this.now = 0;
    this.paused = false;
    this.help = localStorage.getItem('nd-help') !== '0';
    this.stats = this.freshStats();

    document.body.classList.add('in-game');
    window.__nd = { RECIPES, flatSteps };
    this.scene = new BarScene($('#stage'));
    this.scene.onPick = (p, x, y) => this.onPick(p, x, y);
    this.scene.onHover = (p, x, y) => this.onHover(p, x, y);
    this.scene.onFrame = (dt) => this.frame(dt);
    this.buildHud();
    this.setMode(startMode, true);
    if (type === 'solo') this.startService(true);
    else this.introBar();
  }

  freshStats() { return { served: 0, lost: 0, stars: 0, earned: 0 }; }

  // ——————————————————— HUD ———————————————————
  buildHud() {
    const hud = $('#hud');
    hud.classList.remove('hidden');
    hud.innerHTML = `
      <div class="topbar">
        <button class="icon-btn" id="b-quit" title="Menu">☰</button>
        <div class="clock"><span id="h-mode">☀️</span> <span id="h-time">08:00</span><div class="svc"><i id="h-svc"></i></div></div>
        <div class="money" id="h-money">0,00 €</div>
        <div class="spacer"></div>
        ${this.type === 'bar' ? '<button class="btn small accent" id="b-scan">📷 Scanner une commande</button><button class="icon-btn" id="b-switch" title="Jour / Nuit">🌙</button>' : ''}
        <button class="icon-btn" id="b-book" title="Recettes">📖</button>
        <button class="icon-btn" id="b-music" title="Musique">♫</button>
      </div>
      <div class="tickets" id="tickets"></div>
      <div class="guide" id="guide"></div>
      <div class="viewbar">
        <button class="btn small" id="b-view">🫙 Étagères</button>
        <div class="zoom"><button class="icon-btn" id="b-zin" title="Zoomer">＋</button><button class="icon-btn" id="b-zout" title="Dézoomer">－</button></div>
      </div>
      <div class="held hidden" id="held"></div>
      <div class="bottom">
        <div class="steps" id="steps"></div>
        <div class="bottom-row">
          <div class="slots" id="slots"></div>
          <div class="actions">
            <button class="btn ghost" id="b-undo" title="Annuler la dernière étape">↶</button>
            <button class="btn ghost" id="b-trash" title="Jeter">🗑</button>
            <button class="btn accent" id="b-serve">Servir</button>
          </div>
        </div>
      </div>`;
    $('#b-quit').onclick = () => this.pauseMenu();
    $('#b-book').onclick = () => this.recipeBook();
    $('#b-music').onclick = () => { audio.setMusic(!audio.musicOn); $('#b-music').classList.toggle('off', !audio.musicOn); };
    $('#b-music').classList.toggle('off', !audio.musicOn);
    $('#b-undo').onclick = () => this.undo();
    $('#b-trash').onclick = () => this.trash();
    $('#b-serve').onclick = () => this.serve();
    $('#b-view').onclick = () => (this.scene.view === 'shelf' ? this.toCounter() : this.toShelf());
    $('#b-zin').onclick = () => this.scene.setZoom(this.scene.zoom * 1.2);
    $('#b-zout').onclick = () => this.scene.setZoom(this.scene.zoom / 1.2);
    if (this.type === 'bar') {
      $('#b-scan').onclick = () => this.scanOrder();
      $('#b-switch').onclick = () => this.switchAmbiance(this.mode === 'day' ? 'night' : 'day');
    }
    this.floatLayer = $('#float-layer');
    this.hoverEl = h('div', { class: 'hover-label hidden' });
    this.floatLayer.appendChild(this.hoverEl);
    this.rings = {};
    this.tags = {};
    this.renderAll();
  }

  renderAll() { this.renderTickets(); this.renderSlots(); this.renderGuide(); this.renderTop(); }

  renderTop() {
    $('#h-money').textContent = fmtMoney(this.money);
    $('#h-mode').textContent = this.mode === 'day' ? '☀️' : '🌙';
    if (this.type === 'bar') $('#b-switch').textContent = this.mode === 'day' ? '🌙' : '☀️';
  }

  renderTickets() {
    const box = $('#tickets');
    box.innerHTML = '';
    if (!this.orders.length) {
      box.appendChild(h('div', { class: 'ticket empty' }, this.type === 'bar' ? 'Aucune commande — scannez le QR code d’un client' : (this.serviceOver ? 'Service terminé' : 'En attente de clients…')));
      return;
    }
    for (const o of this.orders) {
      const r = RECIPES[o.recipe];
      const slotIdx = this.slots.findIndex((d) => d && d.target === o.id);
      const t = h('div', { class: 'ticket' + (slotIdx === this.active && slotIdx >= 0 ? ' active' : '') + (o.source === 'qr' ? ' qr' : '') });
      t.innerHTML = `
        <div class="t-head"><span class="t-name">${o.name}</span>${slotIdx >= 0 ? `<span class="t-slot">P${slotIdx + 1}</span>` : ''}</div>
        <div class="t-drink">${r.name}</div>
        <div class="t-meta">${VESSELS[r.vessel].label} · ${fmtMoney(r.price)}</div>
        ${o.max ? '<div class="patience"><i></i></div>' : '<div class="t-wait"></div>'}`;
      t.onclick = () => this.assign(o.id);
      o.el = t;
      box.appendChild(t);
    }
    this.updatePatience();
  }

  updatePatience() {
    for (const o of this.orders) {
      if (!o.el) continue;
      if (o.max) {
        const f = Math.max(0, o.patience / o.max);
        const bar = o.el.querySelector('.patience i');
        bar.style.width = f * 100 + '%';
        bar.style.background = f > 0.5 ? 'var(--ok)' : f > 0.25 ? 'var(--warn)' : 'var(--bad)';
      } else {
        const w = Math.floor(this.now - o.t0);
        o.el.querySelector('.t-wait').textContent = `attend depuis ${Math.floor(w / 60)}:${String(w % 60).padStart(2, '0')}`;
      }
    }
  }

  renderSlots() {
    const box = $('#slots');
    box.innerHTML = '';
    this.slots.forEach((d, i) => {
      const target = d?.target ? this.orders.find((o) => o.id === d.target) : null;
      const el = h('button', { class: 'slot' + (i === this.active ? ' active' : '') + (d && d.busyUntil > this.now ? ' busy' : '') });
      el.innerHTML = `<b>P${i + 1}</b><span>${d?.vessel ? VESSELS[d.vessel].label : 'vide'}</span><small>${target ? RECIPES[target.recipe].name : d?.steps.length ? d.steps.length + ' étape(s)' : '—'}</small><i class="slot-prog"></i>`;
      el.onclick = () => this.selectSlot(i);
      box.appendChild(el);
      this.scene.setSlot(i, d, i === this.active);
    });
    const d = this.slots[this.active];
    const steps = $('#steps');
    steps.innerHTML = '';
    if (d) {
      if (d.vessel) steps.appendChild(h('span', { class: 'chip vessel' }, VESSELS[d.vessel].label));
      d.steps.forEach((s) => steps.appendChild(h('span', { class: 'chip' }, actionLabel(s))));
      if (d.pending) steps.appendChild(h('span', { class: 'chip pending' }, actionLabel(d.pending) + '…'));
    } else {
      steps.appendChild(h('span', { class: 'chip hint' }, 'Prenez un verre ou une tasse sur le rack pour commencer'));
    }
  }

  renderGuide() {
    const g = $('#guide');
    const d = this.slots[this.active];
    const o = d?.target ? this.orders.find((x) => x.id === d.target) : null;
    if (!o) {
      g.innerHTML = this.help ? '<div class="g-hint">Touchez un ticket pour l’associer au poste actif, puis suivez la recette.</div>' : '';
      g.classList.toggle('hidden', !this.help);
      return;
    }
    g.classList.remove('hidden');
    const r = RECIPES[o.recipe];
    const prog = progress(d, o.recipe);
    let lastGroup = -1;
    const items = prog.map((p) => {
      const sep = p.group !== lastGroup ? '' : ' grouped';
      lastGroup = p.group;
      const lbl = this.help ? actionLabel(p.action) : '•••';
      return `<li class="${p.done ? 'done' : ''}${sep}" data-a="${p.action}">${lbl}<em>${this.whereIs(p.action)}</em></li>`;
    }).join('');
    const vOk = d.vessel === r.vessel;
    g.innerHTML = `<div class="g-title">${r.name}</div><div class="g-desc">${r.desc}</div>
      <ol><li class="${vOk ? 'done' : ''}">${VESSELS[r.vessel].label}<em>rack</em></li>${items}</ol>
      <div class="g-note">Les étapes indentées se font dans n’importe quel ordre. Touchez une étape pour la trouver.</div>`;
    g.querySelectorAll('li[data-a]').forEach((li) => { li.onclick = () => this.locate(li.dataset.a); });
  }

  whereIs(action) {
    const a = ACTIONS[action];
    if (a.ingredient) return 'étagère';
    return STATIONS[a.station]?.label.toLowerCase() || '';
  }

  // ——————————————————— Interaction ———————————————————
  onHover(p, x, y) {
    if (!p || p.type === 'slot') { this.hoverEl.classList.add('hidden'); return; }
    const label = p.type === 'ingredient' ? INGREDIENTS[p.id].label : STATIONS[p.id].label;
    this.hoverEl.textContent = label;
    this.hoverEl.style.left = x + 'px';
    this.hoverEl.style.top = y - 28 + 'px';
    this.hoverEl.classList.remove('hidden');
  }

  onPick(p, x, y) {
    audio.init();
    closePop();
    if (!p) { if (this.scene.held) this.putBack(); return; }
    if (p.type === 'ingredient') {
      if (this.heldId === p.id) return this.addHeld();
      if (this.scene.view !== 'shelf') this.toShelf(this.scene.ingredientX(p.id));
      return this.pickUp(p.id);
    }
    if (this.scene.view === 'shelf') this.toCounter();
    if (p.type === 'slot') return this.selectSlot(p.id);
    const acts = stationActions(p.id, this.mode);
    if (acts.length === 1) return this.doAction(acts[0], x, y);
    const st = STATIONS[p.id];
    const busy = this.stationBusy[p.id] > this.now;
    popMenu(x, y, st.label + (busy ? ' (occupé)' : ''), acts.map((a) => ({
      label: ACTIONS[a].label + (ACTIONS[a].dur ? ` <small>${ACTIONS[a].dur}s</small>` : ''),
      onClick: () => this.doAction(a, x, y),
    })));
    audio.sfx('click');
  }

  selectSlot(i) {
    this.active = i;
    audio.sfx('click');
    this.renderAll();
  }

  assign(orderId) {
    audio.init();
    let d = this.slots[this.active];
    // une commande ne peut être associée qu’à un poste
    this.slots.forEach((s) => { if (s && s.target === orderId) s.target = null; });
    if (!d) d = this.slots[this.active] = new Drink();
    d.target = orderId;
    audio.sfx('click');
    this.renderAll();
  }

  doAction(actionId, x, y) {
    const a = ACTIONS[actionId];
    let d = this.slots[this.active];
    if (a.vessel) {
      if (d && d.vessel && d.steps.length) return toast('Ce poste a déjà un contenant entamé — jetez-le ou changez de poste', 'warn');
      if (!d) d = this.slots[this.active] = new Drink();
      d.add(actionId);
      audio.sfx('glass');
      this.floatText(`+ ${VESSELS[a.vessel].label}`, x, y);
      this.renderAll();
      return;
    }
    if (!d || !d.vessel) {
      this.scene.flash({ type: 'station', id: 'rack' });
      return toast('Prenez d’abord un verre ou une tasse sur le rack', 'warn');
    }
    if (d.busyUntil > this.now) return toast('Ce poste est occupé, patientez ou changez de poste', 'warn');
    const sid = a.station;
    if (a.dur && this.stationBusy[sid] > this.now) return toast(`${STATIONS[sid]?.label || 'Le poste'} est déjà utilisé`, 'warn');
    const pick = a.ingredient ? { type: 'ingredient', id: sid } : { type: 'station', id: sid };
    this.scene.flash(pick);
    audio.sfx(a.sfx || 'click');
    this.floatText('+ ' + actionLabel(actionId), x, y);
    if (a.dur) {
      d.busyUntil = this.now + a.dur;
      d.pending = actionId;
      d.pendingStart = this.now;
      d.pendingStation = pick;
      this.stationBusy[sid] = this.now + a.dur;
      if (['espresso', 'steam', 'kettle', 'smoke', 'tea'].includes(sid)) this.scene.puff(pick.type, sid, sid === 'smoke' ? '#9a9a9a' : '#ffffff');
    } else {
      d.add(actionId);
    }
    this.renderAll();
  }

  floatText(text, x, y) {
    if (x == null) return;
    const el = h('div', { class: 'float-text' }, text);
    el.style.left = x + 'px'; el.style.top = y + 'px';
    this.floatLayer.appendChild(el);
    setTimeout(() => el.remove(), 1100);
  }

  undo() {
    const d = this.slots[this.active];
    if (!d || d.busyUntil > this.now) return;
    if (d.steps.length) d.undo();
    else if (d.vessel) d.vessel = null;
    audio.sfx('click');
    this.renderAll();
  }

  trash() {
    const d = this.slots[this.active];
    if (!d) return;
    const target = d.target;
    this.slots[this.active] = target ? Object.assign(new Drink(), { target }) : null;
    audio.sfx('pour');
    this.renderAll();
  }

  serve() {
    audio.init();
    const d = this.slots[this.active];
    if (!d || !d.vessel || !d.steps.length) return toast('Rien à servir sur ce poste', 'warn');
    if (d.busyUntil > this.now) return toast('Préparation en cours…', 'warn');
    if (!d.target || !this.orders.find((o) => o.id === d.target)) {
      if (!this.orders.length) return toast('Aucune commande à servir', 'warn');
      const r = $('#b-serve').getBoundingClientRect();
      popMenu(r.left, r.top - 10, 'Servir à…', this.orders.map((o) => ({
        label: `${o.name} — ${RECIPES[o.recipe].name}`,
        onClick: () => { d.target = o.id; this.serve(); },
      })), true);
      return;
    }
    const o = this.orders.find((x) => x.id === d.target);
    const res = evaluate(d, o.recipe);
    const r = RECIPES[o.recipe];
    const patienceF = o.max ? Math.max(0, o.patience / o.max) : 1;
    let earned = 0, tip = 0;
    if (res.stars > 0) {
      earned = r.price * (0.4 + 0.6 * res.score);
      tip = r.price * 0.12 * res.stars * (0.4 + 0.6 * patienceF);
    }
    this.money += earned + tip;
    this.stats.served++; this.stats.stars += res.stars; this.stats.earned += earned + tip;
    audio.sfx(res.stars > 0 ? 'coin' : 'fail');
    if (res.stars === 3) audio.sfx('ding');
    const visual = d.visual();
    this.orders = this.orders.filter((x) => x.id !== o.id);
    this.slots[this.active] = null;
    this.renderAll();
    this.showResult(o, r, res, earned, tip, visual);
  }

  showResult(o, r, res, earned, tip, visual) {
    const stars = '★'.repeat(res.stars) + '☆'.repeat(3 - res.stars);
    const qr = o.source === 'qr';
    const body = h('div', { class: 'result' });
    body.innerHTML = `
      <div class="r-stars s${res.stars}">${stars}</div>
      <div class="r-title">${r.name}</div>
      <div class="r-for">pour ${o.name}</div>
      <ul class="r-notes">${res.notes.map((n) => `<li>${n}</li>`).join('')}</ul>
      <div class="r-money">${res.stars ? `${fmtMoney(earned)} <span>+ pourboire ${fmtMoney(tip)}</span>` : 'Boisson refusée — remboursée'}</div>
      ${qr ? '<div class="r-qr"><div class="qr-holder"></div><p>Le client scanne ce QR code pour recevoir sa boisson</p></div>' : ''}`;
    const payload = { id: o.id, recipe: r.name, name: o.name, stars: res.stars, visual, mode: this.mode };
    this.paused = true;
    const buttons = [
      { label: '🥂 Déguster', onClick: () => { closeModal(); this.taste(payload); }, cls: 'ghost' },
      { label: 'Continuer', onClick: () => { closeModal(); this.paused = false; this.checkEnd(); }, cls: 'accent' },
    ];
    modal(body, buttons, { onClose: () => { this.paused = false; } });
    if (qr) {
      qrCanvas(encodePayload('d', packDrink(payload)), 280).then((c) => body.querySelector('.qr-holder').appendChild(c));
    }
  }

  taste(payload) {
    this.paused = true;
    new DrinkView(payload, { onClose: () => { this.paused = false; this.checkEnd(); } });
  }


  // ——————————————————— Étagères & prise en main ———————————————————
  toShelf(x) {
    this.scene.enterShelf(x);
    $('#b-view').textContent = '← Comptoir';
    document.body.classList.add('shelf-view');
    audio.sfx('click');
  }

  toCounter() {
    this.putBack(true);
    this.scene.exitShelf();
    $('#b-view').textContent = '🫙 Étagères';
    document.body.classList.remove('shelf-view');
  }

  neededActions() {
    const d = this.slots[this.active];
    const o = d?.target ? this.orders.find((x) => x.id === d.target) : null;
    if (!o) return new Set();
    return new Set(progress(d, o.recipe).filter((p) => !p.done).map((p) => p.action));
  }

  pickUp(id) {
    this.scene.pickup(id);
    this.heldId = id;
    audio.sfx(INGREDIENTS[id].kind === 'tin' ? 'beans' : 'glass');
    const ing = INGREDIENTS[id];
    const needed = this.neededActions().has(id);
    const kind = { tin: ing.prep ? 'Grains / feuilles' : 'Boîte', jar: 'Bocal', carton: 'Bouteille de lait', bottle: 'Bouteille', fruit: 'Fruits frais', egg: 'Œufs frais' }[ing.kind];
    const el = $('#held');
    el.innerHTML = `
      <div class="hd-kind">${kind}${needed ? '<span class="hd-need">dans la recette</span>' : ''}</div>
      <div class="hd-name">${ing.label}</div>
      ${ing.note ? `<div class="hd-note">${ing.note}</div>` : ''}
      <div class="hd-btns"><button class="btn ghost" id="hd-back">Reposer</button><button class="btn accent" id="hd-add">Ajouter · P${this.active + 1}</button></div>`;
    el.classList.remove('hidden');
    el.querySelector('#hd-back').onclick = () => this.putBack();
    el.querySelector('#hd-add').onclick = () => this.addHeld();
  }

  addHeld() {
    const id = this.heldId;
    if (!id) return;
    const before = this.slots[this.active]?.steps.length ?? -1;
    const r = $('#hd-add')?.getBoundingClientRect();
    this.doAction(id, r ? r.left + r.width / 2 : innerWidth / 2, r ? r.top : innerHeight / 2);
    const after = this.slots[this.active]?.steps.length ?? -1;
    if (after !== before || this.slots[this.active]?.pending) this.putBack();
  }

  putBack(silent) {
    if (!this.heldId) return;
    this.scene.release();
    this.heldId = null;
    $('#held').classList.add('hidden');
    if (!silent) audio.sfx('tick');
  }

  // Touche une étape du guide : on montre où elle se trouve
  locate(action) {
    const a = ACTIONS[action];
    if (a.ingredient) {
      this.toShelf(this.scene.ingredientX(action));
      this.pickUp(action);
    } else {
      if (this.scene.view === 'shelf') this.toCounter();
      const st = STATIONS[a.station];
      this.scene.focusOn(st.x);
      this.scene.flash({ type: 'station', id: a.station });
    }
  }

  // Étiquettes lisibles sous les ingrédients (vue étagères), recette en cours mise en avant
  updateTags() {
    const show = this.scene.view === 'shelf' && !this.heldId;
    const needed = show ? this.neededActions() : null;
    for (const [id, ing] of Object.entries(INGREDIENTS)) {
      const visible = show && (ing.mode === 'both' || ing.mode === this.mode) && id !== this.heldId;
      let t = this.tags[id];
      if (!visible) { if (t) t.style.display = 'none'; continue; }
      if (!t) { t = this.tags[id] = h('div', { class: 'shelf-tag' }, ing.short); this.floatLayer.appendChild(t); }
      const p = this.scene.project('ingredient', id, -0.02);
      if (!p || !p.visible) { t.style.display = 'none'; continue; }
      t.style.display = '';
      t.style.left = p.x + 'px'; t.style.top = p.y + 'px';
      t.classList.toggle('need', needed.has(id));
    }
  }

  // ——————————————————— Multijoueur ———————————————————
  introBar() {
    const body = h('div');
    body.innerHTML = `<h2>Mode barista</h2>
      <p>Les clients commandent sur leur téléphone (menu <b>Client</b> de l’app) : un QR code s’affiche.</p>
      <ol class="howto"><li>Touchez <b>📷 Scanner une commande</b> et visez leur QR code.</li>
      <li>Préparez la boisson selon la recette.</li><li>Servez : un QR code apparaît, le client le scanne et boit sa boisson en inclinant son téléphone.</li></ol>
      <p class="muted">Basculez entre coffee shop et bar à cocktails avec 🌙 / ☀️.</p>`;
    modal(body, [{ label: 'Ouvrir le bar', cls: 'accent', onClick: closeModal }]);
  }

  scanOrder() {
    audio.init();
    this.paused = true;
    new Scanner((text) => {
      this.paused = false;
      const p = decodePayload(text);
      if (!p || p.kind !== 'o' || !RECIPES[p.data.r]) return toast('QR code non reconnu', 'warn');
      if (this.orders.some((o) => o.uid === p.data.i)) return toast('Commande déjà enregistrée', 'warn');
      audio.sfx('scan');
      const r = RECIPES[p.data.r];
      if (r.mode !== this.mode) {
        if (this.slots.every((s) => !s || !s.steps.length)) {
          this.setMode(r.mode);
          toast(r.mode === 'night' ? 'Cocktail commandé : le bar passe en mode nuit 🌙' : 'Boisson chaude commandée : retour au coffee shop ☀️');
        } else toast('Attention : commande de ' + (r.mode === 'night' ? 'nuit' : 'jour'), 'warn');
      }
      this.addOrder(p.data.r, p.data.n || 'Client', 'qr', p.data.i);
    }, { title: 'Scanner la commande du client' });
    const sc = document.querySelector('.scanner .scan-close');
    if (sc) sc.addEventListener('click', () => { this.paused = false; });
  }

  // ——————————————————— Service ———————————————————
  setMode(mode, instant) {
    if (this.heldId) this.putBack(true);
    this.mode = mode;
    document.body.classList.toggle('night', mode === 'night');
    document.body.classList.toggle('day', mode === 'day');
    this.scene.setMode(mode, instant);
    audio.setMode(mode);
    // vide les postes (contenants d’une autre ambiance)
    this.slots = this.slots.map((d) => (d && d.vessel && VESSELS[d.vessel].mode !== mode && VESSELS[d.vessel].mode !== 'both' ? null : d));
    this.renderAll();
  }

  startService(first) {
    this.serviceTime = 0;
    this.serviceOver = false;
    this.nextSpawn = 3;
    this.stats = this.freshStats();
    const night = this.mode === 'night';
    const body = h('div', { class: 'intro' });
    body.innerHTML = `<div class="intro-icon">${night ? '🌙' : '☀️'}</div>
      <h2>${night ? `Nuit ${this.dayNum} — le bar à cocktails` : `Jour ${this.dayNum} — le coffee shop`}</h2>
      <p>${night ? 'Lumières tamisées, jazz baroque : place aux cocktails de luxe.' : 'Lumière douce, électro feutrée : cafés grands crus, thés et chocolats.'}</p>
      ${first ? `<ol class="howto"><li>Touchez un <b>ticket</b> pour l’associer au poste actif (P1, P2, P3).</li>
      <li>Prenez le bon <b>verre</b> sur le rack, puis touchez ingrédients et machines dans l’ordre de la recette.</li>
      <li>Les machines prennent du temps : lancez une extraction et passez à un autre poste !</li>
      <li><b>Servez</b> avant que la patience du client ne s’épuise.</li></ol>
      <p class="muted">Glissez pour vous déplacer le long du comptoir, pincez / molette pour zoomer.</p>` : ''}`;
    this.paused = true;
    modal(body, [{ label: 'Ouvrir le service', cls: 'accent', onClick: () => { closeModal(); this.paused = false; audio.init(); audio.setMode(this.mode); } }]);
  }

  pool() {
    const ids = recipesForMode(this.mode).sort((a, b) => flatSteps(RECIPES[a]).length - flatSteps(RECIPES[b]).length);
    const n = Math.min(ids.length, 3 + Math.floor(this.stats.served / 2) + (this.dayNum - 1) * 2);
    return ids.slice(0, n);
  }

  addOrder(recipe, name, source = 'solo', uid) {
    const steps = flatSteps(RECIPES[recipe]).length;
    const max = source === 'qr' ? 0 : 50 + steps * 10 + (this.dayNum === 1 ? 20 : 0) - (this.dayNum - 1) * 4;
    const o = { id: orderUid++, uid, recipe, name, source, max, patience: max, t0: this.now };
    this.orders.push(o);
    audio.sfx('order');
    this.renderAll();
    return o;
  }

  checkEnd() {
    if (this.type !== 'solo' || !this.serviceOver || this.orders.length || this.paused) return;
    this.paused = true;
    const s = this.stats;
    const night = this.mode === 'night';
    const avg = s.served ? (s.stars / s.served).toFixed(1) : '—';
    const body = h('div', { class: 'summary' });
    body.innerHTML = `<h2>${night ? 'Fermeture du bar' : 'Fin du service de jour'}</h2>
      <div class="sum-grid">
        <div><b>${s.served}</b><span>servis</span></div>
        <div><b>${s.lost}</b><span>partis</span></div>
        <div><b>${avg}★</b><span>qualité</span></div>
        <div><b>${fmtMoney(s.earned)}</b><span>recette</span></div>
      </div>
      <p>${night ? 'Les dernières bougies s’éteignent… le soleil se lève sur la campagne.' : 'Le soleil se couche : on tamise les lumières, on sort les shakers.'}</p>`;
    const best = Number(localStorage.getItem('nd-best') || 0);
    if (this.money > best) localStorage.setItem('nd-best', String(this.money));
    modal(body, [{
      label: night ? '☀️ Nouvelle journée' : '🌙 Ouvrir le bar à cocktails', cls: 'accent',
      onClick: () => {
        closeModal();
        if (night) this.dayNum++;
        this.slots = [null, null, null];
        this.setMode(night ? 'day' : 'night');
        setTimeout(() => this.startService(false), 1200);
      },
    }]);
  }

  frame(dt) {
    if (this.paused) { this.updateRings(); this.updateTags(); return; }
    this.now += dt;
    // fin des actions minutées
    let dirty = false;
    for (const d of this.slots) {
      if (d && d.pending && d.busyUntil <= this.now) {
        d.add(d.pending); d.pending = null; dirty = true;
        audio.sfx('tick');
      }
    }
    if (this.type === 'solo' && !this.serviceOver) {
      this.serviceTime += dt;
      this.nextSpawn -= dt;
      if (this.nextSpawn <= 0 && this.serviceTime < SERVICE_LEN) {
        if (this.orders.length < MAX_ORDERS) {
          const pool = this.pool();
          const recipe = pool[Math.floor(Math.random() * pool.length)];
          const used = new Set(this.orders.map((o) => o.name));
          const name = NAMES.filter((n) => !used.has(n))[Math.floor(Math.random() * (NAMES.length - used.size))];
          this.addOrder(recipe, name);
        }
        this.nextSpawn = Math.max(9, 22 - this.dayNum * 2 - this.serviceTime / 40) + Math.random() * 8;
        if (this.orders.length === 0) this.nextSpawn = 2;
      }
      if (this.serviceTime >= SERVICE_LEN) { this.serviceOver = true; dirty = true; }
    }
    for (const o of [...this.orders]) {
      if (!o.max) continue;
      o.patience -= dt;
      if (o.patience <= 0) {
        this.orders = this.orders.filter((x) => x !== o);
        this.slots.forEach((s) => { if (s && s.target === o.id) s.target = null; });
        this.stats.lost++;
        audio.sfx('leave');
        toast(`${o.name} est parti(e) sans son ${RECIPES[o.recipe].name}…`, 'bad');
        dirty = true;
      }
    }
    if (dirty) { this.renderAll(); this.checkEnd(); }
    this.tickUi = (this.tickUi || 0) + dt;
    if (this.tickUi > 0.25) {
      this.tickUi = 0;
      this.updatePatience();
      this.updateClock();
    }
    this.updateRings();
    this.updateTags();
  }

  updateClock() {
    const f = this.type === 'solo' ? Math.min(1, this.serviceTime / SERVICE_LEN) : 0.5;
    const start = this.mode === 'day' ? 8 * 60 : 19 * 60;
    const span = this.mode === 'day' ? 10 * 60 : 7 * 60;
    const m = Math.floor(start + f * span) % (24 * 60);
    $('#h-time').textContent = this.type === 'solo' ? `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` : (this.mode === 'day' ? 'Coffee shop' : 'Bar à cocktails');
    $('#h-svc').style.width = f * 100 + '%';
  }

  // Anneaux de progression au-dessus des machines + barres des postes
  updateRings() {
    const seen = new Set();
    this.slots.forEach((d, i) => {
      const bar = document.querySelectorAll('#slots .slot .slot-prog')[i];
      if (d && d.pending) {
        const f = Math.min(1, (this.now - d.pendingStart) / (d.busyUntil - d.pendingStart));
        if (bar) bar.style.width = f * 100 + '%';
        const key = d.pendingStation.type + d.pendingStation.id;
        seen.add(key);
        let r = this.rings[key];
        if (!r) {
          r = this.rings[key] = h('div', { class: 'ring' });
          r.innerHTML = '<svg viewBox="0 0 36 36"><circle cx="18" cy="18" r="15" class="bg"/><circle cx="18" cy="18" r="15" class="fg"/></svg><span></span>';
          this.floatLayer.appendChild(r);
        }
        const p = this.scene.project(d.pendingStation.type, d.pendingStation.id, d.pendingStation.type === 'ingredient' ? 0.6 : 0.85);
        if (p) { r.style.left = p.x + 'px'; r.style.top = p.y + 'px'; r.style.display = p.visible ? '' : 'none'; }
        r.querySelector('.fg').style.strokeDashoffset = String(94.2 * (1 - f));
        r.querySelector('span').textContent = 'P' + (i + 1);
      } else if (bar) bar.style.width = '0';
    });
    for (const k of Object.keys(this.rings)) if (!seen.has(k)) { this.rings[k].remove(); delete this.rings[k]; }
  }

  // ——————————————————— Menus ———————————————————
  recipeBook() {
    const body = h('div', { class: 'book' });
    const render = (mode) => {
      body.innerHTML = `<div class="tabs"><button class="${mode === 'day' ? 'on' : ''}" data-m="day">☀️ Coffee shop</button><button class="${mode === 'night' ? 'on' : ''}" data-m="night">🌙 Cocktails</button></div>` +
        recipesForMode(mode).map((id) => {
          const r = RECIPES[id];
          const steps = r.steps.map((s) => Array.isArray(s) ? `<li class="any">${s.map(actionLabel).join(' · ')} <em>(ordre libre)</em></li>` : `<li>${actionLabel(s)}</li>`).join('');
          return `<details><summary><b>${r.name}</b><span>${fmtMoney(r.price)}</span></summary><p>${r.desc}</p><ol><li><b>${VESSELS[r.vessel].label}</b></li>${steps}</ol></details>`;
        }).join('') +
        `<label class="toggle"><input type="checkbox" ${this.help ? 'checked' : ''}> Aide : afficher les étapes de la recette en cours</label>`;
      body.querySelectorAll('.tabs button').forEach((b) => { b.onclick = () => render(b.dataset.m); });
      body.querySelector('.toggle input').onchange = (e) => { this.help = e.target.checked; localStorage.setItem('nd-help', this.help ? '1' : '0'); this.renderGuide(); };
    };
    render(this.mode);
    const was = this.paused;
    this.paused = true;
    modal(body, [{ label: 'Fermer', cls: 'accent', onClick: () => { closeModal(); this.paused = was; } }], { wide: true, onClose: () => { this.paused = was; } });
  }

  pauseMenu() {
    const was = this.paused;
    this.paused = true;
    const body = h('div');
    body.innerHTML = `<h2>Pause</h2><p>${fmtMoney(this.money)} en caisse.</p>
      <label class="toggle"><input type="checkbox" id="o-music" ${audio.musicOn ? 'checked' : ''}> Musique</label>
      <label class="toggle"><input type="checkbox" id="o-sfx" ${audio.sfxOn ? 'checked' : ''}> Bruitages</label>
      <div class="pause-mode"><span>Ambiance</span><div class="tabs">
        <button data-m="day" class="${this.mode === 'day' ? 'on' : ''}">☀️ Coffee shop</button>
        <button data-m="night" class="${this.mode === 'night' ? 'on' : ''}">🌙 Bar à cocktails</button></div>
        ${this.type === 'solo' ? '<small class="muted">Changer d’ambiance démarre un nouveau service.</small>' : ''}</div>`;
    body.querySelectorAll('.pause-mode button').forEach((b) => {
      b.onclick = () => {
        if (b.dataset.m === this.mode) return;
        closeModal();
        this.switchAmbiance(b.dataset.m);
      };
    });
    body.querySelector('#o-music').onchange = (e) => { audio.setMusic(e.target.checked); $('#b-music').classList.toggle('off', !audio.musicOn); };
    body.querySelector('#o-sfx').onchange = (e) => audio.setSfx(e.target.checked);
    modal(body, [
      { label: 'Quitter', cls: 'ghost', onClick: () => { closeModal(); this.quit(); } },
      { label: 'Reprendre', cls: 'accent', onClick: () => { closeModal(); this.paused = was; } },
    ], { onClose: () => { this.paused = was; } });
  }

  // Change d’ambiance à la demande (en solo : nouveau service dans l’autre ambiance)
  switchAmbiance(mode) {
    localStorage.setItem('nd-mode', mode);
    if (this.type !== 'solo') { this.setMode(mode); this.paused = false; return; }
    this.orders = [];
    this.slots = [null, null, null];
    this.stationBusy = {};
    this.paused = true;
    this.setMode(mode);
    setTimeout(() => this.startService(false), 900);
  }

  quit() {
    location.hash = '';
    location.reload();
  }
}
