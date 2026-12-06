import * as THREE from 'three';

export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

// Étiquette enroulée sur un cylindre (texte dupliqué devant / derrière)
export function labelTex(text, bg, fg, sub) {
  return canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    for (const cx of [w * 0.25, w * 0.75]) {
      g.save();
      g.translate(cx, h / 2);
      g.strokeStyle = fg; g.globalAlpha = 0.6; g.lineWidth = 3;
      g.strokeRect(-110, -90, 220, 180);
      g.globalAlpha = 1;
      g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
      let size = 44;
      g.font = `600 ${size}px Georgia, serif`;
      while (g.measureText(text).width > 200 && size > 16) { size -= 2; g.font = `600 ${size}px Georgia, serif`; }
      g.fillText(text, 0, sub ? -14 : 0);
      if (sub) { g.font = 'italic 22px Georgia, serif'; g.fillText(sub, 0, 34); }
      g.restore();
    }
  });
}

export function woodTex(base = '#8a5a35', dark = '#5e3a20', repeat = [2, 1]) {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 90; i++) {
      const y = Math.random() * h;
      g.strokeStyle = dark; g.globalAlpha = 0.08 + Math.random() * 0.18; g.lineWidth = 1 + Math.random() * 3;
      g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.01 + i) * 6 + Math.random() * 2);
      g.stroke();
    }
    g.globalAlpha = 1;
  }, repeat);
}

export function brickTex(repeat = [4, 3]) {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#d9cdb8'; g.fillRect(0, 0, w, h);
    const bh = 32, bw = 96;
    for (let r = 0; r < h / bh; r++) {
      for (let c = -1; c < w / bw + 1; c++) {
        const x = c * bw + (r % 2 ? bw / 2 : 0);
        const v = 200 + Math.random() * 40;
        g.fillStyle = `rgb(${v},${v - 18},${v - 40})`;
        g.fillRect(x + 3, r * bh + 3, bw - 6, bh - 6);
      }
    }
  }, repeat);
}

export function tileTex(repeat = [8, 4]) {
  return canvasTex(512, 512, (g, w, h) => {
    const n = 4, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const v = Math.random() * 25;
      g.fillStyle = (i + j) % 2 ? `rgb(${178 + v},${98 + v},${70 + v})` : `rgb(${236 - v},${226 - v},${206 - v})`;
      g.fillRect(i * s, j * s, s, s);
      g.strokeStyle = 'rgba(80,60,40,0.4)'; g.lineWidth = 3; g.strokeRect(i * s, j * s, s, s);
    }
  }, repeat);
}

export function skyTex(night) {
  return canvasTex(512, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    if (night) { gr.addColorStop(0, '#060b1c'); gr.addColorStop(0.7, '#1a2448'); gr.addColorStop(1, '#2b2a4a'); }
    else { gr.addColorStop(0, '#9cc8e8'); gr.addColorStop(0.7, '#f4e4c4'); gr.addColorStop(1, '#f7d9a8'); }
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    if (night) {
      for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(255,255,240,${Math.random()})`; g.fillRect(Math.random() * w, Math.random() * h * 0.7, 1.5, 1.5); }
      g.fillStyle = '#f7f1d8'; g.beginPath(); g.arc(w * 0.7, h * 0.22, 26, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#1a2448'; g.beginPath(); g.arc(w * 0.7 + 12, h * 0.2, 24, 0, Math.PI * 2); g.fill();
    }
    // collines (campagne)
    const hills = night ? ['#141a2e', '#0d1222'] : ['#9bb57a', '#6f8f55'];
    hills.forEach((c, k) => {
      g.fillStyle = c; g.beginPath(); g.moveTo(0, h);
      for (let x = 0; x <= w; x += 8) g.lineTo(x, h * (0.68 + k * 0.1) + Math.sin(x * 0.012 + k * 2) * 26 + Math.sin(x * 0.03) * 8);
      g.lineTo(w, h); g.fill();
    });
    // cyprès / arbres
    g.fillStyle = night ? '#090d18' : '#4d6b3c';
    for (let i = 0; i < 6; i++) { const x = 40 + i * 85 + Math.random() * 20, y = h * 0.78; g.beginPath(); g.ellipse(x, y - 30, 9, 34, 0, 0, Math.PI * 2); g.fill(); }
  });
}

export function signTex(text, color, font = 'italic 700 110px Georgia, serif') {
  return canvasTex(1024, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = color; g.shadowBlur = 30;
    g.fillStyle = color; g.fillText(text, w / 2, h / 2);
    g.shadowBlur = 8; g.fillStyle = '#ffffff'; g.globalAlpha = 0.6; g.fillText(text, w / 2, h / 2);
  });
}

export function chalkTex(lines) {
  return canvasTex(512, 640, (g, w, h) => {
    g.fillStyle = '#23302a'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#8a6a44'; g.lineWidth = 24; g.strokeRect(0, 0, w, h);
    g.fillStyle = '#f2eee2'; g.textAlign = 'center';
    g.font = 'italic 46px Georgia, serif'; g.fillText(lines[0], w / 2, 80);
    g.font = '28px Georgia, serif';
    lines.slice(1).forEach((l, i) => g.fillText(l, w / 2, 150 + i * 52));
  });
}

// ——— Style industriel ———
export function rawBrickTex(repeat = [6, 3]) {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#5a4a42'; g.fillRect(0, 0, w, h);
    const bh = 28, bw = 84;
    for (let r = 0; r < h / bh; r++) {
      for (let c = -1; c < w / bw + 1; c++) {
        const x = c * bw + (r % 2 ? bw / 2 : 0);
        const v = Math.random();
        const base = v < 0.15 ? [96, 62, 50] : v < 0.3 ? [150, 92, 70] : [124, 70, 52];
        const j = Math.random() * 24 - 12;
        g.fillStyle = `rgb(${base[0] + j},${base[1] + j * 0.6},${base[2] + j * 0.5})`;
        g.fillRect(x + 2, r * bh + 2, bw - 4, bh - 4);
        // efflorescences / peinture blanche ancienne
        if (Math.random() < 0.25) { g.fillStyle = `rgba(230,225,215,${Math.random() * 0.25})`; g.fillRect(x + 2 + Math.random() * 30, r * bh + 2, 20 + Math.random() * 40, bh - 4); }
      }
    }
    for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.12})`; g.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
  }, repeat);
}

