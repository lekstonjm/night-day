// Ingrédients posés sur les étagères. Chacun est cliquable et devient une étape de recette.
// liquid : couleur + volume (ml) ajoutés au breuvage. prep : étape sans liquide.
export const INGREDIENTS = {
  // ——— Jour : cafés de spécialité ———
  bean_ethiopie: { label: 'Café Éthiopie Yirgacheffe', short: 'Éthiopie', mode: 'day', kind: 'tin', color: '#c9a227', note: 'notes de jasmin et bergamote', prep: true },
  bean_kenya: { label: 'Café Kenya AA Nyeri', short: 'Kenya AA', mode: 'day', kind: 'tin', color: '#9e3b2c', note: 'cassis, tomate confite', prep: true },
  bean_colombie: { label: 'Café Colombie Huila', short: 'Colombie', mode: 'day', kind: 'tin', color: '#3f6b4f', note: 'caramel, pomme rouge', prep: true },
  bean_bresil: { label: 'Café Brésil Cerrado', short: 'Brésil', mode: 'day', kind: 'tin', color: '#6b4a2b', note: 'noisette, cacao', prep: true },
  bean_geisha: { label: 'Café Panama Geisha', short: 'Geisha', mode: 'both', kind: 'tin', color: '#1f3b5c', note: 'fleur d’oranger, pêche blanche', prep: true },
  choco_70: { label: 'Chocolat Venezuela 70 %', short: 'Choco 70%', mode: 'day', kind: 'jar', color: '#4a2416', liquid: { color: '#3a1a0e', vol: 30 }, note: 'Grand cru d’origine, notes de fruits rouges et de tabac blond' },
  matcha: { label: 'Matcha cérémonial d’Uji', short: 'Matcha', mode: 'day', kind: 'jar', color: '#7a9b3c', liquid: { color: '#6f9a2e', vol: 10 }, note: 'Première récolte, ombré 3 semaines, à fouetter à 80 °C' },
  oolong: { label: 'Oolong Tie Guan Yin', short: 'Oolong', mode: 'day', kind: 'tin', color: '#a7744a', prep: true, note: 'Semi-oxydé, roulé à la main, floral et lacté' },
  milk_whole: { label: 'Lait entier de la ferme', short: 'Lait entier', mode: 'day', kind: 'carton', color: '#f2f0ea', liquid: { color: '#f4ecdc', vol: 120 }, note: 'Lait cru de petite ferme, idéal pour la mousse' },
  milk_oat: { label: 'Boisson à l’avoine', short: 'Avoine', mode: 'day', kind: 'carton', color: '#d9c08b', liquid: { color: '#eadcbc', vol: 120 }, note: 'Édition barista, texture soyeuse' },
  tonic: { label: 'Tonic artisanal', short: 'Tonic', mode: 'day', kind: 'bottle', shape: 'soda', color: '#dfe8e4', liquid: { color: '#e8efe9', vol: 110 }, bubbles: true, note: 'Quinquina et écorces d’agrumes, bulles fines' },
  syrup_vanilla: { label: 'Sirop de vanille de Madagascar', short: 'Vanille', mode: 'both', kind: 'bottle', shape: 'syrup', color: '#e8c98a', liquid: { color: '#e9c77e', vol: 15 }, note: 'Gousses Bourbon infusées 48 h' },
  syrup_caramel: { label: 'Caramel au beurre salé', short: 'Caramel', mode: 'day', kind: 'bottle', shape: 'syrup', color: '#b26a2a', liquid: { color: '#b8722e', vol: 15 }, note: 'Caramel à la fleur de sel de Guérande' },

  // ——— Nuit : spiritueux & liqueurs ———
  whisky_olive: { label: 'Whisky lavé à l’huile d’olive', short: 'Whisky olive', mode: 'night', kind: 'bottle', shape: 'decanter', color: '#c98d2e', liquid: { color: '#c98a2a', vol: 50 }, note: 'Fat-wash à l’huile d’olive vierge, figé puis filtré : texture ronde et saline' },
  bourbon: { label: 'Bourbon single barrel', short: 'Bourbon', mode: 'night', kind: 'bottle', shape: 'square', color: '#a85d1e', liquid: { color: '#a8601c', vol: 50 }, note: 'Fût unique, vanille et noix de pécan' },
  gin: { label: 'Gin botanique', short: 'Gin', mode: 'night', kind: 'bottle', shape: 'tall', color: '#cfe6ea', liquid: { color: '#eef6f6', vol: 45 }, note: 'Genièvre, poivre de Timut et pamplemousse' },
  vodka: { label: 'Vodka de blé', short: 'Vodka', mode: 'night', kind: 'bottle', shape: 'tall', color: '#eef2f5', liquid: { color: '#f3f6f8', vol: 45 }, note: 'Distillée six fois, très nette' },
  vodka_vanilla: { label: 'Vodka infusée vanille', short: 'Vodka vanille', mode: 'night', kind: 'bottle', shape: 'tall', color: '#f1e2b8', liquid: { color: '#f3e6c0', vol: 45 }, note: 'Infusion de gousses de vanille fendues' },
  mezcal: { label: 'Mezcal espadín', short: 'Mezcal', mode: 'night', kind: 'bottle', shape: 'round', color: '#e9e4d0', liquid: { color: '#efe9d6', vol: 45 }, note: 'Agave espadín cuit en fosse, notes fumées' },
  campari: { label: 'Bitter rouge', short: 'Bitter', mode: 'night', kind: 'bottle', shape: 'round', color: '#c4161c', liquid: { color: '#c0141c', vol: 30 }, note: 'Amer d’écorces d’orange et de racines' },
  vermouth: { label: 'Vermouth rouge de Turin', short: 'Vermouth', mode: 'night', kind: 'bottle', shape: 'round', color: '#6e1a1f', liquid: { color: '#7a2418', vol: 30 }, note: 'Vin aromatisé aux herbes, cerise noire et cacao' },
  triple_sec: { label: 'Liqueur d’orange', short: 'Triple sec', mode: 'night', kind: 'bottle', shape: 'square', color: '#f0a43a', liquid: { color: '#f5e4b8', vol: 20 }, note: 'Écorces d’oranges douces et amères' },
  passoa: { label: 'Liqueur de fruit de la passion', short: 'Liq. passion', mode: 'night', kind: 'bottle', shape: 'round', color: '#d63a6b', liquid: { color: '#e5476f', vol: 20 }, note: 'Liqueur exotique, maracuja et mangue' },
  coffee_liqueur: { label: 'Liqueur de café', short: 'Liq. café', mode: 'night', kind: 'bottle', shape: 'square', color: '#2c1a10', liquid: { color: '#2a1408', vol: 25 }, note: 'Arabica torréfié macéré dans le rhum' },
  angostura: { label: 'Bitters aromatiques', short: 'Bitters', mode: 'night', kind: 'bottle', shape: 'dasher', color: '#e9a23b', liquid: { color: '#6a1a0c', vol: 2 }, note: 'Quelques traits suffisent' },
  syrup_sugar: { label: 'Sirop de sucre de canne', short: 'Sirop', mode: 'night', kind: 'bottle', shape: 'syrup', color: '#f4f1e6', liquid: { color: '#f6f2e2', vol: 15 }, note: 'Sirop 1:1 de canne blonde' },
  syrup_demerara: { label: 'Sirop demerara', short: 'Demerara', mode: 'night', kind: 'bottle', shape: 'syrup', color: '#a8692b', liquid: { color: '#a8692b', vol: 10 }, note: 'Sucre roux de Guyane, notes de mélasse' },
  syrup_agave: { label: 'Sirop d’agave', short: 'Agave', mode: 'night', kind: 'bottle', shape: 'syrup', color: '#e3b55a', liquid: { color: '#e5bd68', vol: 15 }, note: 'Doux et végétal, pour les cocktails à l’agave' },
  lemon: { label: 'Jus de citron jaune', short: 'Citron', mode: 'night', kind: 'fruit', color: '#f2d43c', liquid: { color: '#f4ea9a', vol: 25 }, note: 'Pressé à la minute' },
  lime: { label: 'Jus de citron vert', short: 'Citron vert', mode: 'night', kind: 'fruit', color: '#7fb33a', liquid: { color: '#d9eaa0', vol: 25 }, note: 'Pressé à la minute, très acide' },
  passion_puree: { label: 'Purée de fruit de la passion', short: 'Passion', mode: 'night', kind: 'fruit', color: '#7b2d5a', liquid: { color: '#f0b62c', vol: 30 }, note: 'Pulpe et graines de maracuja' },
  egg_white: { label: 'Blanc d’œuf frais', short: 'Blanc d’œuf', mode: 'night', kind: 'egg', color: '#f4eee2', liquid: { color: '#f2eee2', vol: 25 }, note: 'Œufs extra-frais : texture et mousse soyeuse' },
};

export function ingredientsForMode(mode) {
  return Object.entries(INGREDIENTS)
    .filter(([, v]) => v.mode === mode || v.mode === 'both')
    .map(([id]) => id);
}
