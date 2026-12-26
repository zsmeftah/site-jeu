# Jeu de tops (nom provisoire : Top 4)

Chacun fait son top en secret, puis on devine à qui est chaque top. 3 à 4 joueurs, room privée par lien.

- Lancer sur son ordinateur : `npm start`, puis http://localhost:4180
- Tester : `npm test`
- Jouer seul contre des joueurs automatiques : créer une room, puis `npm run robots -- CODE 3`

Node 24, aucune dépendance.

## En ligne, sur Vercel

1. Importer ce dépôt dans Vercel, sans rien changer aux réglages (ils sont dans `vercel.json`).
2. Dans le projet, onglet Storage : créer une base Upstash Redis, région Francfort, et la relier au projet.
3. Redéployer.

Le jeu tourne en plusieurs copies qui ne se connaissent pas : les rooms vivent donc dans Redis, et une room sans activité disparaît au bout de 2 heures. Sur son ordinateur, sans base, elles vivent en mémoire.

| Fichier | Rôle |
|---|---|
| `src/partie.js` | toutes les règles et les points, sans réseau |
| `src/api.js` | créer, entrer, agir, écouter en direct |
| `src/rangement.js` | où vivent les rooms : mémoire ou Redis |
| `src/serveur.js` | le jeu sur son ordinateur |
| `api/index.js`, `vercel.json` | le jeu sur Vercel |
| `public/jeu.js`, `style.css`, `dessins.js` | les écrans et les animaux |
| `public/marvel.js` | les 42 thèmes, avec leurs images |
| `outils/robots.js` | joueurs automatiques |
| `maquettes/` | la maquette validée, qui ne sert plus au jeu |
