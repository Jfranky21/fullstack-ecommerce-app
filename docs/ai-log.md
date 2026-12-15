# Journal d'utilisation de l'IA

Chaque membre ajoute une ligne à chaque fois qu'il utilise une IA pour le projet.
La part IA est une estimation de ce qui a été produit par l'IA dans le livrable concerné.

| Date | Auteur | Outil | Demande | Livrable ou fichier | Part IA | Ce que l'équipe a vérifié ou modifié |
| --- | --- | --- | --- | --- | --- | --- |
| 07/12/2026 | JFKT | Claude (Anthropic) | Guider le lancement de l'appli en local (Docker, PostgreSQL avec SSL, .env) | Environnement local | 60 % | Commandes exécutées par Frank ; port de la base changé (55432) après des conflits sur son Mac |
| 14/12/2026 | JFKT | Claude (Anthropic) | Écrire le premier pipeline GitHub Actions | .github/workflows/ci.yml (v1) | 100 % | Relu, poussé et exécuté par Frank (vert en 39 s) ; PR #1 relue par l'équipe |
| 14/12/2026 | JFKT | Claude (Anthropic) | Découper le pipeline en 5 étapes et écrire deux scripts d'aide | ci.yml (v2), .github/scripts/*.sh | 100 % | Vérifié avec actionlint, exécuté par Frank (5 jobs verts) ; PR #2 |
| 14/12/2026 | JFKT | Claude (Anthropic) | Indiquer les réglages de la protection de main et des labels de gravité | Ruleset « Protection main », 4 labels | 40 % | Configuration faite par Frank dans GitHub ; check requis changé pour « 5. Rapport » |
