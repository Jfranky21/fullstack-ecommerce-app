# Métriques de test

Relevé du 29/12/2026, sur `main` (commit 714d931). À mettre à jour au gel des tests, avant la soutenance.
Tableau de bord : https://jfranky21.github.io/fullstack-ecommerce-app/

## Synthèse

| Métrique | Départ (tag `baseline`) | 29/12/2026 |
| --- | --- | --- |
| Tests écrits par l'équipe | 0 | 195 |
| Taux de réussite | sans objet | 100 % |
| Couverture de lignes, tests unitaires seuls | 0 % | 45,63 % |
| Couverture de lignes, tests unitaires + API + intégration | 0 % | 81,42 % |
| Durée du pipeline | pas de pipeline | environ 1 min sans tests UI, 4 min 30 s avec |
| Défauts trouvés | 0 | 17 |

Les 40 tests smoke fournis avec l'application (`test/smoke.test.js`) tournent aussi dans le pipeline, mais ils ne comptent pas dans notre travail. Le tableau de bord affiche donc 40 tests de plus que ce relevé.

## Tests par niveau

| Niveau | Nombre | Outils | Base de données |
| --- | --- | --- | --- |
| Unitaires | 85 | Mocha, Chai, Sinon | simulée |
| API | 86 | Supertest, Sinon | simulée |
| Intégration | 24 | Supertest | vraie base PostgreSQL |
| UI | 2, dans la PR #30 (non comptés dans les 195) | Playwright | vraie base PostgreSQL |

## Couverture du backend

Mesurée avec c8 sur `models`, `middleware`, `routes`, `services` et `db` (1 674 lignes). Le frontend n'est pas mesuré.

| Tests lancés | Lignes | Branches | Fonctions |
| --- | --- | --- | --- |
| Unitaires | 45,63 % | 96,66 % | 62,50 % |
| Intégration | 60,69 % | 61,48 % | 62,50 % |
| Unitaires + API + intégration | 81,42 % | 86,69 % | 77,08 % |

- **Bien couvert :** les modèles, le middleware d'authentification et la recherche de produits (T3) sont à 100 % des lignes.
- **Peu couvert :** `oauth.routes.js` (13,88 %) et `payments.routes.js` (64,91 %), qui dépendent de Google et de Stripe.
- **Lecture du chiffre unitaire :** 45,63 % s'explique par les routes, que les tests unitaires couvrent peu. Elles sont testées par les tests d'API et d'intégration.
- **Limite des branches :** c8 ne compte que les branches des fonctions exécutées. Le total change donc d'une ligne à l'autre, et ces pourcentages ne se comparent pas directement entre eux.

## Défauts trouvés

Chaque défaut a une Issue sur GitHub, avec un label de gravité. 

| Gravité | Nombre | Issues |
| --- | --- | --- |
| Critique | 3 | #13, #14, #15 |
| Élevée | 3 | #16, #17, #18 |
| Moyenne | 6 | #19, #20, #21, #22, #28, #35 |
| Faible | 5 | #23, #24, #25, #26, #27 |
| **Total** | **17** | |

Les 6 défauts critiques et élevés viennent presque tous de la même cause : l'API vérifie que l'utilisateur est connecté, mais pas qu'il a le droit de faire l'action. La feature T1 (rôle administrateur) traite #17, et la feature T2 (stock dans le panier) traite #18.

## Durée du pipeline

| Version du pipeline | Durée totale |
| --- | --- |
| 1 job, tests d'origine (14/12) | 39 s |
| 5 jobs, avec couverture (15/12) | 1 min 3 s |
| 5 jobs, avec tests UI (23/12, exécution #47) | 4 min 30 s |

Le job UI prend 3 min 28 s à lui seul. Les 2 tests UI ne durent que quelques secondes : le temps part surtout dans la préparation, notamment l'installation du navigateur. Piste d'amélioration : garder le navigateur en cache.

## Stabilité

Le pipeline a tourné 7 fois sur le même code de `main` entre le 23/12 et le 29/12, dont 6 exécutions planifiées. Les 211 tests ont réussi à chaque fois : aucun test instable observé.

L'exécution planifiée à 3 h (heure de Paris) a démarré en pratique entre 9 h et 10 h environ, car GitHub ne garantit pas l'heure exacte.

## À compléter

- **Cas manuels automatisés en unitaire (objectif : 70 %)** : non mesurable tant que les cas manuels ne sont pas écrits.
- **Défauts corrigés** : à relever après T1 et T2.
- **Tests UI et BDD** : à compter quand ils seront fusionnés.
