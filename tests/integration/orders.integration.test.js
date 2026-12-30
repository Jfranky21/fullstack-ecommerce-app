const { expect } = require('chai');
const { api, db, createUser, createProduct, addToCart, stockOf, count, cartItemsOf } = require('./helpers');

describe('Intégration : commandes', () => {
  let user;
  let mug;
  let tee;

  beforeEach(async () => {
    user = await createUser();
    mug = await createProduct({ name: 'Mug', price: '12.50', stock: 5 });
    tee = await createProduct({ name: 'Tee-shirt', price: '20.00', stock: 1 });
  });

  it('transforme le panier en commande : total, prix d\'achat, stock décrémenté, panier vidé', async () => {
    await addToCart(user, mug.id, 2);
    await addToCart(user, tee.id, 1);

    const res = await api().post(`/orders/${user.id}`).set(user.auth);

    expect(res.status).to.equal(201);
    expect(res.body.order).to.include({ user_id: user.id, status: 'pending', total: '45.00' });

    const items = await db.query(
      'SELECT product_id, quantity, price_at_purchase FROM order_items ORDER BY product_id'
    );
    expect(items.rows).to.deep.equal([
      { product_id: mug.id, quantity: 2, price_at_purchase: '12.50' },
      { product_id: tee.id, quantity: 1, price_at_purchase: '20.00' }
    ]);

    expect(await stockOf(mug.id)).to.equal(3);
    expect(await stockOf(tee.id)).to.equal(0);
    expect(await cartItemsOf(user.id)).to.deep.equal([]);
  });

  it("garde le prix d'achat dans la commande même si le prix du produit change ensuite", async () => {
    await addToCart(user, mug.id, 1);
    const created = await api().post(`/orders/${user.id}`).set(user.auth);

    await db.query("UPDATE products SET price = '99.00' WHERE id = $1", [mug.id]);
    const res = await api().get(`/orders/${created.body.order.id}`).set(user.auth);

    expect(res.status).to.equal(200);
    expect(res.body.order.total).to.equal('12.50');
    expect(res.body.order.items[0].price_at_purchase).to.equal('12.50');
  });

  it("refuse la commande si le stock est insuffisant et ne modifie rien en base", async () => {
    await addToCart(user, mug.id, 1);
    await addToCart(user, tee.id, 1);
    // Le stock baisse entre l'ajout au panier et la commande (ex. un autre client a acheté le dernier).
    await db.query('UPDATE products SET inventory_quantity = 0 WHERE id = $1', [tee.id]);

    const res = await api().post(`/orders/${user.id}`).set(user.auth);

    expect(res.status).to.equal(400);
    expect(res.body.message).to.equal('Not enough inventory for Tee-shirt');
    expect(await count('orders')).to.equal(0);
    expect(await stockOf(mug.id)).to.equal(5);
    expect(await stockOf(tee.id)).to.equal(0);
    expect(await cartItemsOf(user.id)).to.have.length(2);
  });

  it('refuse une commande avec un panier vide', async () => {
    await api().get(`/cart/${user.id}`).set(user.auth); // crée un panier vide

    const res = await api().post(`/orders/${user.id}`).set(user.auth);

    expect(res.status).to.equal(400);
    expect(res.body.message).to.equal('Cart is empty');
    expect(await count('orders')).to.equal(0);
  });

  it("affiche la commande dans l'historique de l'utilisateur", async () => {
    await addToCart(user, mug.id, 1);
    const created = await api().post(`/orders/${user.id}`).set(user.auth);

    const res = await api().get(`/orders/user/${user.id}`).set(user.auth);

    expect(res.status).to.equal(200);
    expect(res.body.orders.map((order) => order.id)).to.deep.equal([created.body.order.id]);
  });

  it('ne vend jamais plus que le stock quand deux clients commandent le dernier article en même temps', async () => {
    const other = await createUser('autre@test.com');
    await addToCart(user, tee.id, 1);
    await addToCart(other, tee.id, 1);

    const responses = await Promise.all([
      api().post(`/orders/${user.id}`).set(user.auth),
      api().post(`/orders/${other.id}`).set(other.auth)
    ]);
    const statuses = responses.map((res) => res.status).sort();

    // Une seule commande réussit ; l'autre est refusée (400) ou échoue (500) selon le moment exact.
    expect(statuses[0]).to.equal(201);
    expect([400, 500]).to.include(statuses[1]);
    expect(await count('orders')).to.equal(1);
    expect(await count('order_items')).to.equal(1);
    expect(await stockOf(tee.id)).to.equal(0);

    // La transaction perdante est entièrement annulée : son panier est intact.
    const loser = responses[0].status === 201 ? other : user;
    expect(await cartItemsOf(loser.id)).to.deep.equal([{ product_id: tee.id, quantity: 1 }]);
  });
});
