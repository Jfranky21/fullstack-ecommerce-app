const { expect } = require('chai');
const sinon = require('sinon');
const cartModel = require('../../models/cartModel');
const productModel = require('../../models/productModel');
const { api, authHeader } = require('./helpers');

// L'utilisateur connecté a l'id 7 (voir helpers.js).
const ITEM = { id: 1, cart_id: 10, product_id: 3, quantity: 2 };

describe('API /cart', () => {
  afterEach(() => sinon.restore());

  describe('GET /cart/:userId', () => {
    it('renvoie 401 sans jeton', async () => {
      const res = await api().get('/cart/7');

      expect(res.status).to.equal(401);
    });

    it("renvoie 403 pour le panier d'un autre utilisateur, sans le lire", async () => {
      const getCart = sinon.stub(cartModel, 'getCartByUserId');

      const res = await api().get('/cart/8').set(authHeader());

      expect(res.status).to.equal(403);
      expect(getCart.called).to.be.false;
    });

    it("renvoie 400 si l'id utilisateur n'est pas un entier", async () => {
      const res = await api().get('/cart/abc').set(authHeader());

      expect(res.status).to.equal(400);
    });

    it('renvoie 200 avec le panier et ses articles', async () => {
      const cart = { cart: { id: 10, user_id: 7 }, items: [ITEM] };
      sinon.stub(cartModel, 'getCartByUserId').resolves(cart);

      const res = await api().get('/cart/7').set(authHeader());

      expect(res.status).to.equal(200);
      expect(res.body).to.deep.equal(cart);
    });
  });

  describe('POST /cart/:userId/items', () => {
    it('renvoie 400 si productId est absent', async () => {
      const res = await api().post('/cart/7/items').set(authHeader()).send({ quantity: 1 });

      expect(res.status).to.equal(400);
      expect(res.body.message).to.equal('ProductId and quantity are required');
    });

    it('renvoie 400 si la quantité vaut 0', async () => {
      const res = await api().post('/cart/7/items').set(authHeader()).send({ productId: 3, quantity: 0 });

      expect(res.status).to.equal(400);
    });

    it('renvoie 400 si la quantité est négative', async () => {
      const res = await api().post('/cart/7/items').set(authHeader()).send({ productId: 3, quantity: -2 });

      expect(res.status).to.equal(400);
      expect(res.body.message).to.equal('Quantity must be greater than zero');
    });

    it("renvoie 404 si le produit n'existe pas, sans rien ajouter", async () => {
      sinon.stub(productModel, 'getProductById').resolves(undefined);
      const addItem = sinon.stub(cartModel, 'addItemToCart');

      const res = await api().post('/cart/7/items').set(authHeader()).send({ productId: 999, quantity: 1 });

      expect(res.status).to.equal(404);
      expect(addItem.called).to.be.false;
    });

    it("renvoie 403 pour le panier d'un autre utilisateur", async () => {
      const addItem = sinon.stub(cartModel, 'addItemToCart');

      const res = await api().post('/cart/8/items').set(authHeader()).send({ productId: 3, quantity: 1 });

      expect(res.status).to.equal(403);
      expect(addItem.called).to.be.false;
    });

    it("renvoie 201 et ajoute l'article", async () => {
      sinon.stub(productModel, 'getProductById').resolves({ id: 3, inventory_quantity: 5 });
      sinon.stub(cartModel, 'getCartByUserId').resolves({ cart: { id: 10 }, items: [] });
      const addItem = sinon.stub(cartModel, 'addItemToCart').resolves(ITEM);

      const res = await api().post('/cart/7/items').set(authHeader()).send({ productId: 3, quantity: 2 });

      expect(res.status).to.equal(201);
      expect(res.body.item).to.deep.equal(ITEM);
      expect(addItem.firstCall.args[0]).to.deep.equal({ userId: 7, productId: 3, quantity: 2 });
    });
  });

  describe('PUT /cart/:userId/items/:productId', () => {
    it('renvoie 400 si la quantité est absente', async () => {
      const res = await api().put('/cart/7/items/3').set(authHeader()).send({});

      expect(res.status).to.equal(400);
      expect(res.body.message).to.equal('Quantity is required');
    });

    it('renvoie 400 si la quantité est négative', async () => {
      const res = await api().put('/cart/7/items/3').set(authHeader()).send({ quantity: -1 });

      expect(res.status).to.equal(400);
    });

    it("renvoie 404 si l'article n'est pas dans le panier", async () => {
      sinon.stub(productModel, 'getProductById').resolves({ id: 99, name: 'Stylo', inventory_quantity: 10 });
      sinon.stub(cartModel, 'updateCartItem').resolves(undefined);

      const res = await api().put('/cart/7/items/99').set(authHeader()).send({ quantity: 1 });

      expect(res.status).to.equal(404);
      expect(res.body.message).to.equal('Cart item not found');
    });

    it("renvoie 404 si le produit n'existe pas, sans modifier le panier", async () => {
      sinon.stub(productModel, 'getProductById').resolves(undefined);
      const updateItem = sinon.stub(cartModel, 'updateCartItem');

      const res = await api().put('/cart/7/items/999').set(authHeader()).send({ quantity: 1 });

      expect(res.status).to.equal(404);
      expect(res.body.message).to.equal('Product not found');
      expect(updateItem.called).to.be.false;
    });

    it('renvoie 200 et la nouvelle quantité', async () => {
      const updated = { ...ITEM, quantity: 4 };
      sinon.stub(productModel, 'getProductById').resolves({ id: 3, name: 'Mug', inventory_quantity: 5 });
      const updateItem = sinon.stub(cartModel, 'updateCartItem').resolves(updated);

      const res = await api().put('/cart/7/items/3').set(authHeader()).send({ quantity: 4 });

      expect(res.status).to.equal(200);
      expect(res.body.item).to.deep.equal(updated);
      expect(updateItem.firstCall.args[0]).to.deep.equal({ userId: 7, productId: 3, quantity: 4 });
    });
  });

  describe('DELETE /cart/:userId/items/:productId', () => {
    it("renvoie 404 si l'article n'est pas dans le panier", async () => {
      sinon.stub(cartModel, 'removeCartItem').resolves(undefined);

      const res = await api().delete('/cart/7/items/99').set(authHeader());

      expect(res.status).to.equal(404);
    });

    it("renvoie 200 et l'article retiré", async () => {
      const removeItem = sinon.stub(cartModel, 'removeCartItem').resolves(ITEM);

      const res = await api().delete('/cart/7/items/3').set(authHeader());

      expect(res.status).to.equal(200);
      expect(res.body.item).to.deep.equal(ITEM);
      expect(removeItem.firstCall.args[0]).to.deep.equal({ userId: 7, productId: 3 });
    });
  });

  describe('DELETE /cart/:userId', () => {
    it('renvoie 200 et les articles retirés', async () => {
      sinon.stub(cartModel, 'clearCart').resolves([ITEM]);

      const res = await api().delete('/cart/7').set(authHeader());

      expect(res.status).to.equal(200);
      expect(res.body.items).to.deep.equal([ITEM]);
    });

    it("renvoie 403 pour le panier d'un autre utilisateur, sans le vider", async () => {
      const clearCart = sinon.stub(cartModel, 'clearCart');

      const res = await api().delete('/cart/8').set(authHeader());

      expect(res.status).to.equal(403);
      expect(clearCart.called).to.be.false;
    });
  });

  describe("T2 : stock lors de l'ajout (POST /cart/:userId/items)", () => {
    it("renvoie 409 si la quantité demandée dépasse le stock, sans rien ajouter", async () => {
      sinon.stub(productModel, 'getProductById').resolves({ id: 3, name: 'Mug', inventory_quantity: 2 });
      sinon.stub(cartModel, 'getCartByUserId').resolves({ cart: { id: 10 }, items: [] });
      const addItem = sinon.stub(cartModel, 'addItemToCart');

      const res = await api().post('/cart/7/items').set(authHeader()).send({ productId: 3, quantity: 50 });

      expect(res.status).to.equal(409);
      expect(res.body.message).to.equal('Not enough inventory for Mug');
      expect(addItem.called).to.be.false;
    });

    it('renvoie 409 si la quantité, ajoutée à celle déjà dans le panier, dépasse le stock', async () => {
      sinon.stub(productModel, 'getProductById').resolves({ id: 3, name: 'Mug', inventory_quantity: 3 });
      sinon.stub(cartModel, 'getCartByUserId').resolves({
        cart: { id: 10 },
        items: [{ product_id: 3, quantity: 2 }]
      });
      const addItem = sinon.stub(cartModel, 'addItemToCart');

      const res = await api().post('/cart/7/items').set(authHeader()).send({ productId: 3, quantity: 2 });

      expect(res.status).to.equal(409);
      expect(addItem.called).to.be.false;
    });

    it('accepte un ajout qui, cumulé avec le panier, reste dans le stock', async () => {
      sinon.stub(productModel, 'getProductById').resolves({ id: 3, name: 'Mug', inventory_quantity: 3 });
      sinon.stub(cartModel, 'getCartByUserId').resolves({
        cart: { id: 10 },
        items: [{ product_id: 3, quantity: 1 }]
      });
      const addItem = sinon.stub(cartModel, 'addItemToCart').resolves({ id: 1, product_id: 3, quantity: 3 });

      const res = await api().post('/cart/7/items').set(authHeader()).send({ productId: 3, quantity: 2 });

      expect(res.status).to.equal(201);
      expect(addItem.calledOnce).to.be.true;
    });
  });

  describe('T2 : stock lors de la modification (PUT /cart/:userId/items/:productId)', () => {
    it('renvoie 409 si la nouvelle quantité dépasse le stock, sans modifier le panier', async () => {
      sinon.stub(productModel, 'getProductById').resolves({ id: 3, name: 'Mug', inventory_quantity: 2 });
      const updateItem = sinon.stub(cartModel, 'updateCartItem');

      const res = await api().put('/cart/7/items/3').set(authHeader()).send({ quantity: 5 });

      expect(res.status).to.equal(409);
      expect(res.body.message).to.equal('Not enough inventory for Mug');
      expect(updateItem.called).to.be.false;
    });

    it('accepte une nouvelle quantité égale au stock', async () => {
      sinon.stub(productModel, 'getProductById').resolves({ id: 3, name: 'Mug', inventory_quantity: 4 });
      sinon.stub(cartModel, 'updateCartItem').resolves({ ...ITEM, quantity: 4 });

      const res = await api().put('/cart/7/items/3').set(authHeader()).send({ quantity: 4 });

      expect(res.status).to.equal(200);
    });

    it("remplace la quantité : elle ne s'ajoute pas à celle déjà dans le panier", async () => {
      // 2 dans le panier, nouvelle quantité 3, stock de 3 : la quantité finale est 3, donc acceptée.
      sinon.stub(productModel, 'getProductById').resolves({ id: 3, name: 'Mug', inventory_quantity: 3 });
      sinon.stub(cartModel, 'getCartByUserId').resolves({ cart: { id: 10 }, items: [{ product_id: 3, quantity: 2 }] });
      sinon.stub(cartModel, 'updateCartItem').resolves({ ...ITEM, quantity: 3 });

      const res = await api().put('/cart/7/items/3').set(authHeader()).send({ quantity: 3 });

      expect(res.status).to.equal(200);
    });
  });
});
