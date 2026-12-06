import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { STATIONS } from '../data/stations.js';
import { INGREDIENTS, ingredientsForMode } from '../data/ingredients.js';
import { VESSELS } from '../data/vessels.js';
import { STATION_BUILDERS, buildIngredient, buildVessel, setVesselContent, M } from './builders.js';
import { woodTex, signTex, rawBrickTex, concreteTex, subwayTex, cityTex, stencilTex, letterboardTex } from './textures.js';

const COUNTER_Y = 1.0;
const SHELF_Y = [1.62, 2.26, 2.9];
const SHELF_Z = -2.86;

// Palette d’ambiance (interpolée pendant la transition jour ↔ nuit)
const PAL = {
  day: { wall: '#ffffff', floorTint: '#ffffff', hemiSky: '#eef2f6', hemiGround: '#6a625a', hemi: 1.25, sun: 2.8, sunColor: '#fff3e2', pend: 0.5, shelfLed: 0, candle: 0, env: 0.8, bg: '#cfd3d6', fog: '#cfd3d6', exposure: 1.1 },
  night: { wall: '#6a5a58', floorTint: '#6a6460', hemiSky: '#33385a', hemiGround: '#100c0a', hemi: 0.22, sun: 0.3, sunColor: '#8aa0ff', pend: 5.5, shelfLed: 2.6, candle: 1, env: 0.2, bg: '#0a0a0c', fog: '#0a0a0c', exposure: 1.15 },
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
    this.view = 'counter'; // 'counter' | 'shelf'
    this.shelfX = 0;
    this.held = null;
    this.camPos = new THREE.Vector3(0, 3, 6);
    this.camLook = new THREE.Vector3(0, 1.6, -1);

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

  // ——————————————————— Salle (style industriel chic) ———————————————————
  buildRoom() {
    const s = this.scene;
    const W = 16, H = 4.8, wz = -3.2;
    const steel = () => M.std('#1b1b1d', { metalness: 0.75, roughness: 0.45 });

    // Sol en béton ciré
    this.floorMat = new THREE.MeshStandardMaterial({ map: concreteTex([5, 4], 150), roughness: 0.42, metalness: 0.05 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 12), this.floorMat);
    floor.rotation.x = -Math.PI / 2; floor.position.z = 1; floor.receiveShadow = true;
    s.add(floor);

    // Mur de brique brute, percé de deux verrières d’atelier
    this.wallMat = new THREE.MeshStandardMaterial({ map: rawBrickTex([7, 3.5]), roughness: 0.95 });
    const winX = [-6.15, 6.15], ww = 2.0, wy0 = 1.1, wy1 = 4.0;
    const wallPiece = (x0, x1, y0, y1) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.2), this.wallMat);
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, wz); m.receiveShadow = true; s.add(m);
    };
    wallPiece(-W / 2, winX[0] - ww / 2, 0, H);
    wallPiece(winX[0] + ww / 2, winX[1] - ww / 2, 0, H);
    wallPiece(winX[1] + ww / 2, W / 2, 0, H);
    const frameMat = steel();
    for (const x of winX) {
      wallPiece(x - ww / 2, x + ww / 2, 0, wy0);
      wallPiece(x - ww / 2, x + ww / 2, wy1, H);
      const fr = (w, h, px, py, d = 0.06) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frameMat); m.position.set(px, py, wz + 0.04); s.add(m); };
      for (let i = 0; i <= 4; i++) fr(0.04, wy1 - wy0, x - ww / 2 + (i * ww) / 4, (wy0 + wy1) / 2);
      for (let j = 0; j <= 6; j++) fr(ww, 0.04, x, wy0 + (j * (wy1 - wy0)) / 6);
      fr(ww + 0.12, 0.1, x, wy0 - 0.04, 0.3);
    }
    // Skyline derrière les verrières (fondu jour → nuit)
    this.skyDay = new THREE.Mesh(new THREE.PlaneGeometry(18, 7), new THREE.MeshBasicMaterial({ map: cityTex(false), fog: false }));
    this.skyNight = new THREE.Mesh(new THREE.PlaneGeometry(18, 7), new THREE.MeshBasicMaterial({ map: cityTex(true), transparent: true, opacity: 0, fog: false }));
    this.skyDay.position.set(0, 2.6, -5); this.skyNight.position.set(0, 2.6, -4.99);
    s.add(this.skyDay, this.skyNight);

    // Murs latéraux en brique, plafond béton sombre, IPN, gaine de ventilation
    for (const x of [-8, 8]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, H, 10), this.wallMat);
      m.position.set(x, H / 2, 1.8); m.receiveShadow = true; s.add(m);
    }
    this.ceilMat = new THREE.MeshStandardMaterial({ map: concreteTex([4, 3], 70), roughness: 0.9 });
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(16, 10), this.ceilMat);
    ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, 1.8); s.add(ceil);
    for (let i = 0; i < 4; i++) {
      const beam = new THREE.Group();
      const web = new THREE.Mesh(new THREE.BoxGeometry(16, 0.26, 0.03), steel());
      const f1 = new THREE.Mesh(new THREE.BoxGeometry(16, 0.025, 0.16), steel());
      const f2 = f1.clone(); f1.position.y = 0.13; f2.position.y = -0.13;
      beam.add(web, f1, f2);
      beam.position.set(0, H - 0.15, -2.4 + i * 2.2); s.add(beam);
    }
    const duct = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 16, 24), M.std('#b8bcc0', { metalness: 0.9, roughness: 0.35 }));
    duct.rotation.z = Math.PI / 2; duct.position.set(0, H - 0.55, -2.0); s.add(duct);
    for (let i = -7; i <= 7; i += 1.2) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.285, 0.012, 6, 24), M.std('#9a9ea2', { metalness: 0.9, roughness: 0.4 }));
      ring.rotation.y = Math.PI / 2; ring.position.set(i, H - 0.55, -2.0); s.add(ring);
    }
    const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 16, 8), M.copper());
    conduit.rotation.z = Math.PI / 2; conduit.position.set(0, H - 0.08, -3.05); s.add(conduit);

    // Comptoir : façade acier noir rivetée, plateau béton, repose-pieds cuivre
    const front = new THREE.Mesh(new THREE.BoxGeometry(12.4, COUNTER_Y - 0.05, 1.1), M.std('#202022', { metalness: 0.6, roughness: 0.5 }));
    front.position.set(0, (COUNTER_Y - 0.05) / 2, 0); front.receiveShadow = true; front.castShadow = true; s.add(front);
    const rivetGeo = new THREE.SphereGeometry(0.012, 6, 4);
    const rivetMat = M.std('#3a3a3c', { metalness: 0.9, roughness: 0.3 });
    for (let i = -6; i <= 6; i += 1.2) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.025, COUNTER_Y - 0.08, 0.02), M.std('#111112', { metalness: 0.7 }));
      seam.position.set(i, (COUNTER_Y - 0.05) / 2, 0.56); s.add(seam);
      for (let y = 0.1; y < 0.9; y += 0.16) for (const dx of [-0.05, 0.05]) {
        const r = new THREE.Mesh(rivetGeo, rivetMat); r.position.set(i + dx, y, 0.56); s.add(r);
      }
    }
    this.topMat = new THREE.MeshStandardMaterial({ map: concreteTex([6, 1], 190), roughness: 0.35 });
    const top = new THREE.Mesh(new THREE.BoxGeometry(12.6, 0.07, 1.35), this.topMat);
    top.position.set(0, COUNTER_Y - 0.035, 0); top.receiveShadow = true; top.castShadow = true; s.add(top);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(12.62, 0.075, 0.02), steel());
    edge.position.set(0, COUNTER_Y - 0.035, 0.68); s.add(edge);
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 12.2, 12), M.copper());
    rail.rotation.z = Math.PI / 2; rail.position.set(0, 0.22, 0.75); s.add(rail);

    // Tabourets métal façon atelier
    for (let i = -4; i <= 4; i += 1.6) {
      const g = new THREE.Group();
      const metal = M.std('#2a2b2d', { metalness: 0.7, roughness: 0.45 });
      const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 24), M.std('#6a4630', { roughness: 0.55 }));
      seat.position.y = 0.8; g.add(seat);
      for (let k = 0; k < 4; k++) {
        const a = k * Math.PI / 2 + Math.PI / 4;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.82, 8), metal);
        leg.position.set(Math.cos(a) * 0.17, 0.39, Math.sin(a) * 0.17);
        leg.rotation.set(Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12);
        g.add(leg);
      }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.01, 6, 24), metal);
      ring.rotation.x = Math.PI / 2; ring.position.y = 0.28; g.add(ring);
      g.position.set(i, 0, 1.25);
      g.traverse((o) => { o.castShadow = true; });
      s.add(g);
    }

    // Arrière-bar : carrelage métro, meuble bas, étagères tubes acier + planches
    this.tileMat = new THREE.MeshStandardMaterial({ map: subwayTex([10, 3.2]), roughness: 0.2 });
    const tiles = new THREE.Mesh(new THREE.PlaneGeometry(10.2, 2.35), this.tileMat);
    tiles.position.set(0, 2.075, -3.09); tiles.receiveShadow = true; s.add(tiles);
    this.mirrorMat = this.tileMat;
    const back = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.95, 0.55), new THREE.MeshStandardMaterial({ map: woodTex('#3e2a1c', '#24160e', [5, 1]), roughness: 0.7 }));
    back.position.set(0, 0.475, -2.85); back.receiveShadow = true; s.add(back);
    const backTop = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.04, 0.6), steel());
    backTop.position.set(0, 0.97, -2.85); s.add(backTop);
    const pipeMat = M.std('#151516', { metalness: 0.85, roughness: 0.4 });
    for (const x of [-4.8, -1.6, 1.6, 4.8]) for (const dz of [-0.15, 0.15]) {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 2.3, 10), pipeMat);
      pipe.position.set(x, 2.1, SHELF_Z + dz); pipe.castShadow = true; s.add(pipe);
    }
    this.ledMats = [];
    for (const y of SHELF_Y) {
      const sh = new THREE.Mesh(new THREE.BoxGeometry(10, 0.06, 0.44), new THREE.MeshStandardMaterial({ map: woodTex('#7a5232', '#4a2e18', [6, 1]), roughness: 0.75 }));
      sh.position.set(0, y - 0.03, SHELF_Z); sh.castShadow = true; sh.receiveShadow = true; s.add(sh);
      for (const x of [-4.8, -1.6, 1.6, 4.8]) for (const dz of [-0.15, 0.15]) {
        const fl = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.02, 12), pipeMat);
        fl.position.set(x, y - 0.07, SHELF_Z + dz); s.add(fl);
      }
      const led = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.012, 0.02), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#ffb060', emissiveIntensity: 0 }));
      led.position.set(0, y - 0.066, SHELF_Z + 0.2); s.add(led);
      this.ledMats.push(led.material);
    }

    // Enseigne peinte au pochoir le jour, néon la nuit
    this.daySign = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.05), new THREE.MeshStandardMaterial({ map: stencilTex(), transparent: true, roughness: 0.9 }));
    this.daySign.position.set(0, 3.72, -3.085); s.add(this.daySign);
    this.neonMat = new THREE.MeshBasicMaterial({ map: signTex('Night & Day', '#ff5a5f', 'italic 600 120px Georgia, serif'), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    this.neon = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), this.neonMat);
    this.neon.position.set(0, 3.72, -3.06); s.add(this.neon);

    // Tableau à lettres (mur gauche)
    this.chalkDay = letterboardTex(['La carte', 'Espresso grand cru', 'Cappuccino · Flat white', 'V60 Kenya · Geisha', 'Cold brew tonic', 'Chocolat 70 %', 'Matcha · Oolong']);
    this.chalkNight = letterboardTex(['Cocktails', 'Olive oil sour', 'Porn star rosé', 'Espresso martini', 'Negroni · Old fashioned', 'Margarita mezcal', 'French 75']);
    this.chalk = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.5), new THREE.MeshStandardMaterial({ map: this.chalkDay, roughness: 0.6 }));
    this.chalk.position.set(-7.88, 2.4, -1.2); this.chalk.rotation.y = Math.PI / 2; s.add(this.chalk);

    // Plantes en pots béton (jour) / bougies ambrées (nuit)
    const dayDecor = new THREE.Group(); dayDecor.userData.mode = 'day';
    const plant = (x, y, z, sc = 1) => {
      const g = new THREE.Group();
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.14, 0.28, 6), M.std('#8e8c88', { roughness: 0.95, flatShading: true }));
      pot.position.y = 0.14; g.add(pot);
      for (let i = 0; i < 10; i++) {
        const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11 + Math.random() * 0.08, 0), M.std(['#3f6b3a', '#5a8a4a', '#2f5530'][i % 3], { flatShading: true }));
        leaf.position.set((Math.random() - 0.5) * 0.32, 0.36 + Math.random() * 0.4, (Math.random() - 0.5) * 0.32);
        g.add(leaf);
      }
      g.position.set(x, y, z); g.scale.setScalar(sc);
      g.traverse((o) => { o.castShadow = true; });
      return g;
    };
    dayDecor.add(plant(-6.6, 1.15, -2.95), plant(5.7, 1.15, -2.95), plant(-7.4, 0, 0.8, 2.3), plant(7.3, 0, 0.6, 2.5));
    // lierre retombant des étagères
    for (const x of [-4.4, 4.4]) for (let k = 0; k < 6; k++) {
      const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.06, 0), M.std('#4a7a40', { flatShading: true }));
      l.position.set(x + Math.sin(k) * 0.08, SHELF_Y[2] - 0.08 - k * 0.12, SHELF_Z + 0.2); dayDecor.add(l);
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

    // Ampoules Edison nues + deux suspensions émaillées d’atelier
    this.pendants = [];
    const bulbGeo = new THREE.SphereGeometry(0.06, 16, 12);
    const filGeo = new THREE.TorusGeometry(0.02, 0.003, 4, 12);
    const addBulb = (x, y, z, light, shade) => {
      const g = new THREE.Group();
      const len = 4.8 - y;
      const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, len, 6), M.black());
      cord.position.y = len / 2 + 0.08; g.add(cord);
      g.add(Object.assign(new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.06, 10), M.brass()), {}));
      g.children[1].position.y = 0.07;
      if (shade) {
        const sh = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.32, 0.22, 28, 1, true), M.std('#1e2a26', { metalness: 0.4, roughness: 0.4, side: THREE.DoubleSide }));
        sh.position.y = 0.02; g.add(sh);
      }
      const glassMat = new THREE.MeshStandardMaterial({ color: '#ffe8c0', transparent: true, opacity: 0.35, roughness: 0.05, emissive: '#ffb060', emissiveIntensity: 0.1 });
      const bulb = new THREE.Mesh(bulbGeo, glassMat); bulb.scale.set(1, 1.35, 1); bulb.position.y = -0.04; g.add(bulb);
      const filMat = new THREE.MeshBasicMaterial({ color: '#ffb050' });
      const fil = new THREE.Mesh(filGeo, filMat); fil.position.y = -0.04; g.add(fil);
      g.position.set(x, y, z);
      s.add(g);
      let l = null;
      if (light) {
        l = new THREE.PointLight('#ffb468', PAL.day.pend, 7, 1.6);
        l.position.set(x, y - 0.15, z);
        s.add(l);
      }
      this.pendants.push({ light: l, bulbMat: glassMat, filMat });
      return l;
    };
    [[-5.2, 3.55, 0.3], [-4.7, 3.8, 0.1], [-2.9, 3.6, 0.35], [-2.4, 3.9, 0.15], [2.4, 3.7, 0.3], [2.9, 3.5, 0.1], [4.8, 3.85, 0.3], [5.3, 3.6, 0.15]]
      .forEach(([x, y, z], i) => addBulb(x, y, z, i % 2 === 0, false));
    const sl = addBulb(0, 3.75, 0.4, true, true);
    sl.castShadow = true; sl.shadow.mapSize.set(512, 512); sl.shadow.bias = -0.002;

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
    for (const p of this.pendants) {
      if (p.light) p.light.intensity = lf(d.pend, n.pend);
      p.bulbMat.emissiveIntensity = lf(0.15, 1.6);
      p.filMat.color.copy(lc('#c08a50', '#ffd080'));
    }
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
    this.tileMat.color.copy(lc('#ffffff', '#5a5450'));
    this.topMat.color.copy(lc('#ffffff', '#7a7470'));
    this.ceilMat.color.copy(lc('#ffffff', '#3a3a3a'));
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
      if (pts.size === 1) down = { x: e.clientX, y: e.clientY, t: performance.now(), camX: this.camX, shelfX: this.shelfX, moved: false };
      if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a.x - b.x, a.y - b.y); zoom0 = this.zoom; down && (down.moved = true); }
    });
    el.addEventListener('pointermove', (e) => {
      if (pts.has(e.pointerId)) pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        this.setZoom(zoom0 * (d / pinch0));
        return;
      }
      if (down && pts.size === 1) {
        const dx = e.clientX - down.x;
        if (Math.abs(dx) > 8 || Math.abs(e.clientY - down.y) > 8) down.moved = true;
        if (down.moved) {
          if (this.view === 'shelf') this.shelfX = THREE.MathUtils.clamp(down.shelfX - dx * 0.006 / this.zoom, -4.4, 4.4);
          else this.camX = THREE.MathUtils.clamp(down.camX - dx * 0.012 / this.zoom, -this.panLimit, this.panLimit);
        }
      }
      if (e.pointerType === 'mouse') this.hover(e.clientX, e.clientY);
    });
    const up = (e) => {
      pts.delete(e.pointerId);
      if (down && !down.moved && pts.size === 0 && performance.now() - down.t < 900) {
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
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
        if (this.view === 'shelf') this.shelfX = THREE.MathUtils.clamp(this.shelfX + e.deltaX * 0.004, -4.4, 4.4);
        else this.camX = THREE.MathUtils.clamp(this.camX + e.deltaX * 0.005, -this.panLimit, this.panLimit);
      } else this.setZoom(this.zoom * (e.deltaY > 0 ? 0.92 : 1.08));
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

  setZoom(z) { this.zoom = THREE.MathUtils.clamp(z, 0.7, 2.4); }

  // ——— Vue rapprochée des étagères ———
  enterShelf(x) {
    this.view = 'shelf';
    this.shelfX = THREE.MathUtils.clamp(x ?? this.camX, -4.4, 4.4);
    this.zoom = 1;
  }
  exitShelf() {
    this.release();
    this.view = 'counter';
    this.camX = THREE.MathUtils.clamp(this.shelfX, -this.panLimit, this.panLimit);
    this.zoom = 1;
  }
  ingredientX(id) { return this.byId.get('ingredient:' + id)?.position.x ?? 0; }

  // ——— Prendre un ingrédient en main : il vient devant la caméra, agrandi ———
  pickup(id) {
    const o = this.byId.get('ingredient:' + id);
    if (!o) return;
    if (this.held && this.held !== o) this.release();
    if (!o.userData.hold) o.userData.hold = { t: 0, home: o.position.clone(), homeRot: o.rotation.y, scale: o.userData.baseScale ?? o.scale.x };
    o.userData.hold.dir = 1;
    this.held = o;
    if (this.hovered === o) { this.highlight(o, false); this.hovered = null; }
  }
  release() {
    if (!this.held) return;
    this.held.userData.hold.dir = -1;
    this.held = null;
  }

  animateHeld(dt, t) {
    const fwd = new THREE.Vector3();
    this.camera.getWorldDirection(fwd);
    const up = this.camera.up.clone();
    const dist = this.camera.aspect < 1 ? 2.3 : 1.6;
    const front = this.camera.position.clone().addScaledVector(fwd, dist).addScaledVector(up, this.camera.aspect < 1 ? -0.2 : -0.12);
    for (const o of this.pickables) {
      const h = o.userData.hold;
      if (!h) continue;
      h.t = THREE.MathUtils.clamp(h.t + h.dir * dt * 3.2, 0, 1);
      const e = h.t * h.t * (3 - 2 * h.t);
      o.position.lerpVectors(h.home, front, e);
      o.position.y += Math.sin(e * Math.PI) * 0.25;
      o.scale.setScalar(h.scale);
      o.rotation.y = h.homeRot + (h.dir > 0 ? Math.sin(t * 0.8) * 0.6 * e : 0) ;
      o.rotation.x = e * 0.12;
      if (h.t === 0 && h.dir < 0) { o.position.copy(h.home); o.rotation.set(0, h.homeRot, 0); o.scale.setScalar(h.scale); delete o.userData.hold; }
    }
  }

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
      if (o.userData.hold) continue;
      const ts = (o.userData.targetScale ?? 1) * (o.userData.baseScale ?? 1);
      const s = o.scale.x + (ts - o.scale.x) * Math.min(1, dt * 4);
      o.scale.setScalar(Math.max(1e-4, s));
      o.visible = s > 0.02;
    }
    for (const p of this.pickables) {
      if (p.userData.bump && !p.userData.hold) {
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
    // Caméra (transition douce entre vue comptoir et vue étagères)
    const aspect = this.camera.aspect;
    const sway = Math.sin(t * 0.25) * 0.04;
    const wantPos = new THREE.Vector3(), wantLook = new THREE.Vector3();
    if (this.view === 'shelf') {
      const d = (aspect < 1 ? 4.2 : 3.5) / this.zoom;
      wantPos.set(this.shelfX, 2.35, SHELF_Z + d);
      wantLook.set(this.shelfX, aspect < 1 ? 2.0 : 2.25, SHELF_Z);
    } else {
      const dist = (aspect < 1 ? 6.6 : aspect < 1.5 ? 6.2 : 5.8) / this.zoom;
      wantPos.set(this.camX, 1.7 + dist * 0.2, -0.9 + dist);
      wantLook.set(this.camX * 0.92 + sway, aspect < 1 ? 1.25 : 1.78, -0.9);
    }
    const k = Math.min(1, rawDt * 4.5);
    this.camPos.lerp(wantPos, k);
    this.camLook.lerp(wantLook, k);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    this.animateHeld(dt, t);
    this.renderer.render(this.scene, this.camera);
    this.onFrame && this.onFrame(dt);
  }
}
