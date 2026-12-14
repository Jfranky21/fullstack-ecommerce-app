const { expect } = require('chai');
const sinon = require('sinon');
const db = require('../../db');
const productModel = require('../../models/productModel');

describe('productModel (unit)', () => {
  afterEach(() => sinon.restore());

  it('getProductById renvoie la première ligne', async () => {
    const fake = { id: 1, name: 'Mug', inventory_quantity: 5 };
    const stub = sinon.stub(db, 'query').resolves({ rows: [fake] });

    const result = await productModel.getProductById(1);

    expect(result).to.deep.equal(fake);
    expect(stub.calledOnce).to.be.true;
    expect(stub.firstCall.args[1]).to.deep.equal([1]);
  });

  it('getProductById renvoie undefined si le produit est absent', async () => {
    sinon.stub(db, 'query').resolves({ rows: [] });

    expect(await productModel.getProductById(999)).to.be.undefined;
  });
});
