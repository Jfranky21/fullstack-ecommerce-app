// Outils partagés par les tests d'intégration : aucun stub, tout passe par
// l'application Express et la vraie base PostgreSQL.
const supertest = require('supertest');
const app = require('../../app');
const db = require('../../db');

const api = () => supertest(app);

// Inscrit puis connecte un utilisateur via l'API. Renvoie son id et l'en-tête Authorization.
const createUser = async (email = 'evan@test.com', password = 'secret123') => {
  const register = await api().post('/auth/register').send({ email, password });
  const login = await api().post('/auth/login').send({ email, password });

  return {
    id: register.body.user.id,
    token: login.body.token,
    auth: { Authorization: `Bearer ${login.body.token}` }
  };
};

// Insère un produit directement en base.
const createProduct = async ({ name = 'Mug', price = '12.50', stock = 5 } = {}) => {
  const result = await db.query(
    `INSERT INTO products (name, description, price, inventory_quantity)
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [name, `${name} de test`, price, stock]
  );

  return result.rows[0];
};

const addToCart = (user, productId, quantity) =>
  api().post(`/cart/${user.id}/items`).set(user.auth).send({ productId, quantity });

const stockOf = async (productId) => {
  const result = await db.query('SELECT inventory_quantity FROM products WHERE id = $1', [productId]);
  return result.rows[0].inventory_quantity;
};

const count = async (table) => {
  const result = await db.query(`SELECT COUNT(*)::int AS n FROM ${table}`);
  return result.rows[0].n;
};

const cartItemsOf = async (userId) => {
  const result = await db.query(
    `SELECT cart_items.product_id, cart_items.quantity
     FROM cart_items
     JOIN carts ON carts.id = cart_items.cart_id
     WHERE carts.user_id = $1
     ORDER BY cart_items.product_id`,
    [userId]
  );
  return result.rows;
};

module.exports = { api, db, createUser, createProduct, addToCart, stockOf, count, cartItemsOf };
