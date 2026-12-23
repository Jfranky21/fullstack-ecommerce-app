// Chargé avant les tests d'intégration (option --require de mocha).
// Ces tests utilisent une VRAIE base PostgreSQL et vident ses tables avant chaque test.
require('dotenv').config({ quiet: true });

// En local, on utilise la base dédiée TEST_DATABASE_URL (définie dans .env)
// pour ne jamais effacer les données de la base de développement.
if (process.env.TEST_DATABASE_URL) {
  process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
}

process.env.JWT_SECRET = process.env.JWT_SECRET || 'integration-secret';

// Sécurité : hors CI, on refuse de lancer les tests sur une base dont le nom ne contient pas « test ».
const dbName = new URL(process.env.DATABASE_URL).pathname.slice(1);
if (!process.env.CI && !dbName.includes('test')) {
  throw new Error(
    `Tests d'intégration refusés sur la base « ${dbName} » : ils effacent toutes ses données. ` +
    'Définissez TEST_DATABASE_URL vers une base de test (ex. ecommerce_test) dans le fichier .env.'
  );
}

const fs = require('fs');
const path = require('path');
const db = require('../../db');

const schema = fs.readFileSync(path.join(__dirname, '..', '..', 'db', 'schema.sql'), 'utf8');

exports.mochaHooks = {
  // Crée les tables si elles n'existent pas (le schéma utilise CREATE TABLE IF NOT EXISTS).
  async beforeAll() {
    await db.query(schema);
  },

  // Chaque test part d'une base vide.
  async beforeEach() {
    await db.query(
      'TRUNCATE order_items, orders, cart_items, carts, products, users RESTART IDENTITY CASCADE'
    );
  }
};
