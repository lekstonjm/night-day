import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { STATIONS } from '../data/stations.js';
import { INGREDIENTS, ingredientsForMode } from '../data/ingredients.js';
import { VESSELS } from '../data/vessels.js';
import { STATION_BUILDERS, buildIngredient, buildVessel, setVesselContent, M } from './builders.js';
import { woodTex, brickTex, tileTex, skyTex, signTex, chalkTex, canvasTex } from './textures.js';

const COUNTER_Y = 1.0;
const SHELF_Y = [1.62, 2.26, 2.9];
const SHELF_Z = -2.86;

// Palette d’ambiance (interpolée pendant la transition jour ↔ nuit)
const PAL = {
  day: { wall: '#efe4d0', floorTint: '#ffffff', hemiSky: '#fff4e0', hemiGround: '#8a7a60', hemi: 1.1, sun: 2.6, sunColor: '#ffe2b0', pend: 0.6, shelfLed: 0, candle: 0, env: 0.75, bg: '#d9c9ad', fog: '#d9c9ad', exposure: 1.05 },
  night: { wall: '#1f2b27', floorTint: '#7a6a5a', hemiSky: '#3a3a6a', hemiGround: '#140c08', hemi: 0.25, sun: 0.35, sunColor: '#8aa0ff', pend: 7, shelfLed: 2.4, candle: 1, env: 0.22, bg: '#0b0d12', fog: '#0b0d12', exposure: 1.15 },
};

export class BarScene {
  constructor(container) {
    this.container = container;
    this.mode = 'day';
    this.blend = 0; // 0 = jour, 1 = nuit
    this.blendTarget = 0;
    this.pickables = [];
    this.byId = new Map();
    this.modeObjects = [];
    this.slots = [];
    this.hovered = null;
    this.onPick = null;
    this.onHover = null;
    this.lastT = performance.now();
    this.elapsed = 0;
    this.camX = 0;
    this.zoom = 1;
    this.fx = [];

    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' }));
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(r.domElement);

    this.scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(r);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.fog = new THREE.Fog('#d9c9ad', 14, 30);

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.05, 60);
    this.target = new THREE.Vector3(0, 1.55, -0.9);

