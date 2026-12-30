# Plan de déploiement CI/CD

**Auteur :** Joseph Frank KAMGANG TAKAM (JFKT)
**Fichier du pipeline :** `.github/workflows/ci.yml`
**Tableau de bord :** https://jfranky21.github.io/fullstack-ecommerce-app/

## Objectif

L'application d'origine n'avait aucun pipeline : ses tests se lançaient à la main. Nous avons mis en place une intégration continue avec GitHub Actions pour que chaque modification soit testée automatiquement avant d'arriver sur `main`.

Le pipeline couvre l'intégration continue et la publication du tableau de bord des tests. Il ne déploie pas l'application elle-même : le site en ligne appartient à l'auteur du projet d'origine.

## Déclenchement

| Déclencheur | Quand | Utilité |
| --- | --- | --- |
| `push` | À chaque push, sur toutes les branches | Vérifier une modification tout de suite |
| `schedule` | Chaque nuit, programmé à 2 h UTC (3 h à Paris en hiver) | Vérifier que `main` reste stable |
| `workflow_dispatch` | Bouton « Run workflow » dans l'onglet Actions | Lancer le pipeline à la demande, par exemple en démo |

GitHub ne garantit pas l'heure des exécutions planifiées : les nôtres démarrent en pratique entre 9 h et 10 h environ.

## Les 5 étapes

```mermaid
flowchart LR
  A[1. Build] --> B[2. Tests unitaires]
  A --> C[3. Tests d'intégration]
  A --> D[4. Tests UI et API]
  B --> E[5. Rapport]
  C --> E
  D --> E
```

| Étape | Ce qu'elle fait | Base de données |
| --- | --- | --- |
| 1. Build | Installe les dépendances et construit le frontend | non |
| 2. Tests unitaires | Lance les tests unitaires et mesure la couverture avec c8 | simulée |
| 3. Tests d'intégration | Lance les 40 tests d'origine, puis nos tests d'intégration | PostgreSQL |
| 4. Tests UI et API | Lance les tests d'API (Supertest), puis les tests UI (Playwright) | PostgreSQL |
| 5. Rapport | Résume les résultats et publie le tableau de bord | non |

Si le build échoue, les étapes 2, 3 et 4 ne démarrent pas. Sinon, elles tournent en parallèle pour gagner du temps. L'étape 5 tourne toujours, même après un échec, et devient rouge si une autre étape a échoué.

## Règles de fusion

La branche `main` est protégée. Une pull request ne peut être fusionnée que si :

- un autre membre de l'équipe l'a approuvée ;
- l'étape « 5. Rapport » est verte, donc si toutes les autres étapes ont réussi.

Il est aussi impossible de supprimer `main` ou d'en réécrire l'historique.

## Résultats et rapports

- **Résumé de l'exécution :** le résultat de chaque étape et la couverture s'affichent directement dans GitHub.
- **Tableau de bord Allure :** il regroupe tous les tests, avec le taux de réussite, les durées et l'historique. Il est publié sur GitHub Pages à chaque exécution sur `main`.
- **Fichiers téléchargeables :** le rapport de couverture et le tableau de bord sont gardés 30 jours. Les captures et les traces des tests UI en échec sont gardées 7 jours.

## Choix techniques

| Problème rencontré | Solution |
| --- | --- |
| L'application exige une connexion SSL à la base. Avec un PostgreSQL classique, 31 des 40 tests d'origine échouaient. | Démarrer PostgreSQL dans Docker avec SSL activé (`start-postgres.sh`), sans modifier le code de l'application |
| Les membres de l'équipe n'ont pas écrit leurs tests au même moment. | Un script lance chaque niveau de test seulement s'il existe (`run-if-defined.sh`), pour ne bloquer personne |
| Les tests UI ont besoin de l'API et du frontend en même temps. | Playwright lance l'application en mode production, où l'API sert aussi le frontend |
| Stripe et Google demandent de vraies clés. | Aucune vraie clé dans le pipeline, seulement des valeurs de test |

## Limites et améliorations possibles

- **Durée :** le pipeline est passé d'environ 1 min à 4 min 30 s avec les tests UI, surtout à cause de la préparation du navigateur. Le garder en cache réduirait ce temps.
- **Couverture :** le pipeline n'affiche que la couverture des tests unitaires. Une mesure regroupant tous les niveaux serait plus représentative (voir `docs/metriques.md`).
- **Seuil de qualité :** le pipeline n'échoue pas si la couverture baisse. Un seuil minimum pourrait être ajouté.
- **Sécurité :** `npm ci` signalait 14 vulnérabilités dans les dépendances d'origine le 7/12/2026. Nous avons gardé la version de départ figée, mais une vérification automatique serait utile sur un vrai projet.
