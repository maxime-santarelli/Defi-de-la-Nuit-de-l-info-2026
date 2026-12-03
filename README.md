# MÉMORIA — Musée des possibles

Vous revenez de 2046 avec des souvenirs qui s’effacent. Explorez six salles, retrouvez 17 archives entre faits documentés et futurs imaginés, puis préservez leurs fragments dans votre carnet.

Projet de la Nuit de l’Info 2026 qui intègre **Data Detective**, le défi de BGH Experts & Conseils consacré à la vérification des données.

![Accueil de MÉMORIA avec le premier souvenir à préserver et l’accès à la visite 3D](docs/captures/accueil.webp)

Photo de l’accueil par David Monniaux. [Source](https://commons.wikimedia.org/wiki/File:Arts_et_Metiers_church_Foucault_pendulum_dsc03957.jpg) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)

## Visiter le musée

[Ouvrir MÉMORIA en ligne](https://maxime-santarelli.github.io/Defi-de-la-Nuit-de-l-info-2026/)

### Lancer la version locale

Depuis la racine du dépôt, avec Python 3.9 ou plus récent, lancer le serveur local puis ouvrir [MÉMORIA](http://127.0.0.1:8080/).

```sh
python data-detective/server.py
```

Le serveur utilise la bibliothèque standard de Python. Pour une visite hors ligne, ouvrir directement `memoria/index.html`. Data Detective utilise le serveur local.

Pour reconstruire la version GitHub Pages dans un dossier vide, lancer `python data-detective/build_pages.py museum ../memoria-pages`. Le site statique se publie depuis la racine de la branche `gh-pages`.

## Explorer la visite 3D

Depuis l’accueil, cliquer sur **Entrer dans le musée 3D**. Le plan donne accès aux six salles. Utiliser **ZQSD** ou **WASD** pour marcher, les flèches pour tourner et **E** pour ouvrir une archive à proximité. Sur écran tactile, les commandes s’affichent à l’écran.

Chaque salle a sa sculpture holographique animée, ses projecteurs et ses photos documentaires. Le réglage **Réduire les animations** fige les sculptures.

Au fond de la galerie centrale, **E** ou **Jouer** ouvre la borne d’arcade. Le plan propose aussi un accès direct à la borne. Les commandes de la visite sont suspendues pendant le jeu. **Quitter le jeu** permet de reprendre la visite devant la borne.

![Salle La planète avec un hologramme rotatif, trois projecteurs et deux archives illustrées](docs/captures/visite-3d.webp)

Photos des archives par Abby Hall (U.S. EPA) et NOAA/NDBC, dans le domaine public. [Noue à Seattle](https://19january2017snapshot.epa.gov/G3/green-street-practices_.html) · [Bouée océanographique](https://commons.wikimedia.org/wiki/File:NOAA-NDBC-discus-buoy.jpg)

## Data Detective

Depuis **Archives**, **Vérifier le compteur** envoie les lignes filtrées au serveur Data Detective. Les décisions et leurs motifs sont consultables dans le journal signé. Le parcours du jury et la version autonome sont documentés dans le [dépôt Data Detective](https://github.com/maxime-santarelli/Data-Detective-from-BGH-Experts-Conseils).

## Tests

Depuis la racine du dépôt, avec Node.js 18+ et Python.

```sh
node --test memoria/tests/core.test.js
node --test data-detective/tests/engine.test.js
cd data-detective
python -m unittest discover -s tests
```

Le [guide du musée](memoria/README.md) détaille les modes de rendu et les commandes. Le [registre des crédits](memoria/assets/photo-credits.js) indique la source, l’auteur et la licence de chaque photo.
