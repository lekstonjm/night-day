import * as THREE from 'three';
import { VESSELS } from '../data/vessels.js';
import { labelTex, woodTex } from './textures.js';

// ——— Matériaux ———
export const M = {
  std: (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...o }),
  chrome: () => new THREE.MeshStandardMaterial({ color: '#d8d8dc', roughness: 0.15, metalness: 1 }),
  brass: () => new THREE.MeshStandardMaterial({ color: '#c9a050', roughness: 0.3, metalness: 1 }),
  copper: () => new THREE.MeshStandardMaterial({ color: '#c87a4a', roughness: 0.3, metalness: 1 }),
  black: () => new THREE.MeshStandardMaterial({ color: '#1c1c1e', roughness: 0.45, metalness: 0.3 }),
  wood: (c = '#8a5a35') => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }),
  ceramic: (c = '#f3eee6') => new THREE.MeshStandardMaterial({ color: c, roughness: 0.25 }),
  glass: (tint = '#ffffff', op = 0.22) => new THREE.MeshPhysicalMaterial({
    color: tint, roughness: 0.05, metalness: 0, transparent: true, opacity: op,
    side: THREE.DoubleSide, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.05,
  }),
  liquid: (c, op = 0.85) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.15, transparent: op < 1, opacity: op }),
};

const mesh = (geo, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  return m;
};
const cyl = (rt, rb, h, mat, seg = 24) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
const box = (w, h, d, mat) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
const sph = (r, mat, seg = 20) => new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg * 0.6)), mat);
const rot = (m, a, v) => { m.rotation[a] = v; return m; };
const at = (m, x, y, z) => { m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; return m; };

// ——— Profils de contenants ———
export function radiusAt(profile, y) {
  if (y <= profile[0][1]) return profile[0][0] || profile[1][0];
  for (let i = 1; i < profile.length; i++) {
    const [r0, y0] = profile[i - 1], [r1, y1] = profile[i];
    if (y <= y1) return y1 === y0 ? r1 : r0 + ((y - y0) / (y1 - y0)) * (r1 - r0);
  }
  return profile[profile.length - 1][0];
}

function segmentPoints(profile, ya, yb, k = 0.94) {
  const pts = [new THREE.Vector2(0, ya), new THREE.Vector2(radiusAt(profile, ya) * k, ya)];
  for (const [r, y] of profile) if (y > ya && y < yb) pts.push(new THREE.Vector2(r * k, y));
  pts.push(new THREE.Vector2(radiusAt(profile, yb) * k, yb), new THREE.Vector2(0, yb));
  return pts;
}

export function buildVessel(id, scale = 1) {
  const v = VESSELS[id];
  const g = new THREE.Group();
  const prof = v.profile;
  const top = prof[prof.length - 1];
  const rim = top[1];
  const outer = prof.filter(([r]) => r > 0).map(([r, y]) => new THREE.Vector2(r + 0.004, y));
  // fond
  const yb = v.stem ? v.stem : prof[0][1];
  outer.unshift(new THREE.Vector2(0, v.stem ? yb - 0.004 : 0), new THREE.Vector2(radiusAt(prof, yb) + 0.004, v.stem ? yb - 0.004 : 0));
  if (v.kind === 'cup') {
    const body = mesh(new THREE.LatheGeometry(outer, 32), M.ceramic(v.color));
    g.add(body);
    const inner = mesh(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 32), M.ceramic('#f8f4ec'));
    inner.material.side = THREE.BackSide;
    g.add(inner);
    const h = mesh(new THREE.TorusGeometry(rim * 0.28, 0.005, 8, 16, Math.PI * 1.2), M.ceramic(v.color));
    h.position.set(top[0] + 0.006, rim * 0.55, 0); h.rotation.z = -Math.PI * 0.6;
    g.add(h);
    if (id !== 'mug' && id !== 'teacup') {
      const saucer = mesh(new THREE.CylinderGeometry(top[0] * 1.9, top[0] * 1.5, 0.008, 32), M.ceramic(v.color));
      saucer.position.y = 0.004; g.add(saucer);
    }
  } else {
    const glassMat = M.glass();
    g.add(mesh(new THREE.LatheGeometry(outer, 32), glassMat));
    if (v.stem) {
      g.add(at(cyl(0.004, 0.005, v.stem, glassMat, 12), 0, v.stem / 2, 0));
      g.add(at(cyl(top[0] * 0.7, top[0] * 0.75, 0.004, glassMat, 32), 0, 0.002, 0));
    } else {
      g.add(at(cyl(radiusAt(prof, yb) + 0.004, radiusAt(prof, yb) + 0.004, yb, M.glass('#ffffff', 0.35), 32), 0, yb / 2, 0));
    }
  }
  const liquid = new THREE.Group();
  g.add(liquid);
  g.userData = { vesselId: id, liquid, prof, kind: v.kind };
  g.scale.setScalar(scale);
  return g;
}

