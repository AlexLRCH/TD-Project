# Brumeval

Tower defense en réalité virtuelle pour Meta Quest, jouable aussi à la souris. Aucune installation : c'est une page web.

Trois modes de jeu :

- **Classique** : les monstres suivent un sentier en contrebas, les tours se posent sur les hauteurs.
- **Labyrinthe** : on construit dans l'arène même. Les monstres sortent d'un portail en bas au centre et visent la zone bleue du fond, sur toute la largeur. Ils prennent toujours le trajet le plus court, qu'on allonge avec ses tours sans pouvoir le boucher. Un monstre qui atteint la zone coûte une vie et repart du portail.
- **Duel** : la même arène, contre un adversaire joué par l'ordinateur sur son île à lui. Avec son or, chacun construit ou envoie des monstres chez l'autre. Chaque envoi augmente le revenu, versé toutes les 60 secondes. Les monstres montent d'un rang toutes les 80 secondes. Ni mine, ni intérêts, ni sauvegarde dans ce mode. Le premier à court de vies perd.

- Réglages (carte, tours, monstres, vagues, prix, intérêts, envois et revenu du duel, difficulté) : `js/config.js`
- Règles : `js/game.js` · Trajet du labyrinthe : `js/maze.js` · Duel et adversaire : `js/duel.js` · Modèles 3D : `js/models.js` · Décor : `js/world.js` · Effets : `js/render.js`
- Casque et manettes : `js/xr.js` · Panneaux VR : `js/panels.js` · Interface écran : `js/hud.js` · Sons : `js/audio.js`

**Jouer :** https://alexlrch.github.io/TD-Project/, à ouvrir dans le navigateur du Quest pour la VR (GitHub Pages doit être activé sur la branche `main`).

Tests, après `npm install` : `npm run sim` (équilibrage du mode classique), `node test/maze.mjs` (labyrinthe : trajet et équilibrage), `node test/duel.mjs regles`, `node test/duel.mjs [facile|normal|difficile]` (duel : règles et équilibrage), `node test/duel-ui.mjs <dossier>`, `node test/maze-ui.mjs <dossier>`, `node test/save.mjs <dossier>`, `node test/screen.mjs <dossier>` et `node test/vr.mjs <dossier> [vr|ar|gaucher|labyrinthe|duel]` (Quest 3 simulé).

Three.js : licence MIT (`vendor/THREE-LICENSE.txt`). Polices Almendra et Alegreya Sans : licence OFL.
