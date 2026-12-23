const { expect } = require('chai');
const { api, db, createUser, createProduct, addToCart } = require('./helpers');

describe('Intégration : produits', () => {
  let user;

  beforeEach(async () => {
    user = await createUser();
  });

  it('enregistre un produit créé via l\'API', async () => {
    const res = await api()
      .post('/products')
      .set(user.auth)
      .send({ name: 'Mug', description: 'Mug en céramique', price: '12.50', inventoryQuantity: 5 });

    expect(res.status).to.equal(201);

    const { rows } = await db.query('SELECT name, description, price, inventory_quantity FROM products');
    expect(rows).to.deep.equal([
      { name: 'Mug', description: 'Mug en céramique', price: '12.50', inventory_quantity: 5 }
    ]);
  });

  it('liste les produits dans l\'ordre de création, sans être connecté', async () => {
    await createProduct({ name: 'Mug' });
    await createProduct({ name: 'Tee-shirt' });

    const res = await api().get('/products');

    expect(res.status).to.equal(200);
    expect(res.body.products.map((product) => product.name)).to.deep.equal(['Mug', 'Tee-shirt']);
  });

  it('ne modifie que les champs envoyés', async () => {
    const mug = await createProduct({ name: 'Mug', price: '12.50', stock: 5 });

    const res = await api().put(`/products/${mug.id}`).set(user.auth).send({ price: '15.00' });

    expect(res.status).to.equal(200);
    const { rows } = await db.query('SELECT name, price, inventory_quantity FROM products WHERE id = $1', [mug.id]);
    expect(rows[0]).to.deep.equal({ name: 'Mug', price: '15.00', inventory_quantity: 5 });
  });

  it('supprime un produit qui n\'a jamais été commandé', async () => {
    const mug = await createProduct();

    const res = await api().delete(`/products/${mug.id}`).set(user.auth);

    expect(res.status).to.equal(200);
    const { rows } = await db.query('SELECT id FROM products WHERE id = $1', [mug.id]);
    expect(rows).to.have.length(0);
  });

  it('ne supprime pas un produit déjà commandé : l\'historique des commandes reste intact', async () => {
    const mug = await createProduct();
    await addToCart(user, mug.id, 1);
    await api().post(`/orders/${user.id}`).set(user.auth);

    const res = await api().delete(`/products/${mug.id}`).set(user.auth);

    expect(res.status).to.not.equal(200);
    const product = await db.query('SELECT id FROM products WHERE id = $1', [mug.id]);
    expect(product.rows).to.have.length(1);
    const orderItems = await db.query('SELECT product_id FROM order_items');
    expect(orderItems.rows).to.deep.equal([{ product_id: mug.id }]);
  });
});
