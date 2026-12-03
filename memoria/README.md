# MÉMORIA — Musée des possibles

Nuit de l’Info 2026 · Sujet 1 : musée des réussites de l’humanité.

## Démarrage

Pour la visite avec Data Detective, suivre le [guide de démarrage du projet](../README.md).

Ouvrir `index.html` dans un navigateur moderne, ou (recommandé) servir le dossier avec Python :

```powershell
py -m http.server 8000
```

Sur Linux/macOS : `python3 -m http.server 8000`. Ouvrir http://localhost:8000. Aucun npm, compte, serveur applicatif ou API requis. Les liens vers les sources historiques nécessitent Internet ; le musée lui-même fonctionne hors ligne. Le stockage local peut être limité en mode fichier ou privé.

## Démonstration au jury (2 minutes)

1. Depuis l’accueil, ouvrir le premier souvenir, le préserver et retrouver le fragment dans le carnet.
2. Choisir la salle « Les intelligences » ; montrer AlphaFold et la passerelle des langues, en distinguant fait et fiction.
3. Ouvrir une archive, présenter sa source ou sa mention de fiction, conserver son fragment, montrer le carnet.
4. Utiliser la chronologie et les filtres pour ne voir que les faits documentés.
5. Lancer le quiz, puis montrer les préférences d’accessibilité et l’idée pour 2046.

## Organisation

- `index.html` : structure, navigation, sections et dialogue.
- `css/style.css` : design responsive, contrastes et modes d’accessibilité.
- `js/data.js` : six salles, dix-sept archives (dix historiques, sept fictives) et six questions.
- `js/core.js` : recherche, filtrage, progression, score et validation du stockage, sans DOM.
- `js/app.js` : interactions, visite guidée, carnet, quiz et préférences.
- `tests/core.test.js` : tests unitaires avec Node.js 18+ (`node --test tests/core.test.js`).

## Intégration dans votre projet

Copier le dossier sous `/musee/` dans votre hébergement statique. Les chemins relatifs fonctionnent aussi en sous-dossier. Ajouter un lien vers `/musee/index.html` dans votre navigation. Pour intégrer les modules de la compétition, ajouter des liens ou sections dans `index.html`, ou étendre le catalogue dans `js/data.js` en respectant les identifiants uniques. Les fonctions de `MemoriaCore` sont indépendantes de l’interface et peuvent être réutilisées. Le catalogue est statique et de confiance ; si vous le remplacez par une API ou un formulaire externe, rendez les contenus avec `textContent` ou une bibliothèque de nettoyage HTML appropriée avant de les afficher.

## Contenu et confidentialité

Toutes les archives historiques comportent une source institutionnelle. Toutes les dates futures sont des scénarios éditoriaux inventés, non des prévisions. Les illustrations du musée évoquent les thèmes des salles. Les sources historiques sont indiquées dans les fiches. Aucune télémétrie, aucune requête API, aucune donnée personnelle demandée. La progression, les préférences et la note personnelle sont stockées dans le navigateur ; elles ne sont pas synchronisées entre appareils. Le quiz est réinitialisé au rechargement. Des mécanismes d’accessibilité sont présents mais ne constituent pas une certification RGAA/WCAG.

Sujet officiel : https://www.nuitdelinfo.com/materiel_communication/2026/sujets/LaNuitDeLInfo2026-Sujet-1-Musee-2026.pdf

## V3 — Visite immersive 3D

Depuis l’accueil, cliquer sur « Entrer dans le musée 3D », puis « Commencer l’exploration ». Le moteur construit une galerie tridimensionnelle avec six salles accessibles depuis un hall central. Les 17 archives utilisent le même catalogue et les mêmes dialogues que la version classique. La période 2006–2046 et la distinction fait/fiction sont conservées.

- ZQSD / WASD : marcher ; flèches gauche/droite : tourner ; flèches haut/bas : avancer/reculer.
- Glisser la vue ou activer « Capturer la souris » pour orienter la caméra ; E ou le bouton « Lire l’archive » à proximité d’un panneau.
- Plan en temps réel et menu d’accès direct aux salles ; commandes tactiles ; carnet partagé avec le site classique.
- Échap libère la souris capturée, puis permet de quitter la visite ; le bouton « Quitter la 3D » reste disponible.
- La borne d’arcade se trouve au fond de la galerie centrale. Choisissez « Borne d’arcade » dans le plan ou approchez-vous, puis appuyez sur E ou sur « Jouer ». Le jeu s’ouvre dans le musée et suspend les déplacements. Utilisez « Quitter le jeu » pour revenir à la borne.

`js/museum3d.js` contient la géométrie, le moteur WebGL natif, le rendu logiciel Canvas 2D à projection perspective de secours, les déplacements, les collisions et la connexion à `window.MemoriaUI`. `css/museum3d.css` gère les contrôles superposés. Aucune dépendance externe. Le mode classique reste disponible pour les lecteurs d’écran ou les personnes préférant éviter la navigation immersive.

## Grande Galerie

Les 17 archives ont chacune leur image documentaire. Le même fichier est utilisé dans la chronologie, le dialogue et le panneau 3D correspondant. Les scénarios du futur légendent la photo qui les illustre. L’accueil, les salles et la rotonde ont leurs propres photos.

Les sources, auteurs et licences des images figurent dans [le registre des crédits](assets/photo-credits.js) et dans « Crédits photos » en bas de l’accueil. Les copies WebP et leurs recadrages sont distribués sous les licences indiquées.

`js/architecture.js` construit la rotonde à oculus, la galerie centrale voûtée, les absides des salles et les six installations thématiques. En WebGL, `assets/surface-atlas.webp` apporte le marbre des sols, le travertin des murs, le laiton des encadrements et le grain minéral du fragment central. Le rendu Canvas 2D conserve la géométrie et les illustrations avec des surfaces plus simples.

Le fichier `assets/sculpture.glb` est le modèle source. Dans le musée, WebGL affiche une version texturée issue de ce fichier et Canvas 2D utilise une version simplifiée et colorée. Le fichier `assets/local-textures.js` fournit les textures nécessaires à WebGL lorsque le musée est ouvert directement depuis le disque.

Les six installations et la sculpture de la rotonde tournent au-dessus de trois projecteurs par socle. En WebGL, le matériau holographique est translucide et balayé par des lignes lumineuses. Le réglage « Réduire les animations » et la préférence système de mouvement réduit figent les installations. Le musée, les visuels et les animations sont fournis dans le dossier `memoria` et fonctionnent hors ligne.
