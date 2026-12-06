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
