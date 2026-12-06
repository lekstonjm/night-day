// Ingrédients posés sur les étagères. Chacun est cliquable et devient une étape de recette.
// liquid : couleur + volume (ml) ajoutés au breuvage. prep : étape sans liquide.
export const INGREDIENTS = {
  // ——— Jour : cafés de spécialité ———
  bean_ethiopie: { label: 'Café Éthiopie Yirgacheffe', short: 'Éthiopie', mode: 'day', kind: 'tin', color: '#c9a227', note: 'notes de jasmin et bergamote', prep: true },
  bean_kenya: { label: 'Café Kenya AA Nyeri', short: 'Kenya AA', mode: 'day', kind: 'tin', color: '#9e3b2c', note: 'cassis, tomate confite', prep: true },
  bean_colombie: { label: 'Café Colombie Huila', short: 'Colombie', mode: 'day', kind: 'tin', color: '#3f6b4f', note: 'caramel, pomme rouge', prep: true },
  bean_bresil: { label: 'Café Brésil Cerrado', short: 'Brésil', mode: 'day', kind: 'tin', color: '#6b4a2b', note: 'noisette, cacao', prep: true },
  bean_geisha: { label: 'Café Panama Geisha', short: 'Geisha', mode: 'both', kind: 'tin', color: '#1f3b5c', note: 'fleur d’oranger, pêche blanche', prep: true },
  choco_70: { label: 'Chocolat Venezuela 70 %', short: 'Choco 70%', mode: 'day', kind: 'jar', color: '#4a2416', liquid: { color: '#3a1a0e', vol: 30 } },
  matcha: { label: 'Matcha cérémonial d’Uji', short: 'Matcha', mode: 'day', kind: 'jar', color: '#7a9b3c', liquid: { color: '#6f9a2e', vol: 10 } },
  oolong: { label: 'Oolong Tie Guan Yin', short: 'Oolong', mode: 'day', kind: 'tin', color: '#a7744a', prep: true },
  milk_whole: { label: 'Lait entier de la ferme', short: 'Lait entier', mode: 'day', kind: 'carton', color: '#f2f0ea', liquid: { color: '#f4ecdc', vol: 120 } },
  milk_oat: { label: 'Boisson à l’avoine', short: 'Avoine', mode: 'day', kind: 'carton', color: '#d9c08b', liquid: { color: '#eadcbc', vol: 120 } },
  tonic: { label: 'Tonic artisanal', short: 'Tonic', mode: 'day', kind: 'bottle', shape: 'soda', color: '#dfe8e4', liquid: { color: '#e8efe9', vol: 110 }, bubbles: true },
  syrup_vanilla: { label: 'Sirop de vanille de Madagascar', short: 'Vanille', mode: 'both', kind: 'bottle', shape: 'syrup', color: '#e8c98a', liquid: { color: '#e9c77e', vol: 15 } },
  syrup_caramel: { label: 'Caramel au beurre salé', short: 'Caramel', mode: 'day', kind: 'bottle', shape: 'syrup', color: '#b26a2a', liquid: { color: '#b8722e', vol: 15 } },

  // ——— Nuit : spiritueux & liqueurs ———
  whisky_olive: { label: 'Whisky lavé à l’huile d’olive', short: 'Whisky olive', mode: 'night', kind: 'bottle', shape: 'decanter', color: '#c98d2e', liquid: { color: '#c98a2a', vol: 50 } },
  bourbon: { label: 'Bourbon single barrel', short: 'Bourbon', mode: 'night', kind: 'bottle', shape: 'square', color: '#a85d1e', liquid: { color: '#a8601c', vol: 50 } },
  gin: { label: 'Gin botanique', short: 'Gin', mode: 'night', kind: 'bottle', shape: 'tall', color: '#cfe6ea', liquid: { color: '#eef6f6', vol: 45 } },
  vodka: { label: 'Vodka de blé', short: 'Vodka', mode: 'night', kind: 'bottle', shape: 'tall', color: '#eef2f5', liquid: { color: '#f3f6f8', vol: 45 } },
  vodka_vanilla: { label: 'Vodka infusée vanille', short: 'Vodka vanille', mode: 'night', kind: 'bottle', shape: 'tall', color: '#f1e2b8', liquid: { color: '#f3e6c0', vol: 45 } },
  mezcal: { label: 'Mezcal espadín', short: 'Mezcal', mode: 'night', kind: 'bottle', shape: 'round', color: '#e9e4d0', liquid: { color: '#efe9d6', vol: 45 } },
  campari: { label: 'Bitter rouge', short: 'Bitter', mode: 'night', kind: 'bottle', shape: 'round', color: '#c4161c', liquid: { color: '#c0141c', vol: 30 } },
  vermouth: { label: 'Vermouth rouge de Turin', short: 'Vermouth', mode: 'night', kind: 'bottle', shape: 'round', color: '#6e1a1f', liquid: { color: '#7a2418', vol: 30 } },
  triple_sec: { label: 'Liqueur d’orange', short: 'Triple sec', mode: 'night', kind: 'bottle', shape: 'square', color: '#f0a43a', liquid: { color: '#f5e4b8', vol: 20 } },
  passoa: { label: 'Liqueur de fruit de la passion', short: 'Liq. passion', mode: 'night', kind: 'bottle', shape: 'round', color: '#d63a6b', liquid: { color: '#e5476f', vol: 20 } },
  coffee_liqueur: { label: 'Liqueur de café', short: 'Liq. café', mode: 'night', kind: 'bottle', shape: 'square', color: '#2c1a10', liquid: { color: '#2a1408', vol: 25 } },
  angostura: { label: 'Bitters aromatiques', short: 'Bitters', mode: 'night', kind: 'bottle', shape: 'dasher', color: '#e9a23b', liquid: { color: '#6a1a0c', vol: 2 } },
  syrup_sugar: { label: 'Sirop de sucre de canne', short: 'Sirop', mode: 'night', kind: 'bottle', shape: 'syrup', color: '#f4f1e6', liquid: { color: '#f6f2e2', vol: 15 } },
  syrup_demerara: { label: 'Sirop demerara', short: 'Demerara', mode: 'night', kind: 'bottle', shape: 'syrup', color: '#a8692b', liquid: { color: '#a8692b', vol: 10 } },
  syrup_agave: { label: 'Sirop d’agave', short: 'Agave', mode: 'night', kind: 'bottle', shape: 'syrup', color: '#e3b55a', liquid: { color: '#e5bd68', vol: 15 } },
  lemon: { label: 'Jus de citron jaune', short: 'Citron', mode: 'night', kind: 'fruit', color: '#f2d43c', liquid: { color: '#f4ea9a', vol: 25 } },
  lime: { label: 'Jus de citron vert', short: 'Citron vert', mode: 'night', kind: 'fruit', color: '#7fb33a', liquid: { color: '#d9eaa0', vol: 25 } },
  passion_puree: { label: 'Purée de fruit de la passion', short: 'Passion', mode: 'night', kind: 'fruit', color: '#7b2d5a', liquid: { color: '#f0b62c', vol: 30 } },
  egg_white: { label: 'Blanc d’œuf frais', short: 'Blanc d’œuf', mode: 'night', kind: 'egg', color: '#f4eee2', liquid: { color: '#f2eee2', vol: 25 } },
};

export function ingredientsForMode(mode) {
  return Object.entries(INGREDIENTS)
    .filter(([, v]) => v.mode === mode || v.mode === 'both')
    .map(([id]) => id);
}
