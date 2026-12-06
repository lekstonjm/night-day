import { INGREDIENTS } from './ingredients.js';
import { VESSELS } from './vessels.js';

// Postes de travail (machines & outils) posés sur le comptoir.
// x : position sur le comptoir. Deux postes de modes différents peuvent partager une place.
export const STATIONS = {
  grinder: { label: 'Moulin à café', mode: 'both', x: -5.0, actions: ['grind_fine', 'grind_medium'] },
  espresso: { label: 'Machine à expresso', mode: 'both', x: -3.85, actions: ['extract_espresso', 'extract_ristretto'] },
  steam: { label: 'Buse vapeur', mode: 'day', x: -2.75, actions: ['steam_silky', 'steam_foam'] },
  smoke: { label: 'Cloche à fumer', mode: 'night', x: -2.75, actions: ['smoke'] },
  v60: { label: 'Dripper V60', mode: 'day', x: -1.85, actions: ['filter_rinse', 'pour_over'] },
  shaker: { label: 'Shaker', mode: 'night', x: -1.85, actions: ['dry_shake', 'shake_ice', 'double_strain'] },
  kettle: { label: 'Bouilloire col de cygne', mode: 'day', x: -1.05, actions: ['kettle_94', 'kettle_90', 'kettle_80'] },
  mixing: { label: 'Verre à mélange', mode: 'night', x: -1.05, actions: ['stir', 'strain'] },
  rack: { label: 'Verres & tasses', mode: 'both', x: 0.0, actions: [] }, // rempli dynamiquement (contenants)
  ice: { label: 'Seau à glace', mode: 'both', x: 1.05, actions: ['ice_cubes', 'ice_big'] },
  garnish: { label: 'Garnitures', mode: 'both', x: 2.0, actions: ['zest_orange', 'zest_lemon', 'garnish_lime', 'garnish_passion', 'garnish_beans', 'garnish_olive_oil', 'salt_rim', 'cinnamon', 'chantilly', 'cocoa'] },
  tea: { label: 'Coin thé', mode: 'day', x: 3.0, actions: ['whisk_matcha', 'infuse'] },
  champagne: { label: 'Seau à champagne', mode: 'night', x: 3.0, actions: ['champagne_rose', 'champagne_brut'] },
  coldbrew: { label: 'Tour cold brew', mode: 'day', x: 4.0, actions: ['cold_brew'] },
  blender: { label: 'Blender', mode: 'night', x: 4.0, actions: ['blend'] },
};

