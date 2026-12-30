const { expect } = require('chai');
const { api, db, createUser, createProduct, addToCart, count, cartItemsOf } = require('./helpers');

describe('Intégration : panier', () => {
  let user;
  let mug;

  beforeEach(async () => {
    user = await createUser();
    mug = await createProduct({ name: 'Mug', price: '12.50', stock: 5 });
  });

  it("crée le panier en base au premier ajout et enregistre l'article", async () => {
    const res = await addToCart(user, mug.id, 2);

    expect(res.status).to.equal(201);
    expect(await count('carts')).to.equal(1);
    expect(await cartItemsOf(user.id)).to.deep.equal([{ product_id: mug.id, quantity: 2 }]);
  });

  it('additionne les quantités quand on ajoute deux fois le même produit', async () => {
    await addToCart(user, mug.id, 2);
    await addToCart(user, mug.id, 3);

    expect(await cartItemsOf(user.id)).to.deep.equal([{ product_id: mug.id, quantity: 5 }]);
  });

  it('renvoie le contenu du panier avec le nom, le prix et le stock des produits', async () => {
    await addToCart(user, mug.id, 2);

    const res = await api().get(`/cart/${user.id}`).set(user.auth);

    expect(res.status).to.equal(200);
    expect(res.body.items).to.have.length(1);
    expect(res.body.items[0]).to.include({
      product_id: mug.id,
      quantity: 2,
      name: 'Mug',
      price: '12.50',
      inventory_quantity: 5
    });
  });

  it('modifie la quantité puis retire un article', async () => {
    await addToCart(user, mug.id, 2);

    const update = await api().put(`/cart/${user.id}/items/${mug.id}`).set(user.auth).send({ quantity: 4 });
    expect(update.status).to.equal(200);
    expect(await cartItemsOf(user.id)).to.deep.equal([{ product_id: mug.id, quantity: 4 }]);

    const remove = await api().delete(`/cart/${user.id}/items/${mug.id}`).set(user.auth);
    expect(remove.status).to.equal(200);
    expect(await cartItemsOf(user.id)).to.deep.equal([]);
  });

  it('vide tout le panier', async () => {
    const tee = await createProduct({ name: 'Tee-shirt', price: '20.00', stock: 3 });
    await addToCart(user, mug.id, 1);
    await addToCart(user, tee.id, 1);

    const res = await api().delete(`/cart/${user.id}`).set(user.auth);

    expect(res.status).to.equal(200);
    expect(res.body.items).to.have.length(2);
    expect(await cartItemsOf(user.id)).to.deep.equal([]);
  });

  it("ne modifie pas le panier d'un autre utilisateur", async () => {
    const other = await createUser('autre@test.com');
    await addToCart(other, mug.id, 1);

    const res = await api().delete(`/cart/${other.id}`).set(user.auth);

    expect(res.status).to.equal(403);
    expect(await cartItemsOf(other.id)).to.deep.equal([{ product_id: mug.id, quantity: 1 }]);
  });

  it("supprime le panier et ses articles quand le compte de l'utilisateur est supprimé (cascade)", async () => {
    await addToCart(user, mug.id, 2);

    const res = await api().delete(`/users/${user.id}`).set(user.auth);

    expect(res.status).to.equal(200);
    expect(await count('carts')).to.equal(0);
    expect(await count('cart_items')).to.equal(0);
    const product = await db.query('SELECT id FROM products WHERE id = $1', [mug.id]);
    expect(product.rows).to.have.length(1);
  });

  it('T2 : refuse d\'ajouter au panier plus que le stock disponible', async () => {
    const res = await addToCart(user, mug.id, 6); // stock de 5

    expect(res.status).to.equal(409);
    expect(res.body.message).to.equal('Not enough inventory for Mug');
    expect(await cartItemsOf(user.id)).to.deep.equal([]);
  });

  it('T2 : refuse un deuxième ajout qui ferait dépasser le stock', async () => {
    await addToCart(user, mug.id, 3);

    const res = await addToCart(user, mug.id, 3); // 3 + 3 = 6, stock de 5

    expect(res.status).to.equal(409);
    expect(await cartItemsOf(user.id)).to.deep.equal([{ product_id: mug.id, quantity: 3 }]);
  });

  it('T2 : refuse de modifier la quantité au-dessus du stock', async () => {
    await addToCart(user, mug.id, 2);

    const res = await api().put(`/cart/${user.id}/items/${mug.id}`).set(user.auth).send({ quantity: 6 }); // stock de 5

    expect(res.status).to.equal(409);
    expect(await cartItemsOf(user.id)).to.deep.equal([{ product_id: mug.id, quantity: 2 }]);
  });
});
