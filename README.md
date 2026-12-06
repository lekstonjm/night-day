# Night & Day ☀️🌙

Jeu PWA en three.js : **coffee shop de spécialité le jour, bar à cocktails de luxe la nuit**.

![Le bar le jour](docs/jour.png)
![Le bar la nuit](docs/nuit.png)

## Lancer

```bash
npm install
npm run dev      # http://localhost:5173 (--host pour tester sur téléphone)
npm run build    # build PWA statique dans dist/
```

La caméra (scan des QR codes) et le capteur d’inclinaison exigent **HTTPS** sur téléphone
(déployez `dist/` sur GitHub Pages, Netlify… ou utilisez un tunnel HTTPS en dev).

## Modes

- **Solo** : des clients commandent, la patience s’écoule. Associez un ticket à un poste (P1–P3),
  prenez le bon verre au rack, puis touchez ingrédients et machines dans l’ordre de la recette.
  Toucher une étagère zoome dessus (étiquettes lisibles, ingrédients de la recette en surbrillance) ;
  toucher un ingrédient le prend en main, agrandi, avec sa fiche et un bouton *Ajouter*.
  Les étapes du guide sont cliquables pour retrouver un ingrédient ou une machine.
  Les machines prennent du temps : lancez une extraction et préparez autre chose en parallèle.
  Après le service de jour, le bar bascule en ambiance nuit, et ainsi de suite.
- **Barista (multi)** : pas de commandes automatiques ; scannez le QR code affiché par les clients.
  Une fois la boisson servie, un QR code apparaît.
- **Client (multi)** : choisissez une boisson sur votre téléphone → QR code pour le barista.
  Scannez ensuite le QR de la boisson servie : un verre rempli s’affiche en plein écran,
  **inclinez le téléphone comme un verre pour boire** (disponible aussi en solo via « Déguster »).

Aucun serveur : les commandes et boissons voyagent dans les QR codes (URL `#o=` / `#d=`),
lisibles aussi par l’appareil photo natif.

## Structure

| Dossier | Contenu |
|---|---|
| `src/data/` | ingrédients, postes/actions, recettes, contenants |
| `src/scene/` | scène 3D procédurale (salle, machines, bouteilles, transition jour/nuit) |
| `src/game/` | logique de service, évaluation des boissons |
| `src/drink/` | vue « boire » (physique 2D du liquide + accéléromètre) |
| `src/multi/` | génération / scan des QR codes |
| `src/audio/` | musique procédurale (électro chill le jour, jazz baroque la nuit) et bruitages |
| `public/` | manifest, service worker, icônes |

Ajouter une recette : une entrée dans `src/data/recipes.js` (étapes = ids d’actions,
un sous-tableau = étapes dans un ordre libre).

## Déploiement

Chaque push sur `main` construit le jeu et le publie sur GitHub Pages
(workflow `.github/workflows/pages.yml`). Dans *Settings → Pages*, *Source* doit être
**GitHub Actions**. Le jeu est servi sur `https://lekstonjm.github.io/night-day/`.
