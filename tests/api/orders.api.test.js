const { expect } = require('chai');
const sinon = require('sinon');
const orderModel = require('../../models/orderModel');
const { api, authHeader } = require('./helpers');

// L'utilisateur connecté a l'id 7 (voir helpers.js).
const ORDER = { id: 50, user_id: 7, status: 'pending', total: '45.00', items: [] };

describe('API /orders', () => {
  afterEach(() => sinon.restore());

  describe('POST /orders/:userId', () => {
    it('renvoie 401 sans jeton', async () => {
      const res = await api().post('/orders/7');

      expect(res.status).to.equal(401);
    });

    it("renvoie 403 pour commander à la place d'un autre utilisateur", async () => {
      const createOrder = sinon.stub(orderModel, 'createOrderFromCart');

      const res = await api().post('/orders/8').set(authHeader());

      expect(res.status).to.equal(403);
      expect(createOrder.called).to.be.false;
    });

    it('renvoie 400 avec le message du modèle si la commande est refusée (ex. stock insuffisant)', async () => {
      sinon.stub(orderModel, 'createOrderFromCart').resolves({ error: 'Not enough inventory for Mug' });

      const res = await api().post('/orders/7').set(authHeader());

      expect(res.status).to.equal(400);
      expect(res.body.message).to.equal('Not enough inventory for Mug');
    });

    it('renvoie 201 et la commande créée', async () => {
      const createOrder = sinon.stub(orderModel, 'createOrderFromCart').resolves(ORDER);

      const res = await api().post('/orders/7').set(authHeader());

      expect(res.status).to.equal(201);
      expect(res.body.order).to.deep.equal(ORDER);
      expect(createOrder.firstCall.args[0]).to.equal(7);
    });

    it('renvoie 500 si la base de données échoue', async () => {
      sinon.stub(orderModel, 'createOrderFromCart').rejects(new Error('connexion perdue'));

      const res = await api().post('/orders/7').set(authHeader());

      expect(res.status).to.equal(500);
      expect(res.body.message).to.equal('Unable to create order');
    });
  });

  describe('GET /orders/user/:userId', () => {
    it("renvoie 200 et les commandes de l'utilisateur", async () => {
      sinon.stub(orderModel, 'getOrdersByUserId').resolves([ORDER]);

      const res = await api().get('/orders/user/7').set(authHeader());

      expect(res.status).to.equal(200);
      expect(res.body.orders).to.deep.equal([ORDER]);
    });

    it("renvoie 403 pour l'historique d'un autre utilisateur", async () => {
      const getOrders = sinon.stub(orderModel, 'getOrdersByUserId');

      const res = await api().get('/orders/user/8').set(authHeader());

      expect(res.status).to.equal(403);
      expect(getOrders.called).to.be.false;
    });
  });

  describe('GET /orders', () => {
    it('renvoie 401 sans jeton', async () => {
      const res = await api().get('/orders');

      expect(res.status).to.equal(401);
    });
  });

  describe('GET /orders/:id', () => {
    it('renvoie 200 et la commande', async () => {
      sinon.stub(orderModel, 'getOrderById').resolves(ORDER);

      const res = await api().get('/orders/50').set(authHeader());

      expect(res.status).to.equal(200);
      expect(res.body.order).to.deep.equal(ORDER);
    });

    it("renvoie 404 si la commande n'existe pas", async () => {
      sinon.stub(orderModel, 'getOrderById').resolves(undefined);

      const res = await api().get('/orders/999').set(authHeader());

      expect(res.status).to.equal(404);
      expect(res.body.message).to.equal('Order not found');
    });
  });

  describe('PUT /orders/:id', () => {
    it('renvoie 400 si le statut est absent', async () => {
      const res = await api().put('/orders/50').set(authHeader()).send({});

      expect(res.status).to.equal(400);
      expect(res.body.message).to.equal('Status is required');
    });

    it("renvoie 404 si la commande n'existe pas", async () => {
      sinon.stub(orderModel, 'updateOrderStatus').resolves(undefined);

      const res = await api().put('/orders/999').set(authHeader()).send({ status: 'shipped' });

      expect(res.status).to.equal(404);
    });

    it('renvoie 200 et la commande mise à jour', async () => {
      const updated = { ...ORDER, status: 'shipped' };
      const updateStatus = sinon.stub(orderModel, 'updateOrderStatus').resolves(updated);

      const res = await api().put('/orders/50').set(authHeader()).send({ status: 'shipped' });

      expect(res.status).to.equal(200);
      expect(res.body.order).to.deep.equal(updated);
      expect(updateStatus.firstCall.args).to.deep.equal([50, 'shipped']);
    });
  });

  describe('DELETE /orders/:id', () => {
    it('renvoie 401 sans jeton', async () => {
      const res = await api().delete('/orders/50');

      expect(res.status).to.equal(401);
    });

    it("renvoie 404 si la commande n'existe pas", async () => {
      sinon.stub(orderModel, 'deleteOrder').resolves(undefined);

      const res = await api().delete('/orders/999').set(authHeader());

      expect(res.status).to.equal(404);
    });

    it('renvoie 200 et la commande supprimée', async () => {
      sinon.stub(orderModel, 'deleteOrder').resolves(ORDER);

      const res = await api().delete('/orders/50').set(authHeader());

      expect(res.status).to.equal(200);
      expect(res.body.order).to.deep.equal(ORDER);
    });
  });
});
