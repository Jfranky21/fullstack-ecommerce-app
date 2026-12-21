// Outils partagés par les tests d'API.
// Les tests envoient de vraies requêtes HTTP à l'application Express (Supertest),
// mais les modèles sont remplacés par des stubs Sinon : aucune base de données n'est utilisée.
const supertest = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../../app');

const USER = { id: 7, username: 'evan@example.com', email: 'evan@example.com' };

// Jeton JWT valide, signé avec le même secret que l'application.
const tokenFor = (user = USER) => jwt.sign(user, process.env.JWT_SECRET, { expiresIn: '1h' });

// En-tête Authorization prêt à l'emploi : .set(authHeader())
const authHeader = (user = USER) => ({ Authorization: `Bearer ${tokenFor(user)}` });

const api = () => supertest(app);

module.exports = { api, authHeader, tokenFor, USER };
