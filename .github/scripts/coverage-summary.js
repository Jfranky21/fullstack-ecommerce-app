// Écrit le résumé de couverture (coverage/coverage-summary.json, produit par c8)
// dans la page de l'exécution GitHub Actions.
const fs = require('fs');

const file = 'coverage/coverage-summary.json';
const out = process.env.GITHUB_STEP_SUMMARY;
const t = JSON.parse(fs.readFileSync(file, 'utf8')).total;

const ligne = (nom, m) => `| ${nom} | ${m.pct} % | ${m.covered} / ${m.total} |`;
const texte = [
  '## Couverture des tests unitaires',
  '',
  '| Mesure | Couverture | Couvert / total |',
  '| --- | --- | --- |',
  ligne('Lignes', t.lines),
  ligne('Branches', t.branches),
  ligne('Fonctions', t.functions),
  ligne('Instructions', t.statements),
  '',
  'Rapport détaillé : artefact « couverture-unitaire » de cette exécution.',
  ''
].join('\n');

console.log(texte);
if (out) fs.appendFileSync(out, texte + '\n');