// Met à jour le contenu liquide (couches, mousse, glace, garnitures)
export function setVesselContent(vgroup, visual) {
  const { liquid, prof } = vgroup.userData;
  liquid.clear();
  if (!visual || !visual.layers.length && !visual.ice) return;
  const yb = prof[0][1] + 0.001;
  const yt = prof[prof.length - 1][1];
  const H = yt - yb;
  const total = visual.layers.reduce((s, l) => s + l.vol, 0) || 1;
  let y = yb;
  const fillTop = yb + H * visual.fill;
  const foamH = visual.foam ? Math.min(H * visual.foam.amount, H * 0.3) : 0;
  const liqTop = fillTop - foamH * 0.6;
  for (const l of visual.layers) {
    const h = (l.vol / total) * (liqTop - yb);
    if (h < 0.0005) continue;
    const m = mesh(new THREE.LatheGeometry(segmentPoints(prof, y, y + h), 32), M.liquid(l.color, visual.frozen ? 1 : 0.9));
    m.castShadow = false;
    liquid.add(m);
    y += h;
  }
  if (visual.foam && visual.layers.length) {
    const m = mesh(new THREE.LatheGeometry(segmentPoints(prof, y, Math.min(yt, y + foamH), 0.96), 32), M.std(visual.foam.color, { roughness: 0.9 }));
    liquid.add(m);
    y += foamH;
  }
  if (visual.ice) {
    const iceMat = new THREE.MeshPhysicalMaterial({ color: '#eaf6ff', roughness: 0.1, transparent: true, opacity: 0.55 });
    const r = radiusAt(prof, (yb + yt) / 2);
    if (visual.ice === 'big') liquid.add(at(box(r * 1.2, r * 1.2, r * 1.2, iceMat), 0, yb + r * 0.65, 0));
    else for (let i = 0; i < 4; i++) {
      const c = at(box(r * 0.6, r * 0.6, r * 0.6, iceMat), Math.cos(i * 1.7) * r * 0.4, yb + r * 0.4 + i * r * 0.45, Math.sin(i * 1.7) * r * 0.4);
      c.rotation.set(i, i * 0.7, 0); liquid.add(c);
    }
  }
  const rTop = prof[prof.length - 1][0];
  for (const gname of visual.garnishes || []) {
    let gm;
    if (gname === 'zest_orange' || gname === 'zest_lemon') {
      gm = at(new THREE.Mesh(new THREE.TorusGeometry(rTop * 0.35, rTop * 0.08, 6, 16, Math.PI * 1.5), M.std(gname === 'zest_orange' ? '#f08a1c' : '#f2d43c')), rTop * 0.6, yt + 0.004, 0);
      gm.rotation.x = Math.PI / 2;
    } else if (gname === 'lime' || gname === 'passion') {
      gm = at(cyl(rTop * 0.45, rTop * 0.45, 0.006, M.std(gname === 'lime' ? '#9ccc4a' : '#f0b62c')), rTop * 0.75, yt, 0);
      gm.rotation.z = Math.PI / 2.4;
    } else if (gname === 'beans') {
      gm = new THREE.Group();
      for (let i = 0; i < 3; i++) gm.add(at(sph(rTop * 0.09, M.std('#3a2010')), Math.cos(i * 2.1) * rTop * 0.15, fillTop + 0.002, Math.sin(i * 2.1) * rTop * 0.15));
    } else if (gname === 'chantilly') {
      gm = at(sph(rTop * 0.7, M.std('#fffaf0', { roughness: 0.9 })), 0, fillTop, 0);
      gm.scale.y = 0.6;
    } else if (gname === 'salt') {
      gm = at(new THREE.Mesh(new THREE.TorusGeometry(rTop, 0.003, 6, 32), M.std('#ffffff', { roughness: 1 })), 0, yt, 0);
      gm.rotation.x = Math.PI / 2;
    }
    if (gm) liquid.add(gm);
  }
}

