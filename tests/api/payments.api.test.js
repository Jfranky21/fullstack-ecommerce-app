const { expect } = require('chai');
const sinon = require('sinon');
const Stripe = require('stripe');
const cartModel = require('../../models/cartModel');
const orderModel = require('../../models/orderModel');
const { api, authHeader } = require('./helpers');

const WEBHOOK_SECRET = 'whsec_test_secret';

// Sauvegarde et restaure les variables Stripe pour que les tests
// ne dépendent jamais d'un fichier .env local.
const STRIPE_VARS = ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET'];
let savedEnv;

const saveStripeEnv = () => {
  savedEnv = {};
  STRIPE_VARS.forEach((name) => {
    savedEnv[name] = process.env[name];
    delete process.env[name];
  });
};

const restoreStripeEnv = () => {
  STRIPE_VARS.forEach((name) => {
    if (savedEnv[name] === undefined) delete process.env[name];
    else process.env[name] = savedEnv[name];
  });
};

// Envoie un évènement Stripe signé avec le secret du webhook, comme le ferait Stripe.
const sendSignedEvent = (event) => {
  const payload = JSON.stringify(event);
  const signature = new Stripe('sk_test_signature_only').webhooks.generateTestHeaderString({
    payload: payload,
    secret: WEBHOOK_SECRET
  });

  return api()
    .post('/payments/webhook')
    .set('Content-Type', 'application/json')
    .set('Stripe-Signature', signature)
    .send(payload);
};

const checkoutCompleted = (session) => ({
  id: 'evt_test',
  type: 'checkout.session.completed',
  data: { object: { id: 'cs_test', payment_status: 'paid', metadata: { userId: '7' }, ...session } }
});

describe('API /payments', () => {
  beforeEach(saveStripeEnv);
  afterEach(() => {
    restoreStripeEnv();
    sinon.restore();
  });

  describe('POST /payments/checkout-session/:userId', () => {
    it('renvoie 401 sans jeton', async () => {
      const res = await api().post('/payments/checkout-session/7');

      expect(res.status).to.equal(401);
    });

    it("renvoie 400 si l'id utilisateur n'est pas un entier", async () => {
      const res = await api().post('/payments/checkout-session/abc').set(authHeader());

      expect(res.status).to.equal(400);
    });

    it("renvoie 403 pour payer le panier d'un autre utilisateur", async () => {
      const res = await api().post('/payments/checkout-session/8').set(authHeader());

      expect(res.status).to.equal(403);
    });

    it("renvoie 503 si Stripe n'est pas configuré", async () => {
      const res = await api().post('/payments/checkout-session/7').set(authHeader());

      expect(res.status).to.equal(503);
      expect(res.body.message).to.equal('Stripe is not configured');
    });

    it('renvoie 400 si le panier est vide, sans appeler Stripe', async () => {
      process.env.STRIPE_SECRET_KEY = 'sk_test_fake';
      sinon.stub(cartModel, 'getCartByUserId').resolves({ cart: { id: 10 }, items: [] });

      const res = await api().post('/payments/checkout-session/7').set(authHeader());

      expect(res.status).to.equal(400);
      expect(res.body.message).to.equal('Cart is empty');
    });

    it('renvoie 400 si un produit du panier a un prix invalide', async () => {
      process.env.STRIPE_SECRET_KEY = 'sk_test_fake';
      sinon.stub(cartModel, 'getCartByUserId').resolves({
        cart: { id: 10 },
        items: [{ name: 'Mug', price: '0.00', quantity: 1 }]
      });

      const res = await api().post('/payments/checkout-session/7').set(authHeader());

      expect(res.status).to.equal(400);
      expect(res.body.message).to.equal('Cart contains an invalid product price');
    });
  });

  describe('POST /payments/webhook', () => {
    it("renvoie 503 si le secret du webhook n'est pas configuré", async () => {
      const res = await api().post('/payments/webhook').set('Content-Type', 'application/json').send('{}');

      expect(res.status).to.equal(503);
    });

    it('renvoie 400 sans signature Stripe', async () => {
      process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;

      const res = await api().post('/payments/webhook').set('Content-Type', 'application/json').send('{}');

      expect(res.status).to.equal(400);
      expect(res.body.message).to.equal('Stripe signature required');
    });

    it('renvoie 400 avec une fausse signature, sans créer de commande', async () => {
      process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;
      const createOrder = sinon.stub(orderModel, 'createOrderFromCart');

      const res = await api()
        .post('/payments/webhook')
        .set('Content-Type', 'application/json')
        .set('Stripe-Signature', 't=123,v1=fausse')
        .send(JSON.stringify(checkoutCompleted()));

      expect(res.status).to.equal(400);
      expect(res.body.message).to.equal('Invalid Stripe webhook signature');
      expect(createOrder.called).to.be.false;
    });

    it('renvoie 200 et ignore un autre type d\'évènement', async () => {
      process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;
      const createOrder = sinon.stub(orderModel, 'createOrderFromCart');

      const res = await sendSignedEvent({ id: 'evt_test', type: 'payment_intent.created', data: { object: {} } });

      expect(res.status).to.equal(200);
      expect(res.body.type).to.equal('payment_intent.created');
      expect(createOrder.called).to.be.false;
    });

    it('crée la commande et la passe en « paid » quand le paiement est confirmé', async () => {
      process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;
      const order = { id: 50, user_id: 7, status: 'pending' };
      const createOrder = sinon.stub(orderModel, 'createOrderFromCart').resolves(order);
      const updateStatus = sinon.stub(orderModel, 'updateOrderStatus').resolves({ ...order, status: 'paid' });

      const res = await sendSignedEvent(checkoutCompleted());

      expect(res.status).to.equal(200);
      expect(res.body.message).to.equal('Checkout session fulfilled');
      expect(res.body.order.status).to.equal('paid');
      expect(createOrder.firstCall.args[0]).to.equal(7);
      expect(updateStatus.firstCall.args).to.deep.equal([50, 'paid']);
    });

    it("ne crée pas de commande si le paiement n'est pas terminé", async () => {
      process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;
      const createOrder = sinon.stub(orderModel, 'createOrderFromCart');

      const res = await sendSignedEvent(checkoutCompleted({ payment_status: 'unpaid' }));

      expect(res.status).to.equal(200);
      expect(res.body.message).to.equal('Checkout session payment is not complete');
      expect(createOrder.called).to.be.false;
    });

    it("renvoie 400 si la session ne contient pas d'utilisateur", async () => {
      process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;
      const createOrder = sinon.stub(orderModel, 'createOrderFromCart');

      const res = await sendSignedEvent(checkoutCompleted({ metadata: {} }));

      expect(res.status).to.equal(400);
      expect(createOrder.called).to.be.false;
    });

    it("renvoie 200 sans repasser la commande si l'évènement a déjà été traité (panier vide)", async () => {
      process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;
      sinon.stub(orderModel, 'createOrderFromCart').resolves({ error: 'Cart is empty' });
      const updateStatus = sinon.stub(orderModel, 'updateOrderStatus');

      const res = await sendSignedEvent(checkoutCompleted());

      expect(res.status).to.equal(200);
      expect(res.body.message).to.equal('Checkout session already processed or cart is empty');
      expect(updateStatus.called).to.be.false;
    });
  });
});
