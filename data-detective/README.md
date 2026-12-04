# Data Detective

Défi de BGH Experts & Conseils pour la Nuit de l’Info 2026. Data Detective explique le compteur d’archives de [MÉMORIA](https://github.com/maxime-santarelli/Defi-de-la-Nuit-de-l-info-2026), simule une incohérence et conserve le choix motivé du visiteur.

- [Ouvrir Data Detective seul](https://mastr00.github.io/nuit-info-2026-pages/data-detective/)
- [Ouvrir les archives de MÉMORIA](https://maxime-santarelli.github.io/Defi-de-la-Nuit-de-l-info-2026/memoria/#chronologie)

## Rejouer le cas depuis le musée

1. Dans **Archives**, sélectionner **Au-delà du ciel** et cliquer sur **Vérifier le compteur**. Les quatre lignes du catalogue expliquent le résultat **4 archives sur 17**.
2. Cliquer sur **Rejouer le cas**, puis **Simuler un doublon**. Les lignes 1 et 5 ont les mêmes champs. La copie contient **5 archives** et l’estimation après suppression du doublon est de **4**.
3. Cliquer sur **Examiner l’anomalie**, saisir le motif, puis **Accepter la correction** ou **Laisser à vérifier**. Le journal conserve la décision, le motif et les compteurs. Une acceptation ramène la copie à 4. Une mise en attente la laisse à 5.

**Restaurer le résultat initial** permet de rejouer le cas. La version autonome part du catalogue de démonstration complet, de **17 à 18**, avec un retour estimé à **17**.

## Preuves en trois captures

**1. Résultat et sources.** Les quatre lignes du catalogue filtré expliquent le compteur.

![Source du résultat de quatre archives](../docs/captures/data-detective.webp)

**2. Incohérence et estimation.** La duplication du boson de Higgs ajoute une ligne. Retirer cette ligne ramènerait le compteur à quatre.

![Les trois valeurs 4, 5 et 4 avec les numéros des lignes identiques](../docs/captures/data-detective-doublon.webp)

**3. Décision enregistrée.** Le journal montre le motif de l’acceptation et les valeurs observées avant et après.

![Correction acceptée et compteur passé de cinq à quatre](../docs/captures/data-detective-decision.webp)

## Données et modes d’exécution

Les cinq champs contrôlés sont l’identifiant, le titre, l’année, la salle et le type. Le compteur compte les lignes retenues par les filtres. Un doublon exact répète les cinq champs. Un identifiant partagé par des lignes différentes exige une vérification de la source.

Dans le musée en ligne, l’API Data Detective calcule et vérifie le résultat côté serveur. Les choix motivés sont enregistrés dans PostgreSQL et l’API contrôle la signature de chaque entrée du journal. Le navigateur conserve un identifiant de session pour retrouver le journal.

La démo autonome sur GitHub Pages utilise le même moteur de règles dans le navigateur, avec un journal local. Le serveur Python reste disponible pour une exécution locale avec un journal SQLite signé. Dans tous les cas, les simulations s’effectuent sur une copie du résultat.

Le dossier `data-detective/hosted/` contient le code de l’API Supabase et le schéma isolé du journal.

## Organisation du code

- `static/engine.js` applique les règles de contrôle. `static/workflow.js` calcule les transitions de l’instantané et les décisions. Le navigateur et l’API hébergée les partagent.
- `static/ui.js` organise les opérations et les appels au serveur. `static/report-view.js` présente le calcul et les anomalies. `static/journal-view.js` affiche le journal et ses filtres.
- `public_files.py` donne la liste des fichiers d’interface servis en local et empaquetés pour GitHub Pages.

Ce dépôt est la source du module. Le dépôt MÉMORIA contient une copie embarquée. Après une modification, utilisez `scripts/sync-detective.py` depuis le clone du musée.

Lancer le serveur local depuis la racine du dépôt avec Python 3.9 ou une version ultérieure.

```sh
python data-detective/server.py
```

Ouvrir [Data Detective en local](http://127.0.0.1:8080/detective/). Le journal et sa clé sont créés dans `data-detective/private/`.

## Construire la version Pages

Depuis la racine, fournir un nouveau dossier de sortie.

```sh
python data-detective/build_pages.py detective ../data-detective-pages
```

Le dossier obtenu est la version statique à publier depuis la racine de la branche `gh-pages`. Le dépôt source et cette version peuvent être vérifiés avec les commandes suivantes.

```sh
node --test data-detective/tests/engine.test.js
cd data-detective
python -m unittest discover -s tests
```
