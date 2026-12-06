// Contenants. `profile` = demi-profil intérieur [rayon, hauteur] (mètres), du fond vers le bord.
// Le même profil sert au tour 3D (LatheGeometry) et au polygone 2D de la vue « boire ».
export const VESSELS = {
  espresso: {
    label: 'Tasse à expresso', mode: 'day', kind: 'cup', cap: 45, color: '#f5efe6',
    profile: [[0, 0.008], [0.024, 0.008], [0.031, 0.025], [0.036, 0.062]],
  },
  cappuccino: {
    label: 'Tasse à cappuccino', mode: 'day', kind: 'cup', cap: 190, color: '#e9dccb',
    profile: [[0, 0.01], [0.032, 0.01], [0.048, 0.04], [0.058, 0.078]],
  },
  latte: {
    label: 'Verre à latte', mode: 'day', kind: 'glass', cap: 280,
    profile: [[0, 0.014], [0.032, 0.014], [0.04, 0.15]],
  },
  mug: {
    label: 'Mug en grès', mode: 'day', kind: 'cup', cap: 220, color: '#7d8f7a',
    profile: [[0, 0.01], [0.038, 0.01], [0.042, 0.1]],
  },
  teacup: {
    label: 'Bol à thé', mode: 'day', kind: 'cup', cap: 150, color: '#d7e0d0',
    profile: [[0, 0.01], [0.026, 0.01], [0.046, 0.032], [0.058, 0.058]],
  },
  highball: {
    label: 'Highball', mode: 'both', kind: 'glass', cap: 300,
    profile: [[0, 0.018], [0.031, 0.018], [0.033, 0.16]],
  },
  coupe: {
    label: 'Coupe', mode: 'night', kind: 'stem', cap: 150, stem: 0.1,
    profile: [[0, 0.1], [0.028, 0.104], [0.052, 0.122], [0.064, 0.15]],
  },
  martini: {
    label: 'Verre à martini', mode: 'night', kind: 'stem', cap: 140, stem: 0.1,
    profile: [[0, 0.1], [0.004, 0.1], [0.074, 0.178]],
  },
  tumbler: {
    label: 'Old fashioned', mode: 'night', kind: 'glass', cap: 200,
    profile: [[0, 0.016], [0.041, 0.016], [0.045, 0.092]],
  },
  flute: {
    label: 'Flûte', mode: 'night', kind: 'stem', cap: 150, stem: 0.1,
    profile: [[0, 0.1], [0.01, 0.104], [0.022, 0.15], [0.025, 0.225]],
  },
  margarita: {
    label: 'Verre à margarita', mode: 'night', kind: 'stem', cap: 220, stem: 0.09,
    profile: [[0, 0.09], [0.02, 0.1], [0.034, 0.118], [0.04, 0.13], [0.068, 0.148], [0.076, 0.172]],
  },
};

export function vesselsForMode(mode) {
  return Object.entries(VESSELS)
    .filter(([, v]) => v.mode === mode || v.mode === 'both')
    .map(([id]) => id);
}