// Actions réalisées sur les postes. dur = durée (s) pendant laquelle le poste et le verre sont occupés.
export const ACTIONS = {
  grind_fine: { label: 'Mouture fine', station: 'grinder', dur: 1.5, prep: true, sfx: 'grind' },
  grind_medium: { label: 'Mouture moyenne', station: 'grinder', dur: 1.5, prep: true, sfx: 'grind' },
  extract_espresso: { label: 'Extraire un expresso', station: 'espresso', dur: 4, liquid: { color: '#3b1d0c', vol: 30 }, crema: true, sfx: 'espresso' },
  extract_ristretto: { label: 'Extraire un double ristretto', station: 'espresso', dur: 3.5, liquid: { color: '#2e1508', vol: 36 }, crema: true, sfx: 'espresso' },
  steam_silky: { label: 'Micro-mousse soyeuse', station: 'steam', dur: 3, foam: { color: '#f8f1e4', amount: 0.08 }, sfx: 'steam' },
  steam_foam: { label: 'Mousse épaisse', station: 'steam', dur: 3.5, foam: { color: '#fbf7ef', amount: 0.22 }, sfx: 'steam' },
  filter_rinse: { label: 'Rincer le filtre', station: 'v60', dur: 1.2, prep: true, sfx: 'pour' },
  pour_over: { label: 'Verser en spirale', station: 'v60', dur: 6, liquid: { color: '#5a2f14', vol: 180 }, sfx: 'pour' },
  kettle_94: { label: 'Eau à 94 °C', station: 'kettle', dur: 1.5, prep: true, sfx: 'boil' },
  kettle_90: { label: 'Eau à 90 °C', station: 'kettle', dur: 1.5, prep: true, sfx: 'boil' },
  kettle_80: { label: 'Eau à 80 °C', station: 'kettle', dur: 1.5, prep: true, sfx: 'boil' },
  whisk_matcha: { label: 'Fouetter au chasen', station: 'tea', dur: 2.5, liquid: { color: '#7aa43a', vol: 60 }, foam: { color: '#a6c264', amount: 0.05 }, sfx: 'whisk' },
  infuse: { label: 'Infuser 3 minutes', station: 'tea', dur: 5, liquid: { color: '#c9923a', vol: 130 }, sfx: 'pour' },
  cold_brew: { label: 'Cold brew infusé 18 h', station: 'coldbrew', dur: 1.5, liquid: { color: '#2b1408', vol: 110 }, sfx: 'pour' },
  dry_shake: { label: 'Dry shake (sans glace)', station: 'shaker', dur: 2, mix: 'shake', dryShake: true, sfx: 'dryshake' },
  shake_ice: { label: 'Shaker sur glace', station: 'shaker', dur: 2.5, mix: 'shake', dilute: 20, sfx: 'shake' },
  double_strain: { label: 'Double filtrage', station: 'shaker', dur: 1, prep: true, sfx: 'pour' },
  stir: { label: 'Remuer 30 tours', station: 'mixing', dur: 3, mix: 'stir', dilute: 15, sfx: 'stir' },
  strain: { label: 'Filtrer (passoire julep)', station: 'mixing', dur: 1, prep: true, sfx: 'pour' },
  blend: { label: 'Mixer avec glace pilée', station: 'blender', dur: 3.5, mix: 'blend', dilute: 60, frozen: true, sfx: 'blend' },
  smoke: { label: 'Fumer au bois de cerisier', station: 'smoke', dur: 3, garnish: 'smoke', sfx: 'smoke' },
  ice_cubes: { label: 'Glaçons', station: 'ice', ice: 'cubes', prep: true, sfx: 'ice' },
  ice_big: { label: 'Gros glaçon taillé', station: 'ice', ice: 'big', mode: 'night', prep: true, sfx: 'ice' },
  zest_orange: { label: 'Zeste d’orange', station: 'garnish', garnish: 'zest_orange', sfx: 'tick' },
  zest_lemon: { label: 'Zeste de citron', station: 'garnish', garnish: 'zest_lemon', mode: 'night', sfx: 'tick' },
  garnish_lime: { label: 'Rondelle de citron vert', station: 'garnish', garnish: 'lime', mode: 'night', sfx: 'tick' },
  garnish_passion: { label: 'Demi fruit de la passion', station: 'garnish', garnish: 'passion', mode: 'night', sfx: 'tick' },
  garnish_beans: { label: 'Trois grains de café', station: 'garnish', garnish: 'beans', mode: 'night', sfx: 'tick' },
  garnish_olive_oil: { label: 'Gouttes d’huile d’olive', station: 'garnish', garnish: 'oil', mode: 'night', sfx: 'tick' },
  salt_rim: { label: 'Givrer le bord au sel', station: 'garnish', garnish: 'salt', mode: 'night', sfx: 'tick' },
  cinnamon: { label: 'Poudre de cannelle', station: 'garnish', garnish: 'cinnamon', mode: 'day', sfx: 'tick' },
  chantilly: { label: 'Chantilly maison', station: 'garnish', garnish: 'chantilly', mode: 'day', foam: { color: '#fffaf0', amount: 0.14 }, sfx: 'tick' },
  cocoa: { label: 'Cacao en poudre', station: 'garnish', garnish: 'cocoa', mode: 'day', sfx: 'tick' },
  champagne_rose: { label: 'Champagne rosé', station: 'champagne', dur: 1.2, liquid: { color: '#f4c4b8', vol: 50 }, bubbles: true, sfx: 'champagne' },
  champagne_brut: { label: 'Champagne brut', station: 'champagne', dur: 1.2, liquid: { color: '#f2e3a8', vol: 60 }, bubbles: true, sfx: 'champagne' },
};

// Chaque ingrédient est une action « verser / ajouter » sur sa propre étagère.
for (const [id, ing] of Object.entries(INGREDIENTS)) {
  ACTIONS[id] = {
    label: ing.label,
    short: ing.short,
    station: id,
    ingredient: true,
    prep: !ing.liquid,
    liquid: ing.liquid,
    bubbles: ing.bubbles,
    dur: ing.kind === 'carton' ? 0.6 : 0,
    sfx: ing.kind === 'tin' ? 'beans' : ing.kind === 'fruit' ? 'squeeze' : 'pour',
  };
}

// Les contenants sont des actions du poste « rack ».
for (const [id, v] of Object.entries(VESSELS)) {
  ACTIONS['v_' + id] = { label: v.label, station: 'rack', vessel: id, mode: v.mode === 'both' ? undefined : v.mode, sfx: 'glass' };
}

export function stationActions(stationId, mode) {
  const st = STATIONS[stationId];
  let ids = st.actions;
  if (stationId === 'rack') ids = Object.keys(ACTIONS).filter((a) => ACTIONS[a].vessel);
  return ids.filter((a) => !ACTIONS[a].mode || ACTIONS[a].mode === mode);
}

export function actionLabel(id) {
  const a = ACTIONS[id];
  return a ? (a.short || a.label) : id;
}
