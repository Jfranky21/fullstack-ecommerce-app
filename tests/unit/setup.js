// Chargé avant les tests unitaires (option --require de mocha).
// db/index.js lève une erreur au chargement si DATABASE_URL est absente :
// on fournit une URL factice. Le pool pg ne se connecte qu'à la première
// requête, et les tests unitaires remplacent db.query par un stub Sinon.
process.env.DATABASE_URL = process.env.DATABASE_URL || 'postgres://fake:fake@localhost:5432/fake';
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';
