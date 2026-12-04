# MÉMORIA — Musée des possibles

Nuit de l’Info 2026 · Musée des réussites de l’humanité

## Démarrage

Pour la visite avec Data Detective, suivre le [guide de démarrage du projet](../README.md).

Ouvrir `index.html` dans un navigateur moderne ou, depuis ce dossier, le servir avec Python.

```powershell
py -m http.server 8000
```

Sous Linux ou macOS, utiliser `python3 -m http.server 8000`. Ouvrir [le musée en local](http://localhost:8000/). Le catalogue et la visite 3D fonctionnent hors ligne. Les sources historiques et la borne d’arcade utilisent des liens publics. Le navigateur peut restreindre le stockage local en mode fichier ou en navigation privée.

## Démonstration au jury (2 minutes)

1. Depuis l’accueil, ouvrir le premier souvenir et retrouver sa page dans le journal.
2. Choisir la salle « Les intelligences » ; montrer AlphaFold et la passerelle des langues, en distinguant fait et fiction.
3. Ouvrir une archive, présenter sa source ou sa mention de fiction, montrer sa nouvelle page dans le journal.
4. Utiliser la chronologie et les filtres pour ne voir que les faits documentés.
5. Lancer le quiz, puis montrer les préférences d’accessibilité et l’idée pour 2046.

## Organisation

| Pour modifier | Fichier |
| --- | --- |
| Salles, archives et questions | [data.js](js/data.js) |
| Recherche, progression, score et validation du stockage | [core.js](js/core.js) |
| Site classique, journal, quiz et préférences | [app.js](js/app.js), [style.css](css/style.css) |
| Accès à la 3D, dialogues et retour au site | [museum3d.js](js/museum3d.js) |
| Clavier, glisser de souris et commandes tactiles | [museum-controls.js](js/museum-controls.js) |
| Caméra, collisions, accès directs et cibles | [museum-navigation.js](js/museum-navigation.js) |
| Plan en direct | [museum-map.js](js/museum-map.js) |
| Forme des pièces et placement des expositions | [architecture.js](js/architecture.js) |
| Géométrie, socles et projections | [museum-scene.js](js/museum-scene.js) |
| Photos, peintures des cartels et textures | [museum-textures.js](js/museum-textures.js) |
| Rendu WebGL et matériaux | [museum-renderer.js](js/museum-renderer.js), [museum-shaders.js](js/museum-shaders.js) |
| Rendu de secours Canvas 2D | [museum-canvas.js](js/museum-canvas.js) |
| Fenêtre du jeu et restitution du contrôle à la visite | [arcade.js](js/arcade.js) |

Depuis ce dossier, lancer les tests du catalogue et de la progression avec Node.js 18 ou une version ultérieure.

```sh
node --test tests/core.test.js
```

## Commandes de visite

Depuis l’accueil, cliquer sur **Entrer dans le musée 3D**, puis **Commencer l’exploration**. Les archives utilisent le même catalogue, les mêmes dialogues et le même journal que le site classique.

- **ZQSD** ou **WASD** pour marcher. Les flèches horizontales tournent la caméra. Les flèches verticales avancent et reculent.
- Glisser sur la vue pour regarder autour de soi ou activer **Capturer la souris**. Appuyer sur **E** devant une archive pour la lire.
- Sur téléphone, glisser sur la vue et utiliser les commandes affichées. Le plan permet d’accéder directement aux salles.
- **Échap** libère la souris capturée, puis ferme la visite. Le bouton **Quitter la 3D** reste accessible.
- Devant la borne, **E** ou **Jouer** ouvre Relais polaire avec Tux et suspend la visite. **Quitter le jeu** vous ramène à la borne.

## Données et stockage

Les fiches distinguent les sources historiques et les projections pour le futur. La progression, les préférences et la note personnelle sont stockées dans le navigateur. Les vérifications Data Detective utilisent le journal décrit dans [le dépôt du défi](https://github.com/maxime-santarelli/Data-Detective-from-BGH-Experts-Conseils).

[Lire le sujet national de la Nuit de l’Info 2026](https://www.nuitdelinfo.com/materiel_communication/2026/sujets/LaNuitDeLInfo2026-Sujet-1-Musee-2026.pdf)

## Grande Galerie

Les 17 archives ont chacune leur image documentaire. Le même fichier est utilisé dans la chronologie, le dialogue et le panneau 3D correspondant. Les scénarios du futur légendent la photo qui les illustre. L’accueil, les salles et la rotonde ont leurs propres photos.

Les sources, auteurs et licences des images figurent dans [le registre des crédits](assets/photo-credits.js) et dans « Crédits photos » en bas de l’accueil. Les copies WebP et leurs recadrages sont distribués sous les licences indiquées.

`js/architecture.js` construit la rotonde à oculus, la galerie centrale voûtée, les absides des salles et les six installations thématiques. En WebGL, `assets/surface-atlas.webp` apporte le marbre des sols, le travertin des murs, le laiton des encadrements et le grain minéral du fragment central. Le rendu Canvas 2D conserve la géométrie et les illustrations avec des surfaces plus simples.

Le fichier `assets/sculpture.glb` est le modèle source. Dans le musée, WebGL affiche une version texturée issue de ce fichier et Canvas 2D utilise une version simplifiée et colorée. Le fichier `assets/local-textures.js` fournit les textures nécessaires à WebGL lorsque le musée est ouvert directement depuis le disque.

Les six installations et la sculpture de la rotonde tournent au-dessus de trois projecteurs par socle. En WebGL, le matériau holographique est translucide et balayé par des lignes lumineuses. Le réglage « Réduire les animations » et la préférence système de mouvement réduit figent les installations. Le musée, les visuels et les animations sont fournis dans le dossier `memoria` et fonctionnent hors ligne.
