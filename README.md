# MÉMORIA — Grande Galerie et Data Detective

MÉMORIA est un musée interactif de la Nuit de l’Info 2026. Data Detective, le défi de BGH Experts & Conseils, explique et vérifie le nombre d’archives affichées.

## Lancer le musée complet

Depuis la racine du dépôt, avec Python 3.9 ou plus récent :

```sh
python data-detective/server.py
```

Ouvrir [http://127.0.0.1:8080](http://127.0.0.1:8080). Le serveur écoute en local et utilise la bibliothèque standard de Python.

- Dans la chronologie, choisir les filtres puis cliquer sur **Vérifier ce résultat**. Data Detective reçoit les lignes effectivement affichées, y compris si aucun résultat ne correspond.
- Dans le musée 3D, **Vérifier les archives** est accessible sous le plan. Il vérifie la salle actuelle ou le catalogue complet depuis le hall.
- Le module détaille le calcul, simule des anomalies, estime les corrections et journalise les décisions motivées. Les simulations et les décisions portent sur une copie de travail des archives.
- La [démo autonome de Data Detective](http://127.0.0.1:8080/detective/) permet de charger le catalogue de démonstration.

Pour la visite sans serveur, ouvrir `memoria/index.html`. Elle comprend la rotonde, les six galeries et les 17 illustrations individuelles. Les vérifications Data Detective nécessitent le serveur local.

Le journal SQLite et sa clé de signature sont créés au démarrage dans `data-detective/private/`. Conserver ces deux fichiers ensemble pour garder le journal local.

## Tests

```sh
node --test memoria/tests/core.test.js
cd data-detective
python -m unittest discover -s tests
```

Consulter le [guide du musée](memoria/README.md) pour les commandes, les modes de rendu et les assets.
