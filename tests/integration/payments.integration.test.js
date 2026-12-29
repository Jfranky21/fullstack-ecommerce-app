const { expect } = require('chai');
const Stripe = require('stripe');
const { api, createUser, createProduct, addToCart, stockOf, count, cartItemsOf, db } = require('./helpers');

const WEBHOOK_SECRET = 'whsec_integration_secret';

// Envoie un évènement « paiement confirmé » signé comme le ferait Stripe.
const sendPaidCheckout = (userId) => {
  const payload = JSON.stringify({
    id: 'evt_test',
    type: 'checkout.session.completed',
    data: { object: { id: 'cs_test', payment_status: 'paid', metadata: { userId: String(userId) } } }
  });
  const signature = new Stripe('sk_test_signature_only').webhooks.generateTestHeaderString({
    payload,
    secret: WEBHOOK_SECRET
  });

  return api()
    .post('/payments/webhook')
    .set('Content-Type', 'application/json')
    .set('Stripe-Signature', signature)
    .send(payload);
};

describe('Intégration : webhook de paiement Stripe', () => {
  let savedSecret;
  let user;
  let mug;

  beforeEach(async () => {
    savedSecret = process.env.STRIPE_WEBHOOK_SECRET;
    process.env.STRIPE_WEBHOOK_SECRET = WEBHOOK_SECRET;
    user = await createUser();
    mug = await createProduct({ name: 'Mug', price: '12.50', stock: 5 });
  });

  afterEach(() => {
    if (savedSecret === undefined) delete process.env.STRIPE_WEBHOOK_SECRET;
    else process.env.STRIPE_WEBHOOK_SECRET = savedSecret;
  });

  it('crée une commande payée à partir du panier quand Stripe confirme le paiement', async () => {
    await addToCart(user, mug.id, 2);

    const res = await sendPaidCheckout(user.id);

    expect(res.status).to.equal(200);
    expect(res.body.message).to.equal('Checkout session fulfilled');

    const { rows } = await db.query('SELECT user_id, status, total FROM orders');
    expect(rows).to.deep.equal([{ user_id: user.id, status: 'paid', total: '25.00' }]);
    expect(await stockOf(mug.id)).to.equal(3);
    expect(await cartItemsOf(user.id)).to.deep.equal([]);
  });

  it('ne crée pas de deuxième commande si Stripe envoie deux fois le même évènement', async () => {
    await addToCart(user, mug.id, 2);

    await sendPaidCheckout(user.id);
    const second = await sendPaidCheckout(user.id);

    expect(second.status).to.equal(200);
    expect(second.body.message).to.equal('Checkout session already processed or cart is empty');
    expect(await count('orders')).to.equal(1);
    expect(await stockOf(mug.id)).to.equal(3);
  });
});