// ——— Postes de travail ———
function labelPlate(text, w = 0.4) {
  const t = labelTex(text, '#2a1d14', '#e8d3a8');
  t.repeat.set(0.5, 1);
  return new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.25), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }));
}

export const STATION_BUILDERS = {
  grinder() {
    const g = new THREE.Group();
    const body = M.std('#2b2b2e', { metalness: 0.5, roughness: 0.35 });
    g.add(at(box(0.26, 0.06, 0.3, body), 0, 0.03, 0));
    g.add(at(cyl(0.09, 0.11, 0.32, body), 0, 0.22, 0));
    g.add(at(cyl(0.12, 0.05, 0.22, M.glass('#d8c7b0', 0.35)), 0, 0.49, 0));
    g.add(at(cyl(0.085, 0.04, 0.12, M.std('#3a2414', { roughness: 0.9 })), 0, 0.45, 0));
    g.add(at(cyl(0.125, 0.125, 0.025, M.chrome()), 0, 0.61, 0));
    g.add(at(box(0.08, 0.04, 0.08, M.chrome()), 0, 0.12, 0.13));
    return g;
  },
  espresso() {
    const g = new THREE.Group();
    const enamel = M.std('#232325', { roughness: 0.35, metalness: 0.6 });
    g.add(at(box(0.95, 0.46, 0.5, enamel), 0, 0.29, -0.05));
    g.add(at(box(1.0, 0.04, 0.55, M.chrome()), 0, 0.53, -0.05));
    g.add(at(box(0.9, 0.04, 0.3, M.chrome()), 0, 0.03, 0.18));
    for (const x of [-0.22, 0.22]) {
      g.add(at(cyl(0.06, 0.06, 0.07, M.chrome()), x, 0.32, 0.24));
      const pf = at(cyl(0.05, 0.045, 0.04, M.chrome()), x, 0.27, 0.26); g.add(pf);
      const handle = at(cyl(0.018, 0.022, 0.2, M.wood('#5a3620')), x, 0.26, 0.38); handle.rotation.x = Math.PI / 2; g.add(handle);
      g.add(at(cyl(0.03, 0.025, 0.06, M.ceramic('#f5efe6')), x, 0.09, 0.25));
    }
    const gauge = at(cyl(0.06, 0.06, 0.02, M.ceramic('#fffaf0')), 0, 0.42, 0.205); gauge.rotation.x = Math.PI / 2; g.add(gauge);
    const ring = at(new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.008, 8, 24), M.brass()), 0, 0.42, 0.215); g.add(ring);
    const pl = labelPlate('Night & Day', 0.3); pl.position.set(0, 0.16, 0.201); g.add(pl);
    for (let i = 0; i < 3; i++) g.add(at(cyl(0.035, 0.03, 0.05, M.ceramic(['#e9dccb', '#7d8f7a', '#f5efe6'][i])), -0.25 + i * 0.25, 0.58, -0.1));
    return g;
  },
  steam() {
    const g = new THREE.Group();
    g.add(at(cyl(0.12, 0.14, 0.05, M.chrome()), 0, 0.025, 0));
    g.add(at(cyl(0.02, 0.02, 0.5, M.chrome()), -0.08, 0.27, -0.05));
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(-0.08, 0.52, -0.05), new THREE.Vector3(0, 0.55, 0), new THREE.Vector3(0.05, 0.45, 0.02), new THREE.Vector3(0.05, 0.25, 0.02)]);
    g.add(at(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.008, 8), M.chrome()), 0, 0, 0));
    const pitcher = new THREE.LatheGeometry([[0, 0], [0.07, 0], [0.075, 0.08], [0.06, 0.16], [0.065, 0.17]].map(([r, y]) => new THREE.Vector2(r, y)), 24);
    g.add(at(new THREE.Mesh(pitcher, M.chrome()), 0.05, 0.05, 0.02));
    return g;
  },
  smoke() {
    const g = new THREE.Group();
    g.add(at(cyl(0.2, 0.2, 0.04, M.wood('#4a2c18')), 0, 0.02, 0));
    g.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.glass('#ffffff', 0.25)), 0, 0.04, 0));
    g.add(at(sph(0.025, M.std('#6b4a2b')), 0, 0.22, 0));
    g.add(at(box(0.08, 0.14, 0.1, M.black()), 0.28, 0.07, 0.05));
    g.add(rot(at(cyl(0.01, 0.01, 0.2, M.std('#9a8a7a')), 0.18, 0.12, 0.05), 'z', 1.2));
    const smoke = at(sph(0.1, new THREE.MeshStandardMaterial({ color: '#cccccc', transparent: true, opacity: 0.25 })), 0, 0.1, 0);
    smoke.scale.y = 0.6; g.add(smoke);
    return g;
  },
  v60() {
    const g = new THREE.Group();
    g.add(at(box(0.3, 0.02, 0.3, M.wood('#a77b4f')), 0, 0.01, 0));
    for (const x of [-0.12, 0.12]) g.add(at(box(0.02, 0.36, 0.02, M.wood('#a77b4f')), x, 0.19, 0));
    g.add(at(box(0.3, 0.02, 0.18, M.wood('#a77b4f')), 0, 0.37, 0));
    const cone = new THREE.LatheGeometry([[0.02, 0], [0.025, 0], [0.11, 0.12], [0.12, 0.13]].map(([r, y]) => new THREE.Vector2(r, y)), 28);
    const c = at(new THREE.Mesh(cone, M.ceramic('#fbf8f2')), 0, 0.38, 0); c.material.side = THREE.DoubleSide; g.add(c);
    const carafe = new THREE.LatheGeometry([[0, 0], [0.08, 0], [0.09, 0.08], [0.05, 0.16], [0.055, 0.2]].map(([r, y]) => new THREE.Vector2(r, y)), 24);
    g.add(at(new THREE.Mesh(carafe, M.glass()), 0, 0.02, 0));
    g.add(at(cyl(0.075, 0.085, 0.05, M.liquid('#5a2f14', 0.8)), 0, 0.05, 0));
    return g;
  },
  shaker() {
    const g = new THREE.Group();
    g.add(at(cyl(0.065, 0.05, 0.3, M.chrome()), -0.05, 0.15, 0));
    const t2 = at(cyl(0.055, 0.045, 0.2, M.chrome()), 0.1, 0.12, 0.02); t2.rotation.z = -0.3; g.add(t2);
    g.add(at(cyl(0.025, 0.015, 0.05, M.brass()), 0.22, 0.025, 0.08));
    g.add(at(cyl(0.015, 0.025, 0.05, M.brass()), 0.22, 0.075, 0.08));
    const st = at(cyl(0.05, 0.05, 0.01, M.chrome()), 0.2, 0.005, -0.08); g.add(st);
    return g;
  },
  kettle() {
    const g = new THREE.Group();
    g.add(at(box(0.24, 0.03, 0.24, M.black()), 0, 0.015, 0));
    g.add(at(cyl(0.085, 0.1, 0.18, M.std('#202022', { roughness: 0.6, metalness: 0.4 })), 0, 0.12, 0));
    g.add(at(cyl(0.03, 0.05, 0.03, M.copper()), 0, 0.225, 0));
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0.08, 0.06, 0), new THREE.Vector3(0.16, 0.1, 0), new THREE.Vector3(0.18, 0.22, 0), new THREE.Vector3(0.24, 0.26, 0)]);
    g.add(at(new THREE.Mesh(new THREE.TubeGeometry(curve, 20, 0.009, 8), M.std('#202022', { metalness: 0.4 })), 0, 0, 0));
    const h = at(new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 8, 20, Math.PI), M.wood('#3d2516')), -0.09, 0.15, 0); h.rotation.z = Math.PI / 2; g.add(h);
    return g;
  },
  mixing() {
    const g = new THREE.Group();
    const crystal = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.02, transparent: true, opacity: 0.35, flatShading: true, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
    g.add(at(cyl(0.085, 0.08, 0.2, crystal, 12), 0, 0.1, 0));
    g.add(at(cyl(0.075, 0.07, 0.08, M.liquid('#8a2a18', 0.7)), 0, 0.05, 0));
    const spoon = at(cyl(0.004, 0.004, 0.42, M.chrome(), 6), 0.02, 0.24, 0); spoon.rotation.z = 0.15; g.add(spoon);
    g.add(at(cyl(0.05, 0.05, 0.01, M.chrome()), 0.2, 0.005, 0.05));
    return g;
  },
  rack() {
    const g = new THREE.Group();
    g.add(at(box(0.7, 0.03, 0.28, M.wood('#6b4426')), 0, 0.015, 0));
    const day = ['espresso', 'cappuccino', 'latte', 'mug', 'teacup', 'highball'];
    const night = ['coupe', 'martini', 'tumbler', 'flute', 'margarita', 'highball'];
    const gd = new THREE.Group(); gd.userData.mode = 'day';
    const gn = new THREE.Group(); gn.userData.mode = 'night';
    day.forEach((v, i) => { const m = buildVessel(v, 1.6); m.position.set(-0.27 + (i % 3) * 0.27, 0.03, i < 3 ? 0.07 : -0.08); gd.add(m); });
    night.forEach((v, i) => { const m = buildVessel(v, 1.3); m.position.set(-0.27 + (i % 3) * 0.27, 0.03, i < 3 ? 0.07 : -0.08); gn.add(m); });
    g.add(gd, gn);
    g.userData.modeChildren = [gd, gn];
    return g;
  },
  ice() {
    const g = new THREE.Group();
    const bucket = new THREE.LatheGeometry([[0, 0], [0.12, 0], [0.15, 0.2], [0.155, 0.21]].map(([r, y]) => new THREE.Vector2(r, y)), 28);
    const b = at(new THREE.Mesh(bucket, M.chrome()), 0, 0, 0); b.material.side = THREE.DoubleSide; g.add(b);
    const iceMat = new THREE.MeshPhysicalMaterial({ color: '#e6f4ff', roughness: 0.05, transparent: true, opacity: 0.7 });
    for (let i = 0; i < 14; i++) {
      const c = at(box(0.045, 0.045, 0.045, iceMat), (Math.random() - 0.5) * 0.18, 0.17 + Math.random() * 0.04, (Math.random() - 0.5) * 0.18);
      c.rotation.set(Math.random() * 3, Math.random() * 3, 0); g.add(c);
    }
    const tong = at(box(0.01, 0.01, 0.22, M.chrome()), 0.08, 0.24, 0.05); tong.rotation.x = -0.6; g.add(tong);
    return g;
  },
  garnish() {
    const g = new THREE.Group();
    g.add(at(box(0.6, 0.03, 0.34, M.wood('#9a6b3f')), 0, 0.015, 0));
    const bowl = (x, z, color, items) => {
      const bg = new THREE.Group();
      const geo = new THREE.LatheGeometry([[0, 0], [0.05, 0], [0.08, 0.05]].map(([r, y]) => new THREE.Vector2(r, y)), 20);
      const bm = at(new THREE.Mesh(geo, M.ceramic('#efe8dc')), 0, 0.03, 0); bm.material.side = THREE.DoubleSide; bg.add(bm);
      for (let i = 0; i < items; i++) bg.add(at(sph(0.022, M.std(color)), Math.cos(i * 2.4) * 0.03, 0.065, Math.sin(i * 2.4) * 0.03));
      bg.position.set(x, 0, z);
      return bg;
    };
    const both = new THREE.Group();
    both.add(bowl(-0.2, -0.08, '#f08a1c', 4));
    const day = new THREE.Group(); day.userData.mode = 'day';
    day.add(bowl(0, -0.08, '#8a4a22', 5), bowl(0.2, -0.08, '#fffaf0', 4), bowl(0, 0.08, '#5a2a14', 6));
    const night = new THREE.Group(); night.userData.mode = 'night';
    night.add(bowl(0, -0.08, '#f2d43c', 4), bowl(0.2, -0.08, '#7fb33a', 4), bowl(-0.2, 0.08, '#3a2010', 7), bowl(0, 0.08, '#7b2d5a', 3), bowl(0.2, 0.08, '#ffffff', 6));
    const oil = at(cyl(0.02, 0.03, 0.12, M.glass('#c8b84a', 0.6)), -0.2, 0.09, 0.09); night.add(oil);
    g.add(both, day, night);
    g.userData.modeChildren = [day, night];
    return g;
  },
  tea() {
    const g = new THREE.Group();
    g.add(at(box(0.5, 0.02, 0.3, M.wood('#c2a46c')), 0, 0.01, 0));
    const chawan = new THREE.LatheGeometry([[0, 0], [0.05, 0], [0.08, 0.05], [0.085, 0.08]].map(([r, y]) => new THREE.Vector2(r, y)), 24);
    const cw = at(new THREE.Mesh(chawan, M.ceramic('#3e4a3a')), -0.12, 0.02, 0); cw.material.side = THREE.DoubleSide; g.add(cw);
    g.add(at(cyl(0.07, 0.07, 0.01, M.liquid('#7aa43a', 1)), -0.12, 0.08, 0));
    g.add(at(cyl(0.035, 0.02, 0.09, M.std('#e2cf9a')), 0.02, 0.06, 0.08));
    g.add(at(sph(0.08, M.ceramic('#a8b89c')), 0.15, 0.09, -0.02));
    const sp = at(cyl(0.01, 0.018, 0.09, M.ceramic('#a8b89c')), 0.24, 0.11, -0.02); sp.rotation.z = -0.9; g.add(sp);
    g.add(at(cyl(0.02, 0.025, 0.03, M.ceramic('#a8b89c')), 0.15, 0.175, -0.02));
    return g;
  },
  champagne() {
    const g = new THREE.Group();
    const bucket = new THREE.LatheGeometry([[0, 0], [0.13, 0], [0.16, 0.26], [0.165, 0.27]].map(([r, y]) => new THREE.Vector2(r, y)), 28);
    const b = at(new THREE.Mesh(bucket, M.chrome()), 0, 0, 0); b.material.side = THREE.DoubleSide; g.add(b);
    const bottle = (color, label, rz, x) => {
      const bg = new THREE.Group();
      bg.add(at(cyl(0.045, 0.048, 0.26, M.std(color, { roughness: 0.2 })), 0, 0.13, 0));
      bg.add(at(cyl(0.016, 0.044, 0.1, M.std(color, { roughness: 0.2 })), 0, 0.31, 0));
      bg.add(at(cyl(0.018, 0.018, 0.06, M.std(label, { metalness: 0.8, roughness: 0.3 })), 0, 0.37, 0));
      bg.add(at(cyl(0.049, 0.049, 0.08, M.std(label, { metalness: 0.6 })), 0, 0.17, 0));
      bg.position.set(x, 0.05, 0); bg.rotation.z = rz;
      return bg;
    };
    g.add(bottle('#1f2b1c', '#e8a0a8', 0.25, -0.05), bottle('#1f2b1c', '#d8b860', -0.2, 0.05));
    return g;
  },
  coldbrew() {
    const g = new THREE.Group();
    const w = M.wood('#5a3a22');
    g.add(at(box(0.36, 0.03, 0.3, w), 0, 0.015, 0));
    for (const x of [-0.15, 0.15]) g.add(at(box(0.025, 1.0, 0.025, w), x, 0.5, 0));
    g.add(at(box(0.36, 0.03, 0.12, w), 0, 1.0, 0));
    g.add(at(sph(0.11, M.glass('#ffffff', 0.25)), 0, 0.85, 0));
    g.add(at(sph(0.09, M.liquid('#cfe3ea', 0.35)), 0, 0.84, 0));
    g.add(at(cyl(0.004, 0.004, 0.2, M.glass('#ffffff', 0.5)), 0, 0.66, 0));
    g.add(at(cyl(0.07, 0.04, 0.16, M.glass('#ffffff', 0.25)), 0, 0.52, 0));
    g.add(at(cyl(0.06, 0.035, 0.1, M.liquid('#3a1a08', 0.85)), 0, 0.49, 0));
    const coil = new THREE.Mesh(new THREE.TorusKnotGeometry(0.04, 0.004, 64, 6, 1, 6), M.glass('#ffffff', 0.4));
    g.add(at(coil, 0, 0.32, 0));
    const carafe = new THREE.LatheGeometry([[0, 0], [0.08, 0], [0.09, 0.1], [0.04, 0.18], [0.045, 0.22]].map(([r, y]) => new THREE.Vector2(r, y)), 24);
    g.add(at(new THREE.Mesh(carafe, M.glass()), 0, 0.03, 0));
    g.add(at(cyl(0.08, 0.085, 0.07, M.liquid('#2b1408', 0.9)), 0, 0.07, 0));
    return g;
  },
  blender() {
    const g = new THREE.Group();
    g.add(at(box(0.22, 0.16, 0.22, M.black()), 0, 0.08, 0));
    g.add(rot(at(cyl(0.02, 0.02, 0.01, M.chrome()), 0, 0.12, 0.112), 'x', Math.PI / 2));
    g.add(rot(at(cyl(0.11, 0.075, 0.34, M.glass('#ffffff', 0.25), 4), 0, 0.33, 0), 'y', Math.PI / 4));
    g.add(rot(at(cyl(0.07, 0.06, 0.12, M.liquid('#e9efc0', 0.8), 4), 0, 0.23, 0), 'y', Math.PI / 4));
    g.add(rot(at(cyl(0.115, 0.115, 0.03, M.black(), 4), 0, 0.51, 0), 'y', Math.PI / 4));
    return g;
  },
};