export function concreteTex(repeat = [4, 3], base = 168) {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = `rgb(${base},${base - 2},${base - 6})`; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      const x = Math.random() * w, y = Math.random() * h, r = 20 + Math.random() * 90;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      const d = Math.random() < 0.5 ? 0 : 255;
      gr.addColorStop(0, `rgba(${d},${d},${d},${0.04 + Math.random() * 0.05})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 2500; i++) { const v = Math.random() < 0.5 ? 60 : 220; g.fillStyle = `rgba(${v},${v},${v},${Math.random() * 0.25})`; g.fillRect(Math.random() * w, Math.random() * h, 1.5, 1.5); }
  }, repeat);
}

export function subwayTex(repeat = [8, 3]) {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#3a3a3a'; g.fillRect(0, 0, w, h);
    const th = 32, tw = 64;
    for (let r = 0; r < h / th; r++) for (let c = -1; c < w / tw + 1; c++) {
      const x = c * tw + (r % 2 ? tw / 2 : 0), y = r * th;
      const gr = g.createLinearGradient(0, y, 0, y + th);
      gr.addColorStop(0, '#fbfbf8'); gr.addColorStop(1, '#dedcd6');
      g.fillStyle = gr;
      g.beginPath(); g.roundRect(x + 2, y + 2, tw - 4, th - 4, 5); g.fill();
    }
  }, repeat);
}

export function cityTex(night) {
  return canvasTex(1024, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    if (night) { gr.addColorStop(0, '#05070f'); gr.addColorStop(0.75, '#1c2140'); gr.addColorStop(1, '#3a2a40'); }
    else { gr.addColorStop(0, '#b9cfe0'); gr.addColorStop(0.75, '#e8e6e0'); gr.addColorStop(1, '#f1e6d4'); }
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    if (night) for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(255,255,240,${Math.random() * 0.7})`; g.fillRect(Math.random() * w, Math.random() * h * 0.4, 1.5, 1.5); }
    // deux plans d’immeubles
    const layers = night ? [['#151a2c', 0.45], ['#0a0c14', 0.3]] : [['#a9b4bf', 0.45], ['#7d8792', 0.3]];
    let seed = 7;
    const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
    layers.forEach(([col, top], k) => {
      let x = -20;
      while (x < w) {
        const bw = 40 + rnd() * 90, bh = h * (top + rnd() * 0.35) + k * 40;
        const y = h - bh;
        g.fillStyle = col; g.fillRect(x, y, bw, bh);
        if (rnd() < 0.25) { // château d’eau
          g.fillRect(x + bw * 0.3, y - 34, 26, 22); g.fillRect(x + bw * 0.3 + 4, y - 12, 2, 12); g.fillRect(x + bw * 0.3 + 20, y - 12, 2, 12);
          g.beginPath(); g.moveTo(x + bw * 0.3 - 2, y - 34); g.lineTo(x + bw * 0.3 + 13, y - 46); g.lineTo(x + bw * 0.3 + 28, y - 34); g.fill();
        }
        // fenêtres
        for (let wy = y + 10; wy < h - 8; wy += 16) for (let wx = x + 6; wx < x + bw - 8; wx += 12) {
          if (night) { if (rnd() < 0.35) { g.fillStyle = rnd() < 0.8 ? 'rgba(255,200,110,0.85)' : 'rgba(180,220,255,0.7)'; g.fillRect(wx, wy, 6, 8); } }
          else if (rnd() < 0.5) { g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(wx, wy, 6, 8); }
        }
        x += bw + rnd() * 6;
      }
    });
  });
}

export function stencilTex() {
  return canvasTex(1024, 300, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = 'rgba(245,242,235,0.92)';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '600 150px Oswald, "Arial Narrow", Impact, sans-serif';
    g.fillText('NIGHT & DAY', w / 2, h * 0.42);
    g.font = '500 40px Oswald, "Arial Narrow", sans-serif';
    g.fillText('C O F F E E   R O A S T E R S   ·   E S T .  2 0 2 6', w / 2, h * 0.85);
    // usure de peinture
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.6})`; g.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 4, 2 + Math.random() * 3); }
  });
}

export function letterboardTex(lines) {
  return canvasTex(512, 640, (g, w, h) => {
    g.fillStyle = '#151515'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#262626'; g.lineWidth = 1;
    for (let y = 0; y < h; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.fillStyle = '#f2f0ea'; g.textAlign = 'center';
    g.font = '600 52px Oswald, "Arial Narrow", sans-serif'; g.fillText(lines[0].toUpperCase(), w / 2, 90);
    g.font = '500 30px Oswald, "Arial Narrow", sans-serif';
    lines.slice(1).forEach((l, i) => g.fillText(l.toUpperCase(), w / 2, 170 + i * 62));
  });
}
