# Brumeval

Tower defense en réalité virtuelle pour Meta Quest, jouable aussi à la souris. Aucune installation : c'est une page web.

Deux modes de jeu :

- **Classique** : les monstres suivent un sentier en contrebas, les tours se posent sur les hauteurs.
- **Labyrinthe** : on construit dans l'arène même. Les monstres sortent d'un portail en bas au centre et visent la zone bleue du fond, sur toute la largeur. Ils prennent toujours le trajet le plus court, qu'on allonge avec ses tours sans pouvoir le boucher. Un monstre qui atteint la zone coûte une vie et repart du portail.

- Réglages (carte, tours, monstres, vagues, prix, intérêts, difficulté) : `js/config.js`
- Règles : `js/game.js` · Trajet du labyrinthe : `js/maze.js` · Modèles 3D : `js/models.js` · Décor : `js/world.js` · Effets : `js/render.js`
- Casque et manettes : `js/xr.js` · Panneaux VR : `js/panels.js` · Interface écran : `js/hud.js` · Sons : `js/audio.js`

**Jouer :** https://alexlrch.github.io/TD-Project/, à ouvrir dans le navigateur du Quest pour la VR (GitHub Pages doit être activé sur la branche `main`).

Tests, après `npm install` : `npm run sim` (équilibrage du mode classique), `node test/maze.mjs` (labyrinthe : trajet et équilibrage), `node test/maze-ui.mjs <dossier>`, `node test/save.mjs <dossier>`, `node test/screen.mjs <dossier>` et `node test/vr.mjs <dossier> [vr|ar|gaucher|labyrinthe]` (Quest 3 simulé).

Three.js : licence MIT (`vendor/THREE-LICENSE.txt`). Polices Almendra et Alegreya Sans : licence OFL.
