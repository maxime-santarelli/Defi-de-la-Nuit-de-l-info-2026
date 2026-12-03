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

1. Ouvrir l’accueil et expliquer le retour de 2046 et la mission de sauvegarde.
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

Toutes les archives historiques comportent une source institutionnelle. Toutes les dates futures sont des scénarios éditoriaux inventés, non des prévisions. Les illustrations générées évoquent les thèmes des salles et n’ont pas valeur de document historique. Aucune télémétrie, aucune requête API, aucune donnée personnelle demandée. La progression, les préférences et la note personnelle sont stockées dans le navigateur ; elles ne sont pas synchronisées entre appareils. Le quiz est réinitialisé au rechargement. Des mécanismes d’accessibilité sont présents mais ne constituent pas une certification RGAA/WCAG.

Sujet officiel : https://www.nuitdelinfo.com/materiel_communication/2026/sujets/LaNuitDeLInfo2026-Sujet-1-Musee-2026.pdf

## V3 — Visite immersive 3D

Depuis l’accueil, cliquer sur « Entrer dans le musée 3D », puis « Commencer l’exploration ». Le moteur construit une galerie tridimensionnelle avec six salles accessibles depuis un hall central. Les 17 archives utilisent le même catalogue et les mêmes dialogues que la version classique. La période 2006–2046 et la distinction fait/fiction sont conservées.

- ZQSD / WASD : marcher ; flèches gauche/droite : tourner ; flèches haut/bas : avancer/reculer.
- Glisser la vue ou activer « Capturer la souris » pour orienter la caméra ; E ou le bouton « Lire l’archive » à proximité d’un panneau.
- Plan en temps réel et menu d’accès direct aux salles ; commandes tactiles ; carnet partagé avec le site classique.
- Échap libère la souris capturée, puis permet de quitter la visite ; le bouton « Quitter la 3D » reste disponible.

`js/museum3d.js` contient la géométrie, le moteur WebGL natif, le rendu logiciel Canvas 2D à projection perspective de secours, les déplacements, les collisions et la connexion à `window.MemoriaUI`. `css/museum3d.css` gère les contrôles superposés. Aucune dépendance externe. Le mode classique reste disponible pour les lecteurs d’écran ou les personnes préférant éviter la navigation immersive.

## Grande Galerie

Les 17 archives ont chacune leur illustration Higgsfield. Le même fichier d’événement est utilisé dans la chronologie, le dialogue et le panneau 3D correspondant. Les panoramas des salles et les fresques de la rotonde ont leurs propres visuels. Le GIF du signal du carnet a été converti en WebP animé.

`js/architecture.js` construit la rotonde à oculus, la galerie centrale voûtée, les absides des salles et les six installations thématiques. Le moteur WebGL applique des finitions de pierre, de marbre et de métal. Le rendu Canvas 2D conserve la géométrie et les illustrations avec des surfaces plus simples.

La sculpture de la rotonde a été générée avec Tripo. Le fichier `assets/sculpture.glb` est le modèle source. Dans le musée, WebGL affiche une version texturée issue de ce fichier et Canvas 2D utilise une version simplifiée et colorée. Le fichier `assets/local-textures.js` fournit les textures nécessaires à WebGL lorsque le musée est ouvert directement depuis le disque.

Le réglage « Réduire les animations et défilements » et la préférence système de mouvement réduit figent la sculpture et le signal du carnet. Le musée, les visuels et les animations sont fournis dans le dossier `memoria` et fonctionnent hors ligne.
