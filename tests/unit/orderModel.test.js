const { expect } = require('chai');
const sinon = require('sinon');
const db = require('../../db');
const orderModel = require('../../models/orderModel');

const ORDER = { id: 50, user_id: 7, status: 'pending', total: '45.00' };
const CART = { id: 10, user_id: 7 };
const ITEMS = [
  { product_id: 3, quantity: 2, name: 'Mug', price: '12.50', inventory_quantity: 5 },
  { product_id: 4, quantity: 1, name: 'Tee-shirt', price: '20.00', inventory_quantity: 1 }
];

// Faux client PostgreSQL pour la transaction de createOrderFromCart.
// Il répond selon la requête SQL reçue, ce qui évite de dépendre de l'ordre exact des appels.
const createFakeClient = ({ cart = CART, items = ITEMS, order = ORDER } = {}) => {
  const query = sinon.stub().callsFake(async (sql) => {
    if (/FROM carts/.test(sql)) return { rows: cart ? [cart] : [] };
    if (/FROM cart_items/.test(sql)) return { rows: items };
    if (/INSERT INTO orders/.test(sql)) return { rows: [order] };
    return { rows: [] };
  });

  return { query, release: sinon.spy() };
};

// Liste des requêtes SQL envoyées au client, dans l'ordre.
const sqlCalls = (client) => client.query.getCalls().map((call) => call.args[0]);

// Appels du client dont la requête correspond à la regex.
const callsMatching = (client, regex) => client.query.getCalls().filter((call) => regex.test(call.args[0]));

// Simule la base pour getOrderById, rappelée à la fin de createOrderFromCart.
const stubGetOrderById = (order = ORDER, items = []) => {
  const stub = sinon.stub(db, 'query');
  stub.onCall(0).resolves({ rows: [order] });
  stub.onCall(1).resolves({ rows: items });
  return stub;
};

