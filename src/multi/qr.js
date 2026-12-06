// Échange de commandes et de boissons par QR code, sans serveur.
// Les QR encodent une URL de l’app : #o=... (commande) ou #d=... (boisson),
// donc ils fonctionnent avec le scanner intégré ET avec l’appareil photo natif du téléphone.
import QRCode from 'qrcode';
import jsQR from 'jsqr';

const b64e = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64d = (s) => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));

export function appUrl() {
  return location.origin + location.pathname;
}

export function encodePayload(kind, obj) {
  return `${appUrl()}#${kind}=${b64e(JSON.stringify(obj))}`;
}

export function decodePayload(text) {
  const m = /[#?&](o|d)=([A-Za-z0-9_-]+)/.exec(text || '');
  if (!m) return null;
  try { return { kind: m[1], data: JSON.parse(b64d(m[2])) }; } catch { return null; }
}

// Format compact d’une boisson pour le QR
export function packDrink({ id, recipe, name, stars, visual, mode }) {
  return {
    i: id, r: recipe, n: name, s: stars, m: mode === 'night' ? 1 : 0,
    v: visual.vessel, f: Math.round(visual.fill * 100),
    L: visual.layers.map((l) => [l.color.slice(1), Math.round(l.vol)]),
    F: visual.foam ? [visual.foam.color.slice(1), Math.round(visual.foam.amount * 100)] : 0,
    c: visual.ice || 0, b: visual.bubbles ? 1 : 0, z: visual.frozen ? 1 : 0, g: visual.garnishes,
  };
}
export function unpackDrink(d) {
  return {
    id: d.i, recipe: d.r, name: d.n, stars: d.s, mode: d.m ? 'night' : 'day',
    visual: {
      vessel: d.v, fill: (d.f || 60) / 100,
      layers: (d.L || []).map(([c, v]) => ({ color: '#' + c, vol: v })),
      foam: d.F ? { color: '#' + d.F[0], amount: d.F[1] / 100 } : null,
      ice: d.c || null, bubbles: !!d.b, frozen: !!d.z, garnishes: d.g || [],
    },
  };
}

export async function qrCanvas(text, size = 320, dark = '#1a120c', light = '#fffaf0') {
  const c = document.createElement('canvas');
  await QRCode.toCanvas(c, text, { width: size, margin: 2, errorCorrectionLevel: 'L', color: { dark, light } });
  return c;
}

// Ouvre la caméra arrière et appelle onResult(texte) au premier QR lisible.
export class Scanner {
  constructor(onResult, { title = 'Scanner un QR code' } = {}) {
    this.onResult = onResult;
    const el = (this.el = document.createElement('div'));
    el.className = 'scanner';
    el.innerHTML = `
      <video playsinline muted></video>
      <div class="scan-frame"><span></span><span></span><span></span><span></span></div>
      <div class="scan-top"><div class="scan-title">${title}</div><button class="icon-btn scan-close" aria-label="Fermer">✕</button></div>
      <div class="scan-msg">Visez le QR code affiché sur l’autre téléphone</div>
      <div class="scan-paste hidden"><input placeholder="…ou collez le lien ici"><button class="btn small">OK</button></div>`;
    document.body.appendChild(el);
    this.video = el.querySelector('video');
    el.querySelector('.scan-close').onclick = () => this.close();
    const paste = el.querySelector('.scan-paste');
    paste.querySelector('button').onclick = () => {
      const v = paste.querySelector('input').value.trim();
      if (v) this.done(v);
    };
    this.canvas = document.createElement('canvas');
    this.c2d = this.canvas.getContext('2d', { willReadFrequently: true });
    this.start().catch((err) => {
      el.querySelector('.scan-msg').textContent = 'Caméra indisponible (' + (err.name || err.message) + '). Collez le lien du QR code :';
      paste.classList.remove('hidden');
    });
  }

  async start() {
    if (!navigator.mediaDevices?.getUserMedia) throw new Error('HTTPS requis');
    this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
    this.video.srcObject = this.stream;
    await this.video.play();
    if ('BarcodeDetector' in window) {
      try { this.detector = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch { this.detector = null; }
    }
    this.loop();
  }

  async loop() {
    if (!this.el) return;
    const v = this.video;
    if (v.readyState >= 2) {
      let text = null;
      if (this.detector) {
        try { const r = await this.detector.detect(v); if (r[0]) text = r[0].rawValue; } catch { this.detector = null; }
      } else {
        const w = 480, h = Math.round((v.videoHeight / v.videoWidth) * w) || 360;
        this.canvas.width = w; this.canvas.height = h;
        this.c2d.drawImage(v, 0, 0, w, h);
        const img = this.c2d.getImageData(0, 0, w, h);
        const r = jsQR(img.data, w, h, { inversionAttempts: 'dontInvert' });
        if (r) text = r.data;
      }
      if (text) { this.done(text); return; }
    }
    this.raf = requestAnimationFrame(() => this.loop());
  }

  done(text) {
    const cb = this.onResult;
    this.close();
    cb(text);
  }

  close() {
    cancelAnimationFrame(this.raf);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.el?.remove();
    this.el = null;
  }
}
