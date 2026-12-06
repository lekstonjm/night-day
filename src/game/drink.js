import { ACTIONS, actionLabel } from '../data/stations.js';
import { VESSELS } from '../data/vessels.js';
import { RECIPES, flatSteps } from '../data/recipes.js';

let uid = 1;

export class Drink {
  constructor(vessel = null) {
    this.id = uid++;
    this.vessel = vessel;
    this.steps = [];
    this.target = null; // id de commande visée
    this.busyUntil = 0;
    this.pending = null; // action en cours (appliquée à la fin)
  }

  add(actionId) {
    const a = ACTIONS[actionId];
    if (a.vessel) this.vessel = a.vessel;
    else this.steps.push(actionId);
  }

  undo() { return this.steps.pop(); }
  get empty() { return !this.vessel && this.steps.length === 0; }
  visual() { return computeVisual(this.vessel, this.steps); }
}

function hexToRgb(h) {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex([r, g, b]) {
  return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
}
export function mixColors(list) {
  // list: [{color, vol}] — moyenne pondérée en espace linéaire
  let tot = 0; const acc = [0, 0, 0];
  for (const { color, vol } of list) {
    const c = hexToRgb(color);
    for (let i = 0; i < 3; i++) acc[i] += Math.pow(c[i] / 255, 2.2) * vol;
    tot += vol;
  }
  if (!tot) return '#ffffff';
  return rgbToHex(acc.map((v) => Math.pow(v / tot, 1 / 2.2) * 255));
}
export function lighten(color, t) {
  const c = hexToRgb(color);
  return rgbToHex(c.map((v) => v + (255 - v) * t));
}

export function computeVisual(vessel, steps) {
  let layers = [];
  let foam = null;
  let crema = false;
  let ice = null;
  let bubbles = false;
  let frozen = false;
  const garnishes = [];
  let hasEgg = false;
  for (const id of steps) {
    const a = ACTIONS[id];
    if (!a) continue;
    if (id === 'egg_white') hasEgg = true;
    if (a.liquid) layers.push({ color: a.liquid.color, vol: a.liquid.vol });
    if (a.crema) crema = true;
    if (a.foam) foam = { color: a.foam.color, amount: a.foam.amount };
    if (a.bubbles) bubbles = true;
    if (a.ice) ice = a.ice;
    if (a.garnish) garnishes.push(a.garnish);
    if (a.mix && layers.length) {
      const vol = layers.reduce((s, l) => s + l.vol, 0) + (a.dilute || 0);
      let color = mixColors([...layers, { color: '#e4ecef', vol: a.dilute || 0 }]);
      if (a.frozen) { color = lighten(color, 0.3); frozen = true; }
      if (a.mix === 'shake') color = lighten(color, 0.08);
      layers = [{ color, vol }];
      if (hasEgg) foam = { color: '#f6f1e4', amount: a.dryShake ? 0.16 : Math.max(foam?.amount || 0, 0.1) };
      else if (a.mix === 'shake' && !foam) foam = { color: lighten(color, 0.45), amount: 0.04 };
    }
  }
  if (!foam && crema && layers.length) foam = { color: '#c58a4f', amount: 0.05 };
  const total = layers.reduce((s, l) => s + l.vol, 0);
  const cap = vessel ? VESSELS[vessel].cap : 200;
  const fill = total ? Math.min(0.88, 0.18 + 0.75 * (total / cap)) : 0;
  return { vessel, layers, foam, ice, bubbles, frozen, garnishes, fill };
}

// Compare la préparation à la recette. Retourne { score, stars, notes }
export function evaluate(drink, recipeId) {
  const r = RECIPES[recipeId];
  const flat = flatSteps(r);
  const notes = [];
  let score = 1;
  if (drink.vessel !== r.vessel) {
    score -= 0.25;
    notes.push(`Contenant attendu : ${VESSELS[r.vessel].label}`);
  }
  const want = flat.map((f) => f.action);
  const remaining = [...want];
  const extra = [];
  const groupsSeq = [];
  for (const s of drink.steps) {
    const i = remaining.indexOf(s);
    if (i >= 0) {
      remaining.splice(i, 1);
      groupsSeq.push(flat.find((f) => f.action === s).group);
    } else extra.push(s);
  }
  if (remaining.length) {
    score -= 0.22 * remaining.length;
    notes.push('Manque : ' + remaining.map(actionLabel).join(', '));
  }
  if (extra.length) {
    score -= 0.12 * extra.length;
    notes.push('En trop : ' + extra.map(actionLabel).join(', '));
  }
  let inv = 0;
  for (let i = 0; i < groupsSeq.length; i++) for (let j = i + 1; j < groupsSeq.length; j++) if (groupsSeq[i] > groupsSeq[j]) inv++;
  if (inv) {
    score -= Math.min(0.4, 0.08 * inv);
    notes.push('Ordre des étapes à revoir');
  }
  score = Math.max(0, Math.min(1, score));
  const stars = score >= 0.95 ? 3 : score >= 0.72 ? 2 : score >= 0.45 ? 1 : 0;
  if (stars === 3) notes.unshift('Parfait, dans les règles de l’art.');
  return { score, stars, notes };
}

// Progression : quelles étapes de la recette sont faites (pour l’aide)
export function progress(drink, recipeId) {
  const flat = flatSteps(RECIPES[recipeId]);
  const remaining = [...drink.steps];
  return flat.map((f) => {
    const i = remaining.indexOf(f.action);
    if (i >= 0) { remaining.splice(i, 1); return { ...f, done: true }; }
    return { ...f, done: false };
  });
}
