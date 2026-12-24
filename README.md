# Brumeval

Tower defense en réalité virtuelle pour Meta Quest, jouable aussi à la souris. Aucune installation : c'est une page web.

- Réglages (carte, tours, monstres, vagues, prix, intérêts, difficulté) : `js/config.js`
- Règles : `js/game.js` · Modèles 3D : `js/models.js` · Décor : `js/world.js` · Effets : `js/render.js`
- Casque et manettes : `js/xr.js` · Panneaux VR : `js/panels.js` · Interface écran : `js/hud.js` · Sons : `js/audio.js`

**Jouer :** https://alexlrch.github.io/TD-Project/, à ouvrir dans le navigateur du Quest pour la VR (GitHub Pages doit être activé sur la branche `main`).

Tests, après `npm install` : `npm run sim` (équilibrage), `node test/screen.mjs <dossier>` et `node test/vr.mjs <dossier> [vr|ar|gaucher]` (Quest 3 simulé).

Three.js : licence MIT (`vendor/THREE-LICENSE.txt`). Polices Almendra et Alegreya Sans : licence OFL.
