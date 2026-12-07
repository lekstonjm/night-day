import '@fontsource/oswald/400.css';
import '@fontsource/oswald/500.css';
import '@fontsource/oswald/600.css';
import './style.css';
import { $ } from './ui/dom.js';
import { audio } from './audio/audio.js';
import { decodePayload, unpackDrink } from './multi/qr.js';
import { fmtMoney, toast } from './ui/dom.js';

const hour = new Date().getHours();
let startMode = localStorage.getItem('nd-mode') || (hour >= 18 || hour < 5 ? 'night' : 'day');
document.body.classList.add(startMode);

function home() {
  const el = $('#home');
  el.classList.remove('hidden');
  const best = Number(localStorage.getItem('nd-best') || 0);
  el.innerHTML = `
    <div class="h-bg"><div class="sun"></div><div class="moon"></div></div>
    <div class="h-card">
      <div class="h-kicker">Coffee shop le jour · Bar à cocktails la nuit</div>
      <h1>Night <span>&amp;</span> Day</h1>
      <p class="h-tag">Torréfaction de grands crus, shakers et champagne rosé.</p>
      <div class="h-mode"><span>Ambiance</span><div class="tabs">
        <button data-m="day" class="${startMode === 'day' ? 'on' : ''}">☀️ Coffee shop</button>
        <button data-m="night" class="${startMode === 'night' ? 'on' : ''}">🌙 Bar à cocktails</button>
      </div></div>
      <div class="h-btns">
        <button class="btn accent big" data-go="solo">Jouer en solo<small>Gérez les commandes, servez à temps</small></button>
        <button class="btn big" data-go="bar">Barista · multijoueur<small>Scannez les commandes des clients</small></button>
        <button class="btn big" data-go="client">Client · commander<small>Commandez et buvez sur votre téléphone</small></button>
      </div>
      <div class="h-foot">
        ${best ? `<span>Record : ${fmtMoney(best)}</span>` : '<span></span>'}
        <button class="btn small ghost hidden" id="h-install">Installer l’app</button>
      </div>
    </div>`;
  el.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => go(b.dataset.go); });
  el.querySelectorAll('.h-mode button').forEach((b) => {
    b.onclick = () => {
      startMode = b.dataset.m;
      localStorage.setItem('nd-mode', startMode);
      document.body.classList.toggle('night', startMode === 'night');
      document.body.classList.toggle('day', startMode === 'day');
      el.querySelectorAll('.h-mode button').forEach((x) => x.classList.toggle('on', x === b));
    };
  });
  if (deferredInstall) showInstall();
}

async function go(where) {
  audio.init();
  $('#home').classList.add('hidden');
  if (where === 'client') {
    const { ClientApp } = await import('./ui/ClientApp.js');
    new ClientApp({ onQuit: () => { $('#client').classList.add('hidden'); home(); } });
    return;
  }
  $('#loading').classList.remove('hidden');
  try {
    await Promise.all(['500 40px Oswald', '600 40px Oswald'].map((f) => document.fonts.load(f))).catch(() => {});
    const { Game } = await import('./game/Game.js');
    window.game = new Game({ type: where, startMode });
  } catch (e) {
    console.error(e);
    toast('Impossible de lancer la 3D : ' + e.message, 'bad');
    home();
  } finally {
    $('#loading').classList.add('hidden');
  }
}

// Lien direct (QR scanné avec l’appareil photo natif)
async function handleHash() {
  const p = decodePayload(location.hash);
  if (!p) return false;
  history.replaceState(null, '', location.pathname);
  if (p.kind === 'd') {
    const { DrinkView } = await import('./drink/DrinkView.js');
    const d = unpackDrink(p.data);
    const hist = JSON.parse(localStorage.getItem('nd-history') || '[]');
    localStorage.setItem('nd-history', JSON.stringify([d, ...hist.filter((x) => x.id !== d.id)].slice(0, 12)));
    document.addEventListener('pointerdown', () => audio.init(), { once: true });
    new DrinkView(d, { onClose: () => home() });
    return true;
  }
  if (p.kind === 'o') {
    toast('Ce QR code est une commande : ouvrez « Barista » et scannez-la depuis l’app.');
  }
  return false;
}

// PWA
let deferredInstall = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; showInstall(); });
function showInstall() {
  const b = $('#h-install');
  if (!b) return;
  b.classList.remove('hidden');
  b.onclick = async () => { deferredInstall.prompt(); await deferredInstall.userChoice; deferredInstall = null; b.classList.add('hidden'); };
}
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}

handleHash().then((handled) => { if (!handled) home(); });
window.addEventListener('hashchange', handleHash);
