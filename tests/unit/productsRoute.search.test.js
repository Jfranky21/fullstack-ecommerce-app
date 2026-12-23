const { expect } = require('chai');
const sinon = require('sinon');
const request = require('supertest');
const app = require('../../app');
const productModel = require('../../models/productModel');

const catalogue = [
  { id: 2, name: 'Forge Notebook', price: '9.99' },
  { id: 3, name: 'Forge Pen', price: '17.99' },
  { id: 4, name: 'Smoke Test Product', price: '19.99' }
];

describe('T3 : GET /products avec recherche (route, base simulée)', () => {
  beforeEach(() => sinon.stub(productModel, 'getAllProducts').resolves(catalogue));
  afterEach(() => sinon.restore());

  it('applique la recherche et les filtres de prix passés dans l\'URL', async () => {
    const res = await request(app).get('/products?search=forge&minPrice=10');

    expect(res.status).to.equal(200);
    expect(res.body.products.map((p) => p.id)).to.deep.equal([3]);
  });

  it('renvoie tout le catalogue sans paramètre', async () => {
    const res = await request(app).get('/products');

    expect(res.body.products).to.have.length(3);
  });
});
