// Recettes. steps : séquence d’actions ; un sous-tableau = étapes réalisables dans n’importe quel ordre.
export const RECIPES = {
  // ————————————————— JOUR —————————————————
  espresso_grand_cru: {
    name: 'Expresso Grand Cru', mode: 'day', price: 4.5, vessel: 'espresso',
    desc: 'Éthiopie Yirgacheffe, mouture fine, extraction de 25 s. Jasmin & bergamote.',
    steps: ['bean_ethiopie', 'grind_fine', 'extract_espresso'],
  },
  cappuccino: {
    name: 'Cappuccino Cerrado', mode: 'day', price: 5, vessel: 'cappuccino',
    desc: 'Brésil Cerrado, lait entier en mousse épaisse, voile de cacao.',
    steps: ['bean_bresil', 'grind_fine', 'extract_espresso', 'milk_whole', 'steam_foam', 'cocoa'],
  },
  latte_vanille: {
    name: 'Latte vanille de Madagascar', mode: 'day', price: 5.8, vessel: 'latte',
    desc: 'Sirop de vanille au fond, expresso Colombie, micro-mousse soyeuse.',
    steps: ['syrup_vanilla', 'bean_colombie', 'grind_fine', 'extract_espresso', 'milk_whole', 'steam_silky'],
  },
  flat_white: {
    name: 'Flat white à l’avoine', mode: 'day', price: 5.5, vessel: 'cappuccino',
    desc: 'Double ristretto Éthiopie, boisson à l’avoine texturée.',
    steps: ['bean_ethiopie', 'grind_fine', 'extract_ristretto', 'milk_oat', 'steam_silky'],
  },
  caramel_latte: {
    name: 'Latte caramel beurre salé', mode: 'day', price: 6, vessel: 'latte',
    desc: 'Caramel breton, expresso Brésil, lait mousseux et chantilly.',
    steps: ['syrup_caramel', 'bean_bresil', 'grind_fine', 'extract_espresso', 'milk_whole', 'steam_foam', 'chantilly'],
  },
  v60_kenya: {
    name: 'Filtre V60 Kenya AA', mode: 'day', price: 6.5, vessel: 'mug',
    desc: 'Mouture moyenne, filtre rincé, eau à 94 °C versée en spirale.',
    steps: ['bean_kenya', 'grind_medium', 'filter_rinse', 'kettle_94', 'pour_over'],
  },
  v60_geisha: {
    name: 'Filtre Panama Geisha', mode: 'day', price: 11, vessel: 'mug',
    desc: 'Le grand cru absolu : fleur d’oranger et pêche blanche, eau à 90 °C.',
    steps: ['bean_geisha', 'grind_medium', 'filter_rinse', 'kettle_90', 'pour_over'],
  },
  cold_brew_tonic: {
    name: 'Cold brew tonic à l’orange', mode: 'day', price: 6.2, vessel: 'highball',
    desc: 'Glaçons, tonic artisanal, cold brew infusé 18 h en surface, zeste d’orange.',
    steps: ['ice_cubes', 'tonic', 'cold_brew', 'zest_orange'],
  },
  chocolat_grand_cru: {
    name: 'Chocolat chaud Grand Cru', mode: 'day', price: 5.5, vessel: 'cappuccino',
    desc: 'Venezuela 70 %, lait entier fouetté à la vapeur, chantilly et cannelle.',
    steps: ['choco_70', 'milk_whole', 'steam_silky', 'chantilly', 'cinnamon'],
  },
  matcha_latte: {
    name: 'Matcha latte cérémonial', mode: 'day', price: 6, vessel: 'latte',
    desc: 'Matcha d’Uji fouetté à 80 °C, avoine texturée.',
    steps: ['matcha', 'kettle_80', 'whisk_matcha', 'milk_oat', 'steam_silky'],
  },
  oolong: {
    name: 'Oolong Tie Guan Yin', mode: 'day', price: 5, vessel: 'teacup',
    desc: 'Feuilles roulées, eau à 90 °C, infusion de 3 minutes.',
    steps: ['oolong', 'kettle_90', 'infuse'],
  },

  // ————————————————— NUIT —————————————————
  olive_sour: {
    name: 'Whisky Sour à l’huile d’olive', mode: 'night', price: 16, vessel: 'coupe',
    desc: 'Whisky lavé à l’huile d’olive, citron, sucre, blanc d’œuf. Dry shake puis shake, double filtrage, gouttes d’huile.',
    steps: [['whisky_olive', 'lemon', 'syrup_sugar', 'egg_white'], 'dry_shake', 'shake_ice', 'double_strain', 'garnish_olive_oil'],
  },
  pornstar_rose: {
    name: 'Porn Star Martini au champagne rosé', mode: 'night', price: 18, vessel: 'coupe',
    desc: 'Vodka vanille, liqueur et purée de passion, citron vert, vanille. Shake, filtrer, demi-passion, champagne rosé.',
    steps: [['vodka_vanilla', 'passoa', 'passion_puree', 'lime', 'syrup_vanilla'], 'shake_ice', 'double_strain', 'garnish_passion', 'champagne_rose'],
  },
  espresso_martini_geisha: {
    name: 'Espresso Martini au Geisha', mode: 'night', price: 19, vessel: 'martini',
    desc: 'Expresso de Panama Geisha minute, vodka, liqueur de café, sucre. Shake énergique, trois grains.',
    steps: ['bean_geisha', 'grind_fine', 'extract_espresso', ['vodka', 'coffee_liqueur', 'syrup_sugar'], 'shake_ice', 'double_strain', 'garnish_beans'],
  },
  negroni: {
    name: 'Negroni', mode: 'night', price: 14, vessel: 'tumbler',
    desc: 'Gin, bitter, vermouth à parts égales, remué puis servi sur gros glaçon, zeste d’orange.',
    steps: [['gin', 'campari', 'vermouth'], 'stir', 'ice_big', 'strain', 'zest_orange'],
  },
  old_fashioned_fume: {
    name: 'Old Fashioned fumé', mode: 'night', price: 17, vessel: 'tumbler',
    desc: 'Bourbon, demerara, bitters, remué, gros glaçon, fumé au cerisier sous cloche, zeste d’orange.',
    steps: [['bourbon', 'syrup_demerara', 'angostura'], 'stir', 'ice_big', 'strain', 'smoke', 'zest_orange'],
  },
  margarita_mezcal: {
    name: 'Margarita frozen au mezcal', mode: 'night', price: 15, vessel: 'margarita',
    desc: 'Bord givré au sel, mezcal, triple sec, citron vert, agave, mixé sur glace pilée.',
    steps: ['salt_rim', ['mezcal', 'triple_sec', 'lime', 'syrup_agave'], 'blend', 'garnish_lime'],
  },
  french_75: {
    name: 'French 75', mode: 'night', price: 16, vessel: 'flute',
    desc: 'Gin, citron, sucre, shaké et filtré, allongé au champagne brut, zeste de citron.',
    steps: [['gin', 'lemon', 'syrup_sugar'], 'shake_ice', 'double_strain', 'champagne_brut', 'zest_lemon'],
  },
};

export function recipesForMode(mode) {
  return Object.keys(RECIPES).filter((id) => RECIPES[id].mode === mode);
}

export function flatSteps(recipe) {
  const out = [];
  recipe.steps.forEach((s, g) => (Array.isArray(s) ? s : [s]).forEach((a) => out.push({ action: a, group: g })));
  return out;
}