// ——— Ingrédients (étagères) ———
const LIQ_ALPHA = 0.85;
export function buildIngredient(id, ing) {
  const g = new THREE.Group();
  const kind = ing.kind;
  if (kind === 'tin') {
    g.add(at(cyl(0.085, 0.085, 0.24, M.std(ing.color, { metalness: 0.3, roughness: 0.4 })), 0, 0.12, 0));
    const band = at(new THREE.Mesh(new THREE.CylinderGeometry(0.0865, 0.0865, 0.14, 32, 1, true), new THREE.MeshStandardMaterial({ map: labelTex(ing.short, '#f4ead6', '#2a1d14', id.startsWith('bean') ? 'grains' : 'feuilles'), roughness: 0.6 })), 0, 0.12, 0);
    band.rotation.y = -Math.PI / 2; g.add(band);
    g.add(at(cyl(0.088, 0.088, 0.02, M.brass()), 0, 0.245, 0));
  } else if (kind === 'jar') {
    g.add(at(cyl(0.08, 0.08, 0.2, M.glass('#ffffff', 0.3)), 0, 0.1, 0));
    g.add(at(cyl(0.072, 0.072, 0.15, M.std(ing.color, { roughness: 0.9 })), 0, 0.08, 0));
    g.add(at(cyl(0.07, 0.07, 0.04, M.wood('#b98a5a')), 0, 0.22, 0));
    const band = at(new THREE.Mesh(new THREE.CylinderGeometry(0.0815, 0.0815, 0.07, 32, 1, true), new THREE.MeshStandardMaterial({ map: labelTex(ing.short, '#f4ead6', '#2a1d14'), roughness: 0.6 })), 0, 0.1, 0);
    band.rotation.y = -Math.PI / 2; g.add(band);
  } else if (kind === 'carton') {
    const prof = [[0, 0], [0.07, 0], [0.075, 0.18], [0.04, 0.25], [0.035, 0.3]].map(([r, y]) => new THREE.Vector2(r, y));
    g.add(at(new THREE.Mesh(new THREE.LatheGeometry(prof, 24), M.glass('#ffffff', 0.3)), 0, 0, 0));
    g.add(at(cyl(0.068, 0.068, 0.2, M.std(ing.liquid.color, { roughness: 0.4 })), 0, 0.1, 0));
    g.add(at(cyl(0.037, 0.037, 0.02, M.std(id === 'milk_oat' ? '#c49a4a' : '#5e7fa8')), 0, 0.31, 0));
    const band = at(new THREE.Mesh(new THREE.CylinderGeometry(0.077, 0.077, 0.07, 32, 1, true), new THREE.MeshStandardMaterial({ map: labelTex(ing.short, id === 'milk_oat' ? '#d9c08b' : '#5e7fa8', '#ffffff'), roughness: 0.6 })), 0, 0.1, 0);
    band.rotation.y = -Math.PI / 2; g.add(band);
  } else if (kind === 'bottle') {
    const shape = ing.shape;
    const lc = ing.liquid?.color || ing.color;
    let h = 0.34, r = 0.06, neck = 0.1;
    if (shape === 'tall') { h = 0.36; r = 0.052; neck = 0.12; }
    if (shape === 'round') { h = 0.26; r = 0.07; neck = 0.12; }
    if (shape === 'syrup') { h = 0.28; r = 0.05; neck = 0.08; }
    if (shape === 'soda') { h = 0.2; r = 0.04; neck = 0.08; }
    if (shape === 'dasher') { h = 0.16; r = 0.04; neck = 0.06; }
    if (shape === 'decanter') { h = 0.22; r = 0.08; neck = 0.08; }
    const glass = M.glass(shape === 'decanter' ? '#ffffff' : '#e8f0e8', 0.3);
    if (shape === 'square' || shape === 'decanter') {
      g.add(rot(at(cyl(r * 1.1, r * 1.1, h, glass, 4), 0, h / 2, 0), 'y', Math.PI / 4));
      g.add(rot(at(cyl(r * 1.0, r * 1.0, h * 0.85, M.liquid(lc, LIQ_ALPHA), 4), 0, h * 0.44, 0), 'y', Math.PI / 4));
    } else {
      g.add(at(cyl(r, r, h, glass), 0, h / 2, 0));
      g.add(at(cyl(r * 0.92, r * 0.92, h * 0.85, M.liquid(lc, LIQ_ALPHA)), 0, h * 0.44, 0));
    }
    g.add(at(cyl(r * 0.3, r * (shape === 'square' ? 0.9 : 0.95), neck * 0.45, glass), 0, h + neck * 0.22, 0));
    g.add(at(cyl(r * 0.3, r * 0.3, neck * 0.6, glass), 0, h + neck * 0.7, 0));
    if (shape === 'syrup') {
      g.add(at(cyl(0.02, 0.025, 0.05, M.black()), 0, h + neck + 0.01, 0));
      const nz = at(cyl(0.006, 0.006, 0.06, M.black()), 0.03, h + neck + 0.04, 0); nz.rotation.z = Math.PI / 2; g.add(nz);
    } else if (shape === 'decanter') {
      g.add(at(sph(0.04, glass), 0, h + neck + 0.03, 0));
    } else {
      g.add(at(cyl(r * 0.34, r * 0.34, 0.04, M.std(shape === 'tall' ? '#c9a050' : '#2a1a10', { metalness: shape === 'tall' ? 0.8 : 0 })), 0, h + neck + 0.01, 0));
    }
    const labelColors = { syrup: ['#f4ead6', '#3a2a1a'], dasher: ['#f6f0dc', '#8a1a10'], soda: ['#e9f2ec', '#2e5a4a'] };
    const [bg, fg] = labelColors[shape] || [ing.color, isDark(ing.color) ? '#f4ead6' : '#1a120c'];
    const band = at(new THREE.Mesh(new THREE.CylinderGeometry(r * 1.03, r * 1.03, h * 0.4, 32, 1, true), new THREE.MeshStandardMaterial({ map: labelTex(ing.short, bg, fg), roughness: 0.5 })), 0, h * 0.45, 0);
    band.rotation.y = -Math.PI / 2;
    if (shape === 'square' || shape === 'decanter') band.scale.set(1.12, 1, 1.12);
    g.add(band);
  } else if (kind === 'fruit' || kind === 'egg') {
    const geo = new THREE.LatheGeometry([[0, 0], [0.09, 0], [0.13, 0.06], [0.135, 0.07]].map(([r, y]) => new THREE.Vector2(r, y)), 24);
    const b = at(new THREE.Mesh(geo, M.ceramic('#e8e0d0')), 0, 0, 0); b.material.side = THREE.DoubleSide; g.add(b);
    for (let i = 0; i < 5; i++) {
      const f = at(sph(0.045, M.std(ing.color, { roughness: kind === 'egg' ? 0.5 : 0.7 })), Math.cos(i * 1.3) * 0.06, 0.07 + (i > 2 ? 0.04 : 0), Math.sin(i * 1.3) * 0.06);
      if (kind === 'egg') f.scale.set(0.85, 1.15, 0.85);
      g.add(f);
    }
    if (id === 'passion_puree') g.add(at(cyl(0.04, 0.04, 0.005, M.std('#f0b62c')), 0.05, 0.14, 0.02));
  }
  return g;
}

function isDark(hex) {
  const n = parseInt(hex.slice(1), 16);
  return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 < 120;
}

export { woodTex };
