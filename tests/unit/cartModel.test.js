const { expect } = require('chai');
const sinon = require('sinon');
const db = require('../../db');
const cartModel = require('../../models/cartModel');

// Chaque fonction du modèle commence par récupérer (ou créer) le panier de
// l'utilisateur : le 1er appel à db.query est donc toujours la recherche du
// panier. On le simule ici avec un panier existant (id 10 pour l'utilisateur 7).
const CART = { id: 10, user_id: 7 };

const stubWithExistingCart = () => {
  const stub = sinon.stub(db, 'query');
  stub.onCall(0).resolves({ rows: [CART] });
  return stub;
};

describe('cartModel (unit)', () => {
  afterEach(() => sinon.restore());

  describe('getOrCreateCartByUserId', () => {
    it("renvoie le panier existant sans en créer un nouveau", async () => {
      const stub = stubWithExistingCart();

      const result = await cartModel.getOrCreateCartByUserId(7);

      expect(result).to.deep.equal(CART);
      expect(stub.calledOnce).to.be.true;
      expect(stub.firstCall.args[0]).to.match(/FROM carts\s+WHERE user_id = \$1/);
      expect(stub.firstCall.args[1]).to.deep.equal([7]);
    });

    it("crée un panier si l'utilisateur n'en a pas encore", async () => {
      const newCart = { id: 11, user_id: 8 };
      const stub = sinon.stub(db, 'query');
      stub.onCall(0).resolves({ rows: [] });
      stub.onCall(1).resolves({ rows: [newCart] });

      const result = await cartModel.getOrCreateCartByUserId(8);

      expect(result).to.deep.equal(newCart);
      expect(stub.calledTwice).to.be.true;
      expect(stub.secondCall.args[0]).to.match(/INSERT INTO carts/);
      expect(stub.secondCall.args[1]).to.deep.equal([8]);
    });

    it("propage l'erreur de la base sans tenter de créer de panier", async () => {
      const dbError = new Error('connexion perdue');
      const stub = sinon.stub(db, 'query').rejects(dbError);

      let caught;
      try {
        await cartModel.getOrCreateCartByUserId(7);
      } catch (err) {
        caught = err;
      }

      expect(caught).to.equal(dbError);
      expect(stub.calledOnce).to.be.true;
    });
  });

  describe('getCartByUserId', () => {
    it('renvoie le panier et ses articles', async () => {
      const items = [
        { id: 1, product_id: 3, quantity: 2, name: 'Mug', price: '12.00', inventory_quantity: 5 },
        { id: 2, product_id: 4, quantity: 1, name: 'Tee-shirt', price: '20.00', inventory_quantity: 0 }
      ];
      const stub = stubWithExistingCart();
      stub.onCall(1).resolves({ rows: items });

      const result = await cartModel.getCartByUserId(7);

      expect(result).to.deep.equal({ cart: CART, items: items });
      expect(stub.secondCall.args[1]).to.deep.equal([CART.id]);
    });

    it('lit les articles du panier de cet utilisateur, avec le stock de chaque produit', async () => {
      const stub = stubWithExistingCart();
      stub.onCall(1).resolves({ rows: [] });

      await cartModel.getCartByUserId(7);

      const sql = stub.secondCall.args[0];
      expect(sql).to.match(/WHERE cart_items\.cart_id = \$1/);
      expect(sql).to.include('products.inventory_quantity');
      expect(sql).to.match(/ORDER BY cart_items\.id ASC/);
    });

    it('renvoie une liste vide pour un panier vide', async () => {
      const stub = stubWithExistingCart();
      stub.onCall(1).resolves({ rows: [] });

      const result = await cartModel.getCartByUserId(7);

      expect(result.items).to.deep.equal([]);
    });

    it("crée le panier s'il n'existe pas puis lit ses articles", async () => {
      const newCart = { id: 11, user_id: 8 };
      const stub = sinon.stub(db, 'query');
      stub.onCall(0).resolves({ rows: [] });
      stub.onCall(1).resolves({ rows: [newCart] });
      stub.onCall(2).resolves({ rows: [] });

      const result = await cartModel.getCartByUserId(8);

      expect(result).to.deep.equal({ cart: newCart, items: [] });
      expect(stub.callCount).to.equal(3);
      expect(stub.thirdCall.args[1]).to.deep.equal([newCart.id]);
    });
  });

  describe('addItemToCart', () => {
    it("ajoute l'article au panier de l'utilisateur avec les paramètres dans le bon ordre", async () => {
      const item = { id: 1, cart_id: 10, product_id: 3, quantity: 2 };
      const stub = stubWithExistingCart();
      stub.onCall(1).resolves({ rows: [item] });

      const result = await cartModel.addItemToCart({ userId: 7, productId: 3, quantity: 2 });

      expect(result).to.deep.equal(item);
      expect(stub.secondCall.args[0]).to.match(/INSERT INTO cart_items/);
      expect(stub.secondCall.args[1]).to.deep.equal([CART.id, 3, 2]);
    });

    it('additionne les quantités si le produit est déjà dans le panier', async () => {
      const stub = stubWithExistingCart();
      stub.onCall(1).resolves({ rows: [{ id: 1, quantity: 5 }] });

      await cartModel.addItemToCart({ userId: 7, productId: 3, quantity: 2 });

      const sql = stub.secondCall.args[0];
      expect(sql).to.match(/ON CONFLICT \(cart_id, product_id\)/);
      expect(sql).to.match(/quantity = cart_items\.quantity \+ EXCLUDED\.quantity/);
    });
  });

  describe('updateCartItem', () => {
    it("remplace la quantité de l'article, paramètres dans le bon ordre", async () => {
      const item = { id: 1, cart_id: 10, product_id: 3, quantity: 4 };
      const stub = stubWithExistingCart();
      stub.onCall(1).resolves({ rows: [item] });

      const result = await cartModel.updateCartItem({ userId: 7, productId: 3, quantity: 4 });

      expect(result).to.deep.equal(item);
      expect(stub.secondCall.args[0]).to.match(/SET quantity = \$1/);
      expect(stub.secondCall.args[0]).to.match(/WHERE cart_id = \$2 AND product_id = \$3/);
      expect(stub.secondCall.args[1]).to.deep.equal([4, CART.id, 3]);
    });

    it("renvoie undefined si le produit n'est pas dans le panier", async () => {
      const stub = stubWithExistingCart();
      stub.onCall(1).resolves({ rows: [] });

      expect(await cartModel.updateCartItem({ userId: 7, productId: 99, quantity: 1 })).to.be.undefined;
    });
  });

  describe('removeCartItem', () => {
    it("retire l'article du panier de l'utilisateur et renvoie la ligne supprimée", async () => {
      const item = { id: 1, cart_id: 10, product_id: 3, quantity: 2 };
      const stub = stubWithExistingCart();
      stub.onCall(1).resolves({ rows: [item] });

      const result = await cartModel.removeCartItem({ userId: 7, productId: 3 });

      expect(result).to.deep.equal(item);
      expect(stub.secondCall.args[0]).to.match(/DELETE FROM cart_items\s+WHERE cart_id = \$1 AND product_id = \$2/);
      expect(stub.secondCall.args[1]).to.deep.equal([CART.id, 3]);
    });

    it("renvoie undefined si le produit n'est pas dans le panier", async () => {
      const stub = stubWithExistingCart();
      stub.onCall(1).resolves({ rows: [] });

      expect(await cartModel.removeCartItem({ userId: 7, productId: 99 })).to.be.undefined;
    });
  });

  describe('clearCart', () => {
    it('vide le panier de l\'utilisateur et renvoie tous les articles supprimés', async () => {
      const removed = [{ id: 1, product_id: 3 }, { id: 2, product_id: 4 }];
      const stub = stubWithExistingCart();
      stub.onCall(1).resolves({ rows: removed });

      const result = await cartModel.clearCart(7);

      expect(result).to.deep.equal(removed);
      expect(stub.secondCall.args[0]).to.match(/DELETE FROM cart_items\s+WHERE cart_id = \$1\s+RETURNING/);
      expect(stub.secondCall.args[1]).to.deep.equal([CART.id]);
    });

    it('renvoie une liste vide si le panier était déjà vide', async () => {
      const stub = stubWithExistingCart();
      stub.onCall(1).resolves({ rows: [] });

      expect(await cartModel.clearCart(7)).to.deep.equal([]);
    });
  });
});