    this.buildRoom();
    this.buildLights();
    this.buildStations();
    this.buildShelves();
    this.buildSlots();

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.bindInput();
    this.resize();
    window.addEventListener('resize', () => this.resize());
    this.applyBlend(0);
    this.setMode('day', true);
    r.setAnimationLoop(() => this.tick());
  }

  // ——————————————————— Salle ———————————————————
  buildRoom() {
    const s = this.scene;
    const floorMat = new THREE.MeshStandardMaterial({ map: tileTex([10, 5]), roughness: 0.85 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 12), floorMat);
    floor.rotation.x = -Math.PI / 2; floor.position.z = 1; floor.receiveShadow = true;
    s.add(floor);
    this.floorMat = floorMat;

    // Mur du fond avec deux fenêtres en arc
    this.wallMat = new THREE.MeshStandardMaterial({ map: brickTex([6, 3]), roughness: 0.95, color: PAL.day.wall });
    const W = 16, H = 4.6, wz = -3.2;
    const winX = [-6.1, 6.1], ww = 1.7, wy0 = 1.3, wy1 = 3.5;
    const wallPiece = (x0, x1, y0, y1) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.2), this.wallMat);
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, wz); m.receiveShadow = true; s.add(m);
    };
    wallPiece(-W / 2, winX[0] - ww / 2, 0, H);
    wallPiece(winX[0] + ww / 2, winX[1] - ww / 2, 0, H);
    wallPiece(winX[1] + ww / 2, W / 2, 0, H);
    for (const x of winX) {
      wallPiece(x - ww / 2, x + ww / 2, 0, wy0);
      wallPiece(x - ww / 2, x + ww / 2, wy1, H);
      const frameMat = M.wood('#4a3020');
      const fr = (w, h, px, py) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.1), frameMat); m.position.set(px, py, wz + 0.08); s.add(m); };
      fr(ww, 0.08, x, wy0); fr(ww, 0.08, x, wy1); fr(0.08, wy1 - wy0, x - ww / 2, (wy0 + wy1) / 2); fr(0.08, wy1 - wy0, x + ww / 2, (wy0 + wy1) / 2);
      fr(0.05, wy1 - wy0, x, (wy0 + wy1) / 2); fr(ww, 0.05, x, (wy0 + wy1) / 2 + 0.3);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(ww + 0.3, 0.06, 0.4), frameMat);
      sill.position.set(x, wy0 - 0.02, wz + 0.2); sill.castShadow = true; s.add(sill);
    }
    // Ciel / campagne derrière les fenêtres (fondu jour → nuit)
    this.skyDay = new THREE.Mesh(new THREE.PlaneGeometry(16, 6), new THREE.MeshBasicMaterial({ map: skyTex(false), fog: false }));
    this.skyNight = new THREE.Mesh(new THREE.PlaneGeometry(16, 6), new THREE.MeshBasicMaterial({ map: skyTex(true), transparent: true, opacity: 0, fog: false }));
    this.skyDay.position.set(0, 2.4, -4.5); this.skyNight.position.set(0, 2.4, -4.49);
    s.add(this.skyDay, this.skyNight);

    // Murs latéraux, plafond et poutres
    const sideMat = this.wallMat;
    for (const x of [-8, 8]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, H, 10), sideMat);
      m.position.set(x, H / 2, 1.8); m.receiveShadow = true; s.add(m);
    }
    const ceilMat = new THREE.MeshStandardMaterial({ map: woodTex('#b08a60', '#7a5a3a', [6, 2]), roughness: 0.9 });
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(16, 10), ceilMat);
    ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, 1.8); s.add(ceil);
    for (let i = 0; i < 5; i++) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(16, 0.22, 0.25), M.wood('#5a3a22'));
      b.position.set(0, H - 0.11, -2.6 + i * 2); s.add(b);
    }

    // Comptoir : façade en lambris, plateau de marbre, repose-pieds laiton
    const front = new THREE.Mesh(new THREE.BoxGeometry(12.4, COUNTER_Y - 0.05, 1.1), new THREE.MeshStandardMaterial({ map: woodTex('#6b4426', '#3e2614', [6, 1]), roughness: 0.6 }));
    front.position.set(0, (COUNTER_Y - 0.05) / 2, 0); front.receiveShadow = true; front.castShadow = true; s.add(front);
    for (let i = -6; i <= 6; i++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.7, 0.04), M.wood('#4a2c18'));
      p.position.set(i, 0.5, 0.56); s.add(p);
    }
    const marble = canvasTex(1024, 256, (g, w, h) => {
      g.fillStyle = '#f2efe9'; g.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) {
        g.strokeStyle = `rgba(120,115,110,${Math.random() * 0.35})`; g.lineWidth = Math.random() * 2;
        g.beginPath(); let x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y);
        for (let k = 0; k < 8; k++) { x += Math.random() * 120 - 30; y += Math.random() * 40 - 20; g.lineTo(x, y); }
        g.stroke();
      }
    });
    this.topMat = new THREE.MeshStandardMaterial({ map: marble, roughness: 0.25, metalness: 0 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.06, 1.35), this.topMat);
    top.position.set(0, COUNTER_Y - 0.03, 0); top.receiveShadow = true; top.castShadow = true; s.add(top);
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 12.2, 12), M.brass());
    rail.rotation.z = Math.PI / 2; rail.position.set(0, 0.22, 0.75); s.add(rail);

    // Tabourets
    for (let i = -4; i <= 4; i += 1.6) {
      const g = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.08, 24), M.std('#5b2a2a', { roughness: 0.5 }));
      seat.position.y = 0.78; g.add(seat);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.74, 10), M.brass());
      leg.position.y = 0.37; g.add(leg);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.012, 8, 24), M.brass());
      ring.rotation.x = Math.PI / 2; ring.position.y = 0.3; g.add(ring);
      g.position.set(i, 0, 1.25);
      g.traverse((o) => { o.castShadow = true; });
      s.add(g);
      this.stools = this.stools || [];
      this.stools.push(seat);
    }

    // Arrière-bar : meuble bas + étagères
    const back = new THREE.Mesh(new THREE.BoxGeometry(10.4, 1.0, 0.55), new THREE.MeshStandardMaterial({ map: woodTex('#5e3a20', '#3a2412', [5, 1]), roughness: 0.7 }));
    back.position.set(0, 0.5, -2.85); back.receiveShadow = true; s.add(back);
    this.ledMats = [];
    for (const y of SHELF_Y) {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(10, 0.05, 0.42), M.wood('#6b4426'));
      sh.position.set(0, y - 0.025, SHELF_Z); sh.castShadow = true; sh.receiveShadow = true; s.add(sh);
      const led = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.012, 0.02), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffb060', emissiveIntensity: 0 }));
      led.position.set(0, y - 0.056, SHELF_Z + 0.18); s.add(led);
      this.ledMats.push(led.material);
      for (const x of [-4.6, 0, 4.6]) {
        const br = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.3), M.brass());
        br.position.set(x, y - 0.1, SHELF_Z); s.add(br);
      }
    }
    // Miroir derrière les étagères (luxe nocturne)
    const mirror = new THREE.Mesh(new THREE.PlaneGeometry(10, 1.9), new THREE.MeshStandardMaterial({ color: '#8a8070', metalness: 1, roughness: 0.15 }));
    mirror.position.set(0, 2.3, -3.09); s.add(mirror);
    this.mirrorMat = mirror.material;

    // Enseignes : bois peint le jour, néon la nuit
    const boardTex = canvasTex(1024, 220, (g, w, h) => {
      g.fillStyle = '#2f3d34'; g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c9a050'; g.lineWidth = 10; g.strokeRect(12, 12, w - 24, h - 24);
      g.fillStyle = '#f1e6cf'; g.font = 'italic 700 96px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('Night & Day', w / 2, h / 2 - 8);
      g.font = '28px Georgia, serif'; g.fillText('— TORRÉFACTION · CAFÉ DE SPÉCIALITÉ —', w / 2, h - 40);
    });
    this.daySign = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.78), new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.6 }));
    this.daySign.position.set(0, 3.85, -3.08); s.add(this.daySign);
    this.neonMat = new THREE.MeshBasicMaterial({ map: signTex('Night & Day', '#ff4fa3'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    this.neon = new THREE.Mesh(new THREE.PlaneGeometry(4, 1), this.neonMat);
    this.neon.position.set(0, 3.86, -3.05); s.add(this.neon);

    // Ardoise de menu (côté gauche) et plantes (jour) / bougies (nuit)
    this.chalkDay = chalkTex(['La carte', 'Expresso Grand Cru', 'Cappuccino · Flat white', 'Filtre V60 · Geisha', 'Cold brew tonic', 'Chocolat 70 %', 'Matcha · Oolong']);
    this.chalkNight = chalkTex(['Cocktails', 'Olive Oil Sour', 'Porn Star rosé', 'Espresso Martini', 'Negroni · Old Fashioned', 'Margarita mezcal', 'French 75']);
    this.chalk = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.5), new THREE.MeshStandardMaterial({ map: this.chalkDay, roughness: 0.9 }));
    this.chalk.position.set(-7.88, 2.4, -1.2); this.chalk.rotation.y = Math.PI / 2; s.add(this.chalk);

    const dayDecor = new THREE.Group(); dayDecor.userData.mode = 'day';
    const plant = (x, y, z, sc = 1) => {
      const g = new THREE.Group();
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.26, 16), M.std('#b5643c', { roughness: 0.9 }));
      pot.position.y = 0.13; g.add(pot);
      for (let i = 0; i < 9; i++) {
        const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.12 + Math.random() * 0.08, 0), M.std(['#5f8a4a', '#7aa35a', '#4a7038'][i % 3], { flatShading: true }));
        leaf.position.set((Math.random() - 0.5) * 0.3, 0.35 + Math.random() * 0.35, (Math.random() - 0.5) * 0.3);
        g.add(leaf);
      }
      g.position.set(x, y, z); g.scale.setScalar(sc);
      g.traverse((o) => { o.castShadow = true; });
      return g;
    };
    dayDecor.add(plant(-6.1, 1.3, -2.95), plant(6.1, 1.3, -2.95), plant(-7.4, 0, 0.8, 2.2), plant(7.3, 0, 0.6, 2.4));
    // fleurs séchées suspendues
    for (let i = 0; i < 7; i++) {
      const b = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.35, 6), M.std(['#d8b878', '#c9a0a0', '#e8d8b0'][i % 3], { flatShading: true }));
      b.position.set(-3 + i, 4.25, -2.6); b.rotation.x = Math.PI; dayDecor.add(b);
    }
    s.add(dayDecor);
    this.modeObjects.push(dayDecor);

    const nightDecor = new THREE.Group(); nightDecor.userData.mode = 'night';
    this.candles = [];
    for (const x of [-5.6, -2.2, 2.6, 5.6]) {
      const c = new THREE.Group();
      const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.12, 12), M.std('#f4ead6'));
      wax.position.y = 0.06; c.add(wax);
      const holder = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 16, 1, true), M.glass('#ffb060', 0.35));
      holder.position.y = 0.05; c.add(holder);
      const flame = new THREE.Mesh(new THREE.SphereGeometry(0.015, 8, 8), new THREE.MeshBasicMaterial({ color: '#ffc060' }));
      flame.scale.y = 2; flame.position.y = 0.145; c.add(flame);
      c.position.set(x, COUNTER_Y, 0.48);
      nightDecor.add(c);
      const light = new THREE.PointLight('#ff9a40', 0, 2.5, 2);
      light.position.set(x, COUNTER_Y + 0.25, 0.48);
      s.add(light);
      this.candles.push({ light, flame });
    }
    s.add(nightDecor);
    this.modeObjects.push(nightDecor);
  }

  buildLights() {
    const s = this.scene;
    this.hemi = new THREE.HemisphereLight(PAL.day.hemiSky, PAL.day.hemiGround, PAL.day.hemi);
    s.add(this.hemi);
    const sun = (this.sun = new THREE.DirectionalLight(PAL.day.sunColor, PAL.day.sun));
    sun.position.set(-5, 7, 5);
    sun.target.position.set(0, 1, -1);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 6, bottom: -3, near: 1, far: 25 });
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    s.add(sun, sun.target);

    // Suspensions laiton au-dessus du comptoir
    this.pendants = [];
    for (const x of [-5, -2.6, 2.6, 5]) {
      const g = new THREE.Group();
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.9, 6), M.black());
      cord.position.y = 0.45; g.add(cord);
      const shade = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.24, 24, 1, true), M.brass());
      shade.material.side = THREE.DoubleSide; g.add(shade);
      const bulbMat = new THREE.MeshStandardMaterial({ color: '#fff2d0', emissive: '#ffcf80', emissiveIntensity: 0.3 });
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 12), bulbMat);
      bulb.position.y = -0.1; g.add(bulb);
      g.position.set(x, 3.65, 0.35);
      s.add(g);
      const l = new THREE.PointLight('#ffc070', PAL.day.pend, 7, 1.6);
      l.position.set(x, 3.4, 0.35);
      if (x === 2.6) { l.castShadow = true; l.shadow.mapSize.set(512, 512); l.shadow.bias = -0.002; }
      s.add(l);
      this.pendants.push({ light: l, bulbMat });
    }
    // LEDs d’étagères
    this.shelfLights = [];
    for (const x of [-3, 3]) {
      const l = new THREE.PointLight('#ffa850', 0, 4, 1.5);
      l.position.set(x, 2.0, -2.5);
      s.add(l);
      this.shelfLights.push(l);
    }
  }

  // ——————————————————— Postes & ingrédients ———————————————————
  register(obj, pick) {
    obj.userData.pick = pick;
    obj.traverse((o) => {
      if (o.isMesh) {
        o.material = o.material.clone();
        o.userData.baseEmissive = o.material.emissive ? o.material.emissive.clone() : null;
        o.userData.baseEI = o.material.emissiveIntensity;
      }
    });
    this.pickables.push(obj);
    this.byId.set(pick.type + ':' + pick.id, obj);
  }

  buildStations() {
    for (const [id, st] of Object.entries(STATIONS)) {
      const g = STATION_BUILDERS[id]();
      g.position.set(st.x, COUNTER_Y, -0.2);
      g.scale.setScalar(1.3);
      if (id === 'coldbrew' || id === 'blender') g.position.z = -0.25;
      g.userData.mode = st.mode;
      g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      this.scene.add(g);
      this.register(g, { type: 'station', id });
      if (st.mode !== 'both') this.modeObjects.push(g);
      if (g.userData.modeChildren) this.modeObjects.push(...g.userData.modeChildren);
    }
  }

  buildShelves() {
    this.shelfSlots = {};
    const place = (ids) => {
      const both = ids.filter((i) => INGREDIENTS[i].mode === 'both');
      const rest = ids.filter((i) => INGREDIENTS[i].mode !== 'both');
      return [...both, ...rest];
    };
    const layouts = { day: place(ingredientsForMode('day')), night: place(ingredientsForMode('night')) };
    const posFor = (i, n) => {
      const per = Math.ceil(n / 3);
      const row = Math.floor(i / per), col = i % per;
      const span = 8.6, step = span / per;
      return new THREE.Vector3(-span / 2 + step * (col + 0.5) + (row === 1 ? step * 0.25 : 0), SHELF_Y[2 - row], SHELF_Z + 0.02);
    };
    for (const [id, ing] of Object.entries(INGREDIENTS)) {
      const g = buildIngredient(id, ing);
      const mode = ing.mode;
      const lay = layouts[mode === 'both' ? 'day' : mode];
      g.position.copy(posFor(lay.indexOf(id), lay.length));
      g.scale.setScalar(1.6);
      g.userData.mode = mode;
      g.traverse((o) => { if (o.isMesh) { o.castShadow = true; } });
      this.scene.add(g);
      this.register(g, { type: 'ingredient', id });
      if (mode !== 'both') this.modeObjects.push(g);
    }
  }

  buildSlots() {
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      const mat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.01, 32), M.std('#3a2a20', { roughness: 0.95 }));
      mat.position.y = 0.005; mat.receiveShadow = true; g.add(mat);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.008, 8, 48), new THREE.MeshStandardMaterial({ color: '#c9a050', emissive: '#c9a050', emissiveIntensity: 0, metalness: 0.8, roughness: 0.3 }));
      ring.rotation.x = Math.PI / 2; ring.position.y = 0.012; g.add(ring);
      g.position.set(-0.6 + i * 0.6, COUNTER_Y, 0.36);
      this.scene.add(g);
      this.register(g, { type: 'slot', id: i });
      ring.material = g.children[1].material; // garde la référence (après clone)
      this.slots.push({ group: g, ring: g.children[1], vessel: null, vesselId: null });
    }
  }

  setSlot(i, drink, active) {
    const s = this.slots[i];
    s.ring.material.emissiveIntensity = active ? 1.4 : 0;
    s.ring.material.emissive.set('#c9a050');
    const vid = drink?.vessel || null;
    if (vid !== s.vesselId) {
      if (s.vessel) s.group.remove(s.vessel);
      s.vessel = vid ? buildVessel(vid, VESSELS[vid].stem ? 2.4 : 2.9) : null;
      if (s.vessel) { s.vessel.position.y = 0.01; s.vessel.traverse((o) => { if (o.isMesh) o.castShadow = true; }); s.group.add(s.vessel); }
      s.vesselId = vid;
    }
    if (s.vessel) setVesselContent(s.vessel, drink.visual());
  }

  // ——————————————————— Ambiance ———————————————————
  setMode(mode, instant) {
    this.mode = mode;
    this.blendTarget = mode === 'night' ? 1 : 0;
    if (instant) { this.blend = this.blendTarget; this.applyBlend(this.blend); }
    this.chalk.material.map = mode === 'night' ? this.chalkNight : this.chalkDay;
    this.chalk.material.needsUpdate = true;
    for (const o of this.modeObjects) o.userData.targetScale = o.userData.mode === mode ? 1 : 0;
    for (const o of this.modeObjects) {
      if (o.userData.baseScale === undefined) o.userData.baseScale = o.scale.x || 1;
      if (instant) { o.scale.setScalar(o.userData.targetScale * o.userData.baseScale + 1e-4); o.visible = o.userData.targetScale > 0; }
    }
  }

  applyBlend(t) {
    const d = PAL.day, n = PAL.night;
    const lc = (a, b) => new THREE.Color(a).lerp(new THREE.Color(b), t);
    const lf = (a, b) => a + (b - a) * t;
    this.wallMat.color.copy(lc(d.wall, n.wall));
    this.floorMat.color.copy(lc(d.floorTint, n.floorTint));
    this.hemi.color.copy(lc(d.hemiSky, n.hemiSky));
    this.hemi.groundColor.copy(lc(d.hemiGround, n.hemiGround));
    this.hemi.intensity = lf(d.hemi, n.hemi);
    this.sun.color.copy(lc(d.sunColor, n.sunColor));
    this.sun.intensity = lf(d.sun, n.sun);
    this.sun.position.set(lf(-5, 4), lf(7, 6), 5);
    for (const p of this.pendants) { p.light.intensity = lf(d.pend, n.pend); p.bulbMat.emissiveIntensity = lf(0.3, 3); }
    for (const l of this.shelfLights) l.intensity = lf(d.shelfLed, n.shelfLed);
    for (const m of this.ledMats) m.emissiveIntensity = lf(0, 3);
    this.scene.environmentIntensity = lf(d.env, n.env);
    const bg = lc(d.bg, n.bg);
    this.scene.background = bg;
    this.scene.fog.color.copy(bg);
    this.renderer.toneMappingExposure = lf(d.exposure, n.exposure);
    this.skyNight.material.opacity = t;
    this.neonMat.opacity = Math.max(0, t * 1.2 - 0.2);
    this.daySign.material.opacity = 1;
    this.daySign.visible = t < 0.6;
    this.mirrorMat.color.copy(lc('#d8ccb6', '#3a3530'));
    this.mirrorMat.roughness = lf(0.45, 0.12);
    this.topMat.color.copy(lc('#ffffff', '#9a9088'));
    this.candleLevel = lf(d.candle, n.candle);
  }

  // ——————————————————— Interaction ———————————————————
  bindInput() {
    const el = this.renderer.domElement;
    el.style.touchAction = 'none';
    const pts = new Map();
    let down = null, pinch0 = 0, zoom0 = 1;
    el.addEventListener('pointerdown', (e) => {
      el.setPointerCapture(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) down = { x: e.clientX, y: e.clientY, t: performance.now(), camX: this.camX, moved: false };
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); zoom0 = this.zoom; down && (down.moved = true); }
    });
    el.addEventListener('pointermove', (e) => {
      if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        this.zoom = THREE.MathUtils.clamp(zoom0 * (d / pinch0), 0.7, 2.2);
        return;
      }
      if (down && pts.size === 1) {
        const dx = e.clientX - down.x;
        if (Math.abs(dx) > 8 || Math.abs(e.clientY - down.y) > 8) down.moved = true;
        if (down.moved) this.camX = THREE.MathUtils.clamp(down.camX - dx * 0.012 / this.zoom, -this.panLimit, this.panLimit);
      }
      if (e.pointerType === 'mouse') this.hover(e.clientX, e.clientY);
    });
    const up = (e) => {
      pts.delete(e.pointerId);
      if (down && !down.moved && pts.size === 0 && performance.now() - down.t < 600) {
        const hit = this.pick(e.clientX, e.clientY);
        if (hit && this.onPick) this.onPick(hit.userData.pick, e.clientX, e.clientY);
        else if (this.onPick) this.onPick(null, e.clientX, e.clientY);
      }
      if (pts.size === 0) down = null;
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', (e) => { pts.delete(e.pointerId); down = null; });
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) this.camX = THREE.MathUtils.clamp(this.camX + e.deltaX * 0.005, -this.panLimit, this.panLimit);
      else this.zoom = THREE.MathUtils.clamp(this.zoom * (e.deltaY > 0 ? 0.92 : 1.08), 0.7, 2.2);
    }, { passive: false });
  }

  pick(x, y) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const vis = this.pickables.filter((p) => p.visible && p.scale.x > 0.5 && (!p.userData.mode || p.userData.mode === 'both' || p.userData.mode === this.mode));
    const hits = this.raycaster.intersectObjects(vis, true);
    for (const h of hits) {
      let o = h.object;
      while (o && !o.userData.pick) o = o.parent;
      if (o) return o;
    }
    return null;
  }

  hover(x, y) {
    const o = this.pick(x, y);
    if (o === this.hovered) return;
    if (this.hovered) this.highlight(this.hovered, false);
    this.hovered = o;
    if (o) this.highlight(o, true);
    this.renderer.domElement.style.cursor = o ? 'pointer' : 'grab';
    this.onHover && this.onHover(o ? o.userData.pick : null, x, y);
  }

  highlight(obj, on) {
    obj.traverse((m) => {
      if (!m.isMesh || !m.material.emissive) return;
      if (m.userData.baseEmissive === undefined) { m.userData.baseEmissive = m.material.emissive.clone(); m.userData.baseEI = m.material.emissiveIntensity; }
      if (on) { m.material.emissive.set('#c9a050'); m.material.emissiveIntensity = 0.35; }
      else if (m.userData.baseEmissive) { m.material.emissive.copy(m.userData.baseEmissive); m.material.emissiveIntensity = m.userData.baseEI; }
    });
  }

  flash(pick) {
    const o = this.byId.get(pick.type + ':' + pick.id);
    if (!o) return;
    this.highlight(o, true);
    setTimeout(() => this.highlight(o, o === this.hovered), 220);
    o.userData.bump = 1;
  }

  // Position écran d’un objet (pour les bulles HTML)
  project(type, id, dy = 0.75) {
    const o = this.byId.get(type + ':' + id);
    if (!o) return null;
    const v = new THREE.Vector3();
    o.getWorldPosition(v);
    v.y += dy;
    v.project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return { x: (v.x * 0.5 + 0.5) * rect.width + rect.left, y: (-v.y * 0.5 + 0.5) * rect.height + rect.top, visible: v.z < 1 && Math.abs(v.x) < 1.1 };
  }

  focusOn(x) { this.camX = THREE.MathUtils.clamp(x, -this.panLimit, this.panLimit); }

  // Petites bouffées de vapeur / fumée lors des actions
  puff(type, id, color = '#ffffff') {
    const o = this.byId.get(type + ':' + id);
    if (!o) return;
    const p = new THREE.Vector3(); o.getWorldPosition(p);
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.5, depthWrite: false }));
      m.position.set(p.x + (Math.random() - 0.5) * 0.2, p.y + 0.4 + Math.random() * 0.2, p.z + (Math.random() - 0.5) * 0.2);
      this.scene.add(m);
      this.fx.push({ m, life: 1.2 + Math.random() * 0.6, v: 0.25 + Math.random() * 0.2 });
    }
  }

  resize() {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 1 ? 58 : 42;
    this.camera.updateProjectionMatrix();
    this.panLimit = w / h < 1 ? 4.6 : w / h < 1.5 ? 3.4 : 2.6;
  }

  tick() {
    const nowT = performance.now();
    const rawDt = Math.min((nowT - this.lastT) / 1000, 0.25);
    const dt = Math.min(rawDt, 0.05);
    this.lastT = nowT;
    const t = (this.elapsed += dt);
    if (Math.abs(this.blend - this.blendTarget) > 1e-3) {
      this.blend += Math.sign(this.blendTarget - this.blend) * Math.min(Math.abs(this.blendTarget - this.blend), rawDt / 2.5);
      this.applyBlend(this.blend);
    }
    for (const o of this.modeObjects) {
      const ts = (o.userData.targetScale ?? 1) * (o.userData.baseScale ?? 1);
      const s = o.scale.x + (ts - o.scale.x) * Math.min(1, dt * 4);
      o.scale.setScalar(Math.max(1e-4, s));
      o.visible = s > 0.02;
    }
    for (const p of this.pickables) {
      if (p.userData.bump) {
        p.userData.bump = Math.max(0, p.userData.bump - dt * 4);
        const b = 1 + Math.sin(p.userData.bump * Math.PI) * 0.06;
        const bs = p.userData.baseScale ?? p.scale.x;
        if (p.userData.baseScale === undefined) p.userData.baseScale = p.scale.x;
        if (!p.userData.mode || p.userData.mode === 'both' || p.userData.targetScale === 1) p.scale.setScalar(bs * b);
      }
    }
    for (const c of this.candles) {
      const f = 0.85 + Math.sin(t * 13 + c.light.position.x) * 0.08 + Math.random() * 0.07;
      c.light.intensity = (this.candleLevel || 0) * 0.9 * f;
      c.flame.scale.set(1, 2 * f, 1);
    }
    for (let i = this.fx.length - 1; i >= 0; i--) {
      const f = this.fx[i];
      f.life -= dt; f.m.position.y += f.v * dt; f.m.scale.multiplyScalar(1 + dt * 0.8);
      f.m.material.opacity = Math.max(0, f.life * 0.35);
      if (f.life <= 0) { this.scene.remove(f.m); f.m.geometry.dispose(); f.m.material.dispose(); this.fx.splice(i, 1); }
    }
    // Caméra
    const aspect = this.camera.aspect;
    const dist = (aspect < 1 ? 6.6 : aspect < 1.5 ? 6.2 : 5.8) / this.zoom;
    const cx = this.camera.position.x + (this.camX - this.camera.position.x) * Math.min(1, dt * 8);
    const sway = Math.sin(t * 0.25) * 0.05;
    this.camera.position.set(cx, 1.7 + dist * 0.2, -0.9 + dist);
    this.target.set(cx * 0.92 + sway, aspect < 1 ? 1.25 : 1.78, -0.9);
    this.camera.lookAt(this.target);
    this.renderer.render(this.scene, this.camera);
    this.onFrame && this.onFrame(dt);
  }
}