describe('orderModel (unit)', () => {
  afterEach(() => sinon.restore());

  describe('getOrderById', () => {
    it('renvoie la commande avec ses articles', async () => {
      const items = [{ id: 1, product_id: 3, quantity: 2, price_at_purchase: '12.50', name: 'Mug' }];
      const stub = stubGetOrderById(ORDER, items);

      const result = await orderModel.getOrderById(50);

      expect(result).to.deep.equal({ ...ORDER, items: items });
      expect(stub.firstCall.args[1]).to.deep.equal([50]);
      expect(stub.secondCall.args[0]).to.match(/WHERE order_items\.order_id = \$1/);
      expect(stub.secondCall.args[0]).to.include('price_at_purchase');
      expect(stub.secondCall.args[1]).to.deep.equal([50]);
    });

    it("renvoie undefined sans chercher d'articles si la commande n'existe pas", async () => {
      const stub = sinon.stub(db, 'query').resolves({ rows: [] });

      const result = await orderModel.getOrderById(999);

      expect(result).to.be.undefined;
      expect(stub.calledOnce).to.be.true;
    });
  });

  describe('getAllOrders', () => {
    it('renvoie toutes les commandes triées par id', async () => {
      const orders = [{ id: 1 }, { id: 2 }];
      const stub = sinon.stub(db, 'query').resolves({ rows: orders });

      const result = await orderModel.getAllOrders();

      expect(result).to.deep.equal(orders);
      expect(stub.firstCall.args[0]).to.match(/ORDER BY id ASC/);
    });
  });

  describe('getOrdersByUserId', () => {
    it("renvoie uniquement les commandes de l'utilisateur", async () => {
      const orders = [{ id: 1, user_id: 7 }];
      const stub = sinon.stub(db, 'query').resolves({ rows: orders });

      const result = await orderModel.getOrdersByUserId(7);

      expect(result).to.deep.equal(orders);
      expect(stub.firstCall.args[0]).to.match(/WHERE user_id = \$1/);
      expect(stub.firstCall.args[1]).to.deep.equal([7]);
    });

    it("renvoie une liste vide si l'utilisateur n'a pas de commande", async () => {
      sinon.stub(db, 'query').resolves({ rows: [] });

      expect(await orderModel.getOrdersByUserId(7)).to.deep.equal([]);
    });
  });

  describe('createOrderFromCart', () => {
    it("annule et renvoie une erreur si l'utilisateur n'a pas de panier", async () => {
      const client = createFakeClient({ cart: null });
      sinon.stub(db, 'getClient').resolves(client);

      const result = await orderModel.createOrderFromCart(7);

      expect(result).to.deep.equal({ error: 'Cart not found' });
      expect(sqlCalls(client)).to.include('ROLLBACK');
      expect(callsMatching(client, /INSERT INTO orders/)).to.have.length(0);
      expect(client.release.calledOnce).to.be.true;
    });

    it('annule et renvoie une erreur si le panier est vide', async () => {
      const client = createFakeClient({ items: [] });
      sinon.stub(db, 'getClient').resolves(client);

      const result = await orderModel.createOrderFromCart(7);

      expect(result).to.deep.equal({ error: 'Cart is empty' });
      expect(sqlCalls(client)).to.include('ROLLBACK');
      expect(callsMatching(client, /INSERT INTO orders/)).to.have.length(0);
      expect(client.release.calledOnce).to.be.true;
    });

    it("annule sans toucher au stock si un produit n'a pas assez de stock", async () => {
      const items = [
        { product_id: 3, quantity: 2, name: 'Mug', price: '12.50', inventory_quantity: 5 },
        { product_id: 4, quantity: 3, name: 'Tee-shirt', price: '20.00', inventory_quantity: 2 }
      ];
      const client = createFakeClient({ items });
      sinon.stub(db, 'getClient').resolves(client);

      const result = await orderModel.createOrderFromCart(7);

      expect(result).to.deep.equal({ error: 'Not enough inventory for Tee-shirt' });
      expect(sqlCalls(client)).to.include('ROLLBACK');
      expect(sqlCalls(client)).to.not.include('COMMIT');
      expect(callsMatching(client, /INSERT INTO orders/)).to.have.length(0);
      expect(callsMatching(client, /UPDATE products/)).to.have.length(0);
      expect(client.release.calledOnce).to.be.true;
    });

    it('accepte la commande quand la quantité est exactement égale au stock', async () => {
      const items = [{ product_id: 4, quantity: 1, name: 'Tee-shirt', price: '20.00', inventory_quantity: 1 }];
      const client = createFakeClient({ items });
      sinon.stub(db, 'getClient').resolves(client);
      stubGetOrderById();

      const result = await orderModel.createOrderFromCart(7);

      expect(result).to.not.have.property('error');
      expect(sqlCalls(client)).to.include('COMMIT');
    });

    it('crée la commande « pending » avec le bon total, dans une transaction', async () => {
      const client = createFakeClient();
      sinon.stub(db, 'getClient').resolves(client);
      stubGetOrderById();

      await orderModel.createOrderFromCart(7);

      const calls = sqlCalls(client);
      expect(calls[0]).to.equal('BEGIN');
      expect(calls[calls.length - 1]).to.equal('COMMIT');
      expect(calls).to.not.include('ROLLBACK');

      // 2 × 12.50 + 1 × 20.00 = 45.00
      const insertOrder = callsMatching(client, /INSERT INTO orders/);
      expect(insertOrder).to.have.length(1);
      expect(insertOrder[0].args[1]).to.deep.equal([7, 'pending', '45.00']);
    });

    it('calcule un total à 2 décimales sans erreur d\'arrondi', async () => {
      const items = [{ product_id: 3, quantity: 3, name: 'Stylo', price: '0.10', inventory_quantity: 10 }];
      const client = createFakeClient({ items });
      sinon.stub(db, 'getClient').resolves(client);
      stubGetOrderById();

      await orderModel.createOrderFromCart(7);

      // En JavaScript, 0.1 × 3 = 0.30000000000000004 : le total doit être arrondi à '0.30'.
      expect(callsMatching(client, /INSERT INTO orders/)[0].args[1][2]).to.equal('0.30');
    });

    it("enregistre chaque article avec son prix d'achat et décrémente le stock", async () => {
      const client = createFakeClient();
      sinon.stub(db, 'getClient').resolves(client);
      stubGetOrderById();

      await orderModel.createOrderFromCart(7);

      const orderItems = callsMatching(client, /INSERT INTO order_items/).map((call) => call.args[1]);
      expect(orderItems).to.deep.equal([
        [ORDER.id, 3, 2, '12.50'],
        [ORDER.id, 4, 1, '20.00']
      ]);

      const stockUpdates = callsMatching(client, /UPDATE products/);
      expect(stockUpdates[0].args[0]).to.match(/inventory_quantity = inventory_quantity - \$1/);
      expect(stockUpdates.map((call) => call.args[1])).to.deep.equal([
        [2, 3],
        [1, 4]
      ]);
    });

    it('vide le panier une fois la commande créée', async () => {
      const client = createFakeClient();
      sinon.stub(db, 'getClient').resolves(client);
      stubGetOrderById();

      await orderModel.createOrderFromCart(7);

      const clearCart = callsMatching(client, /DELETE FROM cart_items/);
      expect(clearCart).to.have.length(1);
      expect(clearCart[0].args[1]).to.deep.equal([CART.id]);
    });

    it('renvoie la commande complète et libère la connexion', async () => {
      const orderItems = [{ id: 1, product_id: 3, quantity: 2, price_at_purchase: '12.50' }];
      const client = createFakeClient();
      sinon.stub(db, 'getClient').resolves(client);
      const dbStub = stubGetOrderById(ORDER, orderItems);

      const result = await orderModel.createOrderFromCart(7);

      expect(result).to.deep.equal({ ...ORDER, items: orderItems });
      expect(dbStub.firstCall.args[1]).to.deep.equal([ORDER.id]);
      expect(client.release.calledOnce).to.be.true;
    });

    it("annule la transaction, libère la connexion et propage l'erreur si une requête échoue", async () => {
      const dbError = new Error('violation de contrainte');
      const client = createFakeClient();
      client.query.withArgs(sinon.match(/INSERT INTO order_items/)).rejects(dbError);
      sinon.stub(db, 'getClient').resolves(client);

      let caught;
      try {
        await orderModel.createOrderFromCart(7);
      } catch (err) {
        caught = err;
      }

      expect(caught).to.equal(dbError);
      expect(sqlCalls(client)).to.include('ROLLBACK');
      expect(sqlCalls(client)).to.not.include('COMMIT');
      expect(client.release.calledOnce).to.be.true;
    });
  });

  describe('updateOrderStatus', () => {
    it('met à jour le statut avec les paramètres dans le bon ordre', async () => {
      const updated = { ...ORDER, status: 'paid' };
      const stub = sinon.stub(db, 'query').resolves({ rows: [updated] });

      const result = await orderModel.updateOrderStatus(50, 'paid');

      expect(result).to.deep.equal(updated);
      expect(stub.firstCall.args[0]).to.match(/SET status = \$1/);
      expect(stub.firstCall.args[1]).to.deep.equal(['paid', 50]);
    });

    it("renvoie undefined si la commande n'existe pas", async () => {
      sinon.stub(db, 'query').resolves({ rows: [] });

      expect(await orderModel.updateOrderStatus(999, 'paid')).to.be.undefined;
    });
  });

  describe('deleteOrder', () => {
    it('supprime la commande et renvoie son contenu avant suppression', async () => {
      const items = [{ id: 1, product_id: 3 }];
      const stub = stubGetOrderById(ORDER, items);
      stub.onCall(2).resolves({ rows: [] });

      const result = await orderModel.deleteOrder(50);

      expect(result).to.deep.equal({ ...ORDER, items: items });
      expect(stub.thirdCall.args[0]).to.match(/DELETE FROM orders/);
      expect(stub.thirdCall.args[1]).to.deep.equal([50]);
    });

    it("renvoie undefined sans rien supprimer si la commande n'existe pas", async () => {
      const stub = sinon.stub(db, 'query').resolves({ rows: [] });

      const result = await orderModel.deleteOrder(999);

      expect(result).to.be.undefined;
      expect(stub.getCalls().some((call) => /DELETE/.test(call.args[0]))).to.be.false;
    });
  });
});
