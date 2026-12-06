// Vue plein écran d’un verre rempli : le liquide reste horizontal quand on incline le téléphone,
// et se vide quand il atteint le bord — on « boit » en penchant le téléphone vers sa bouche.
import { VESSELS } from '../data/vessels.js';
import { audio } from '../audio/audio.js';
import { lighten } from '../game/drink.js';

// ——— Géométrie 2D ———
function clipHalf(poly, gx, gy, d, keepAbove) {
  // garde les points tels que p·g >= d (ou < d si keepAbove)
  const out = [];
  const inside = (p) => (keepAbove ? p[0] * gx + p[1] * gy <= d : p[0] * gx + p[1] * gy >= d);
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    const ia = inside(a), ib = inside(b);
    if (ia) out.push(a);
    if (ia !== ib) {
      const da = a[0] * gx + a[1] * gy - d, db = b[0] * gx + b[1] * gy - d;
      const t = da / (da - db);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}
function area(poly) {
  let s = 0;
  for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; s += a[0] * b[1] - b[0] * a[1]; }
  return Math.abs(s) / 2;
}
function inPoly(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

export class DrinkView {
  // data : { name, recipe, visual, stars, by, mode }
  constructor(data, { onClose } = {}) {
    this.data = data;
    this.onClose = onClose;
    const v = VESSELS[data.visual.vessel || 'highball'];
    this.vessel = v;
    // Polygone de la cavité (coordonnées verre, y vers le haut, origine = fond)
    const prof = v.profile.filter(([r], i) => i === 0 || r > 0);
    const y0 = prof[0][1];
    const right = v.profile.filter(([r]) => r > 0).map(([r, y]) => [r, y - y0]);
    this.cavity = [...right, ...right.slice().reverse().map(([r, y]) => [-r, y])];
    this.stemH = v.stem || 0;
    this.y0 = y0;
    this.rimY = right[right.length - 1][1];
    this.rimR = right[right.length - 1][0];
    this.fullArea = area(this.cavity);

    // Couches : liquide (bas → haut) puis mousse
    const vis = data.visual;
    const liqArea = this.fullArea * Math.max(0.05, vis.fill || 0.6);
    const foamA = vis.foam ? Math.min(liqArea * 0.45, this.fullArea * vis.foam.amount) : 0;
    const tot = vis.layers.reduce((s, l) => s + l.vol, 0) || 1;
    this.layers = vis.layers.map((l) => ({ color: l.color, a: ((liqArea - foamA) * l.vol) / tot }));
    if (!this.layers.length) this.layers.push({ color: '#ccc', a: liqArea - foamA });
    if (foamA) this.layers.push({ color: vis.foam.color, a: foamA, foam: true });
    this.initialArea = this.layers.reduce((s, l) => s + l.a, 0);
    this.hot = data.mode === 'day' && !vis.ice && !vis.frozen;
    this.bubbles = [];
    this.theta = 0; this.omega = 0; this.thetaTarget = 0;
    this.hasMotion = false;
    this.sign = null;
    this.sipT = 0;
    this.drunk = 0;
    this.finished = false;
    this.t = 0;
    this.build();
  }

  build() {
    const el = (this.el = document.createElement('div'));
    el.className = 'drinkview ' + (this.data.mode === 'night' ? 'night' : 'day');
    const stars = '★'.repeat(this.data.stars ?? 0) + '☆'.repeat(3 - (this.data.stars ?? 0));
    el.innerHTML = `
      <canvas></canvas>
      <div class="dv-top">
        <div>
          <div class="dv-name">${this.data.recipe}</div>
          <div class="dv-sub">${this.data.name ? 'Pour ' + this.data.name + ' · ' : ''}<span class="stars">${stars}</span></div>
        </div>
        <button class="icon-btn dv-close" aria-label="Fermer">✕</button>
      </div>
      <div class="dv-bottom">
        <div class="dv-hint">Inclinez le téléphone comme un verre pour boire</div>
        <button class="btn dv-perm hidden">Activer l’inclinaison</button>
        <div class="dv-manual">ou glissez le doigt à gauche / droite</div>
      </div>
      <div class="dv-done hidden"><div class="dv-cheers">Santé !</div><button class="btn dv-again">Fermer</button></div>`;
    document.body.appendChild(el);
    this.canvas = el.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    el.querySelector('.dv-close').onclick = () => this.close();
    el.querySelector('.dv-again').onclick = () => this.close();

    this.onMotion = (e) => this.motion(e);
    const permBtn = el.querySelector('.dv-perm');
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
      permBtn.classList.remove('hidden');
      permBtn.onclick = async () => {
        try {
          const r = await DeviceMotionEvent.requestPermission();
          if (r === 'granted') { window.addEventListener('devicemotion', this.onMotion); permBtn.classList.add('hidden'); }
        } catch { /* refus */ }
      };
    } else {
      window.addEventListener('devicemotion', this.onMotion);
    }

    // Contrôle manuel (souris / doigt)
    let drag = null;
    this.canvas.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, th: this.thetaTarget }; this.canvas.setPointerCapture(e.pointerId); });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!drag || this.hasMotion) return;
      this.thetaTarget = Math.max(-2.6, Math.min(2.6, drag.th + (e.clientX - drag.x) * 0.008));
    });
    const end = () => { drag = null; };
    this.canvas.addEventListener('pointerup', end);
    this.canvas.addEventListener('pointercancel', end);
    this.onKey = (e) => {
      if (e.key === 'ArrowLeft') this.thetaTarget = Math.max(-2.6, this.thetaTarget - 0.15);
      if (e.key === 'ArrowRight') this.thetaTarget = Math.min(2.6, this.thetaTarget + 0.15);
      if (e.key === 'Escape') this.close();
    };
    window.addEventListener('keydown', this.onKey);
    // Relâcher → le verre se redresse doucement (mode manuel)
    this.canvas.addEventListener('pointerup', () => { if (!this.hasMotion) this.relax = true; });
    this.canvas.addEventListener('pointerdown', () => { this.relax = false; });

    this.resize = () => {
      const dpr = Math.min(window.devicePixelRatio, 2);
      this.canvas.width = innerWidth * dpr; this.canvas.height = innerHeight * dpr;
      this.dpr = dpr;
    };
    this.resize();
    window.addEventListener('resize', this.resize);
    this.last = performance.now();
    const loop = (now) => {
      if (!this.el) return;
      const dt = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.update(dt);
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
    try { screen.orientation?.lock?.('portrait').catch(() => {}); } catch { /* */ }
  }

  motion(e) {
    const a = e.accelerationIncludingGravity;
    if (!a || a.x == null) return;
    let gx = -a.x, gy = a.y; // gravité en coordonnées écran (y vers le bas), convention W3C
    if (Math.hypot(gx, gy) < 2.5) return; // téléphone à plat : on garde la dernière orientation
    if (this.sign === null) {
      if (Math.abs(gy) > 5) this.sign = gy > 0 ? 1 : -1; // on suppose le téléphone tenu droit au départ
      else return;
    }
    gx *= this.sign; gy *= this.sign;
    const ang = ((screen.orientation && screen.orientation.angle) || window.orientation || 0) * Math.PI / 180;
    const c = Math.cos(ang), s = Math.sin(ang);
    const rx = gx * c + gy * s, ry = -gx * s + gy * c;
    this.thetaTarget = Math.atan2(rx, ry);
    if (!this.hasMotion) {
      this.hasMotion = true;
      this.el.querySelector('.dv-manual').classList.add('hidden');
    }
  }

  get liquidArea() { return this.layers.reduce((s, l) => s + l.a, 0); }

  depthFor(targetArea, gx, gy) {
    let lo = Infinity, hi = -Infinity;
    for (const p of this.cavity) { const d = p[0] * gx + p[1] * gy; lo = Math.min(lo, d); hi = Math.max(hi, d); }
    if (targetArea <= 0) return hi;
    if (targetArea >= this.fullArea) return lo;
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      if (area(clipHalf(this.cavity, gx, gy, mid)) > targetArea) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }

  update(dt) {
    this.t += dt;
    if (this.relax && !this.hasMotion) this.thetaTarget *= Math.pow(0.15, dt);
    // ressort amorti → ballottement du liquide
    const k = 60, c = 7;
    let diff = this.thetaTarget - this.theta;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    this.omega += (k * diff - c * this.omega) * dt;
    this.theta += this.omega * dt;
    // gravité en coordonnées verre (y vers le haut) ; theta = angle du téléphone
    this.gx = Math.sin(this.thetaTarget);
    this.gy = -Math.cos(this.thetaTarget);
    // surface (avec retard du ressort)
    this.sx = Math.sin(this.theta);
    this.sy = -Math.cos(this.theta);

    // Débordement : la surface ne peut dépasser le point le plus bas du bord
    const gx = this.gx, gy = this.gy;
    const dSpill = Math.max(this.rimR * gx + this.rimY * gy, -this.rimR * gx + this.rimY * gy);
    const cap = area(clipHalf(this.cavity, gx, gy, dSpill));
    let la = this.liquidArea;
    if (la > cap + 1e-9 && !this.finished) {
      const pour = Math.min(la, (la - cap) * Math.min(1, dt * 2.5) + this.fullArea * 0.04 * dt);
      let rem = pour;
      for (let i = this.layers.length - 1; i >= 0 && rem > 0; i--) {
        const take = Math.min(this.layers[i].a, rem);
        this.layers[i].a -= take; rem -= take;
      }
      this.layers = this.layers.filter((l) => l.a > 1e-9);
      this.drunk += pour;
      this.sipT -= dt;
      if (this.sipT <= 0 && pour / dt > this.fullArea * 0.05) {
        audio.sfx(Math.random() < 0.3 ? 'gulp' : 'sip');
        this.sipT = 0.38;
        navigator.vibrate?.(15);
      }
      if (this.liquidArea < this.initialArea * 0.02) this.finish();
    }

    // Bulles
    if (this.data.visual.bubbles && this.liquidArea > 0) {
      if (this.bubbles.length < 60 && Math.random() < 0.6) {
        const bx = (Math.random() * 2 - 1) * this.rimR, by = Math.random() * this.rimY;
        if (inPoly([bx, by], this.liqPoly || [])) this.bubbles.push({ x: bx, y: by, r: 0.0008 + Math.random() * 0.0012, v: 0.01 + Math.random() * 0.02 });
      }
      for (const b of this.bubbles) { b.x -= this.sx * b.v * dt; b.y -= this.sy * b.v * dt; b.x += Math.sin(this.t * 6 + b.y * 400) * 0.0006 * dt * 10; }
      this.bubbles = this.bubbles.filter((b) => this.liqPoly && inPoly([b.x, b.y], this.liqPoly));
    }
  }

  finish() {
    this.finished = true;
    this.layers = [];
    audio.sfx('ding');
    navigator.vibrate?.([30, 60, 30]);
    setTimeout(() => this.el && this.el.querySelector('.dv-done').classList.remove('hidden'), 500);
  }

  draw() {
    const ctx = this.ctx;
    const W = this.canvas.width, H = this.canvas.height;
    const night = this.data.mode === 'night';
    const bg = ctx.createRadialGradient(W / 2, H * 0.45, 10, W / 2, H * 0.5, Math.max(W, H) * 0.8);
    if (night) { bg.addColorStop(0, '#3a2a1e'); bg.addColorStop(0.6, '#121010'); bg.addColorStop(1, '#040404'); }
    else { bg.addColorStop(0, '#f4f2ee'); bg.addColorStop(0.6, '#dcd8d1'); bg.addColorStop(1, '#a9a49c'); }
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    // Échelle : le verre occupe ~60 % de la hauteur
    const totalH = this.rimY + this.stemH;
    const S = Math.min((H * 0.55) / totalH, (W * 0.75) / (this.rimR * 2), (W * 0.75) / 0.12 * 2);
    const ox = W / 2;
    const oy = H * 0.5 + (totalH * S) / 2 - this.stemH * S; // écran du fond de la cavité
    const P = (p) => [ox + p[0] * S, oy - p[1] * S];
    const path = (poly) => { ctx.beginPath(); poly.forEach((p, i) => { const q = P(p); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.closePath(); };

    // ombre portée
    ctx.fillStyle = night ? 'rgba(0,0,0,0.5)' : 'rgba(90,60,30,0.25)';
    ctx.beginPath(); ctx.ellipse(ox, oy + this.stemH * S + 6 * this.dpr, this.rimR * S * 0.9, 10 * this.dpr, 0, 0, Math.PI * 2); ctx.fill();

    const isCup = this.vessel.kind === 'cup';
    const glassStroke = isCup ? (this.vessel.color || '#f3eee6') : (night ? 'rgba(255,240,220,0.55)' : 'rgba(255,255,255,0.85)');

    // pied et tige
    if (this.stemH) {
      ctx.strokeStyle = glassStroke; ctx.lineWidth = 5 * this.dpr; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox, oy + this.stemH * S); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(ox, oy + this.stemH * S, this.rimR * S * 0.75, 6 * this.dpr, 0, 0, Math.PI * 2);
      ctx.fillStyle = night ? 'rgba(255,240,220,0.25)' : 'rgba(255,255,255,0.5)'; ctx.fill(); ctx.stroke();
    }

    // intérieur du verre
    path(this.cavity);
    ctx.fillStyle = isCup ? 'rgba(255,250,240,0.18)' : (night ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.25)');
    ctx.fill();

    // Liquide en couches
    const sx = this.sx, sy = this.sy;
    let cum = this.liquidArea;
    let dTop = this.depthFor(cum, sx, sy);
    this.liqPoly = clipHalf(this.cavity, sx, sy, dTop);
    this.surfaceD = dTop;
    for (let i = this.layers.length - 1; i >= 0; i--) {
      const L = this.layers[i];
      const dBot = this.depthFor(cum - L.a, sx, sy);
      let poly = clipHalf(this.cavity, sx, sy, dTop);
      poly = clipHalf(poly, sx, sy, dBot, true);
      if (poly.length > 2) {
        path(poly);
        ctx.fillStyle = L.color; ctx.globalAlpha = L.foam ? 1 : (this.data.visual.frozen ? 1 : 0.92);
        ctx.fill();
        if (L.foam) {
          ctx.save(); path(poly); ctx.clip();
          ctx.fillStyle = 'rgba(160,120,80,0.18)';
          for (let k = 0; k < 50; k++) { const x = ox + (Math.sin(k * 12.9898) * 0.5) * this.rimR * 2 * S, y = oy - ((Math.sin(k * 78.233) * 0.5 + 0.5) * this.rimY) * S; ctx.beginPath(); ctx.arc(x, y, 3 * this.dpr, 0, 7); ctx.fill(); }
          ctx.restore();
        }
        ctx.globalAlpha = 1;
      }
      dTop = dBot;
      cum -= L.a;
    }
    // ombrage cylindrique + reflet de surface
    if (this.liqPoly.length > 2) {
      ctx.save(); path(this.liqPoly); ctx.clip();
      const gr = ctx.createLinearGradient(ox - this.rimR * S, 0, ox + this.rimR * S, 0);
      gr.addColorStop(0, 'rgba(0,0,0,0.18)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.12)'); gr.addColorStop(0.55, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.22)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
      // ligne de surface
      const c0 = [-sy * 1, sx * 1];
      const base = [sx * this.surfaceD, sy * this.surfaceD];
      const a = P([base[0] - c0[0] * 0.3, base[1] - c0[1] * 0.3]), b = P([base[0] + c0[0] * 0.3, base[1] + c0[1] * 0.3]);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 3 * this.dpr;
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      ctx.restore();
      // glaçons
      if (this.data.visual.ice) this.drawIce(ctx, P, S, base, c0);
      // bulles
      ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1 * this.dpr;
      for (const bb of this.bubbles) { const q = P([bb.x, bb.y]); ctx.beginPath(); ctx.arc(q[0], q[1], bb.r * S, 0, 7); ctx.stroke(); }
      this.drawFloating(ctx, P, S, base, c0);
    }

    // paroi du verre
    ctx.lineJoin = 'round';
    const right = this.cavity.slice(0, this.cavity.length / 2);
    const drawWall = (sign) => { ctx.beginPath(); right.forEach((p, i) => { const q = P([p[0] * sign, p[1]]); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.stroke(); };
    ctx.strokeStyle = glassStroke; ctx.lineWidth = (isCup ? 9 : 4) * this.dpr;
    drawWall(1); drawWall(-1);
    ctx.beginPath(); const bl = P([-right[0][0], 0]), br = P([right[0][0], 0]); ctx.moveTo(bl[0], bl[1]); ctx.lineTo(br[0], br[1]); ctx.stroke();
    // lèvre
    const rl = P([-this.rimR, this.rimY]), rr = P([this.rimR, this.rimY]);
    ctx.beginPath(); ctx.ellipse((rl[0] + rr[0]) / 2, rl[1], (rr[0] - rl[0]) / 2, 5 * this.dpr, 0, 0, Math.PI * 2);
    ctx.lineWidth = 2 * this.dpr; ctx.stroke();
    // anse pour les tasses
    if (isCup) {
      const hr = this.rimY * 0.28 * S;
      const hx = rr[0] + hr * 0.4, hy = oy - this.rimY * 0.5 * S;
      ctx.lineWidth = 10 * this.dpr; ctx.beginPath(); ctx.arc(hx, hy, hr, -Math.PI / 2, Math.PI / 2); ctx.stroke();
      if (this.vessel.cap < 200) { ctx.fillStyle = this.vessel.color; ctx.beginPath(); ctx.ellipse(ox, oy + 4 * this.dpr, this.rimR * S * 1.7, 9 * this.dpr, 0, 0, Math.PI * 2); ctx.fill(); }
    } else {
      // reflets
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 6 * this.dpr;
      const h1 = P([-this.rimR * 0.7, this.rimY * 0.85]), h2 = P([-this.rimR * 0.62, this.rimY * 0.35]);
      ctx.beginPath(); ctx.moveTo(h1[0], h1[1]); ctx.lineTo(h2[0], h2[1]); ctx.stroke();
    }
    this.drawRim(ctx, P, S);

    // vapeur / fumée
    if ((this.hot || this.data.visual.garnishes.includes('smoke')) && this.liquidArea > 0) {
      const smoke = !this.hot;
      ctx.strokeStyle = smoke ? 'rgba(200,200,200,0.25)' : (night ? 'rgba(255,255,255,0.18)' : 'rgba(255,255,255,0.55)');
      ctx.lineWidth = (smoke ? 10 : 6) * this.dpr; ctx.lineCap = 'round';
      for (let k = -1; k <= 1; k++) {
        ctx.beginPath();
        for (let i = 0; i <= 20; i++) {
          const yy = this.rimY + 0.005 + i * 0.003;
          const xx = k * this.rimR * 0.4 + Math.sin(this.t * 1.6 + i * 0.5 + k * 2) * 0.006 * (i / 20 + 0.3);
          const q = P([xx, yy]);
          ctx.globalAlpha = 1 - i / 20;
          i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }
  }

  drawIce(ctx, P, S, base, c0) {
    const n = this.data.visual.ice === 'big' ? 1 : 3;
    const size = this.data.visual.ice === 'big' ? this.rimR * 1.1 : this.rimR * 0.55;
    for (let i = 0; i < n; i++) {
      const off = n === 1 ? 0 : (i - 1) * size * 1.05;
      let cx = base[0] + c0[0] * off + this.sx * size * 0.15;
      let cy = base[1] + c0[1] * off + this.sy * size * 0.15;
      // reste dans le verre (repose au fond si peu de liquide)
      cy = Math.max(cy, size * 0.55 + i * 0.002);
      cx = Math.max(-this.rimR + size * 0.5, Math.min(this.rimR - size * 0.5, cx));
      if (cy > this.rimY) continue;
      const q = P([cx, cy]);
      ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(Math.atan2(this.sx, -this.sy) * 0.5 + i);
      const s = size * S;
      ctx.fillStyle = 'rgba(235,248,255,0.45)'; ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2 * this.dpr;
      ctx.beginPath(); ctx.roundRect(-s / 2, -s / 2, s, s, s * 0.18); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }

  drawFloating(ctx, P, S, base, c0) {
    const gs = this.data.visual.garnishes;
    const at = (off) => P([base[0] + c0[0] * off, base[1] + c0[1] * off]);
    if (gs.includes('beans')) for (let i = -1; i <= 1; i++) { const q = at(i * this.rimR * 0.25); ctx.fillStyle = '#3a2010'; ctx.beginPath(); ctx.ellipse(q[0], q[1] - 3 * this.dpr, 7 * this.dpr, 5 * this.dpr, i, 0, 7); ctx.fill(); }
    if (gs.includes('oil')) for (let i = -2; i <= 2; i++) { const q = at(i * this.rimR * 0.18); ctx.fillStyle = 'rgba(190,170,40,0.9)'; ctx.beginPath(); ctx.arc(q[0], q[1] - 2 * this.dpr, 4 * this.dpr, 0, 7); ctx.fill(); }
    if (gs.includes('passion')) { const q = at(this.rimR * 0.2); ctx.fillStyle = '#5a1f40'; ctx.beginPath(); ctx.arc(q[0], q[1], this.rimR * 0.35 * S, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#f0b62c'; ctx.beginPath(); ctx.ellipse(q[0], q[1] - 2, this.rimR * 0.3 * S, 5 * this.dpr, 0, 0, 7); ctx.fill(); }
    if (gs.includes('cinnamon') || gs.includes('cocoa')) for (let i = 0; i < 30; i++) { const q = at((Math.sin(i * 7.1) * 0.8) * this.rimR); ctx.fillStyle = gs.includes('cocoa') ? '#4a2414' : '#8a4a22'; ctx.fillRect(q[0], q[1] - 2 * this.dpr, 2 * this.dpr, 2 * this.dpr); }
    if (gs.includes('chantilly')) { const q = at(0); ctx.fillStyle = '#fffaf0'; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(q[0] + i * this.rimR * 0.25 * S, q[1] - (2 - Math.abs(i)) * 6 * this.dpr, this.rimR * 0.3 * S, 0, 7); ctx.fill(); } }
  }

  drawRim(ctx, P, S) {
    const gs = this.data.visual.garnishes;
    if (gs.includes('salt')) {
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 40; i++) { const x = -this.rimR + (i / 39) * this.rimR * 2; const q = P([x, this.rimY]); ctx.fillRect(q[0] - 2, q[1] - 4 + Math.sin(i * 3) * 3, 3 * this.dpr, 3 * this.dpr); }
    }
    if (gs.includes('lime')) {
      const q = P([this.rimR, this.rimY]);
      ctx.save(); ctx.translate(q[0], q[1]); ctx.rotate(0.5);
      ctx.fillStyle = '#7fb33a'; ctx.beginPath(); ctx.arc(0, 0, this.rimR * 0.4 * S, 0, 7); ctx.fill();
      ctx.fillStyle = '#d9eaa0'; ctx.beginPath(); ctx.arc(0, 0, this.rimR * 0.34 * S, 0, 7); ctx.fill();
      ctx.restore();
    }
    for (const z of ['zest_orange', 'zest_lemon']) if (gs.includes(z)) {
      const q = P([this.rimR * 0.9, this.rimY]);
      ctx.strokeStyle = z === 'zest_orange' ? '#f08a1c' : '#f2d43c'; ctx.lineWidth = 6 * this.dpr; ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 0; i <= 20; i++) { const x = q[0] + i * 1.5 * this.dpr, y = q[1] + Math.sin(i * 0.8) * 8 * this.dpr + i * 2 * this.dpr; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
      ctx.stroke();
    }
  }

  close() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener('devicemotion', this.onMotion);
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('resize', this.resize);
    this.el.remove();
    this.el = null;
    this.onClose && this.onClose();
  }
}

export { lighten };
