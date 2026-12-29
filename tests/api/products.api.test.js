const { expect } = require('chai');
const sinon = require('sinon');
const productModel = require('../../models/productModel');
const { api, authHeader } = require('./helpers');

const PRODUCT = { id: 1, name: 'Mug', description: 'Mug en céramique', price: '12.50', inventory_quantity: 5 };

describe('API /products', () => {
  afterEach(() => sinon.restore());

  describe('GET /products', () => {
    it('renvoie 200 et la liste des produits, sans être connecté', async () => {
      sinon.stub(productModel, 'getAllProducts').resolves([PRODUCT]);

      const res = await api().get('/products');

      expect(res.status).to.equal(200);
      expect(res.body.products).to.deep.equal([PRODUCT]);
    });

    it('renvoie 500 si la base de données échoue', async () => {
      sinon.stub(productModel, 'getAllProducts').rejects(new Error('connexion perdue'));

      const res = await api().get('/products');

      expect(res.status).to.equal(500);
      expect(res.body.message).to.equal('Unable to get products');
    });
  });

  describe('GET /products/:id', () => {
    it('renvoie 200 et le produit', async () => {
      const stub = sinon.stub(productModel, 'getProductById').resolves(PRODUCT);

      const res = await api().get('/products/1');

      expect(res.status).to.equal(200);
      expect(res.body.product).to.deep.equal(PRODUCT);
      expect(stub.firstCall.args[0]).to.equal(1);
    });

    it("renvoie 404 si le produit n'existe pas", async () => {
      sinon.stub(productModel, 'getProductById').resolves(undefined);

      const res = await api().get('/products/999');

      expect(res.status).to.equal(404);
      expect(res.body.message).to.equal('Product not found');
    });
  });

  describe('POST /products', () => {
    it('renvoie 401 sans jeton, sans créer de produit', async () => {
      const createProduct = sinon.stub(productModel, 'createProduct');

      const res = await api().post('/products').send({ name: 'Mug', price: '12.50', inventoryQuantity: 5 });

      expect(res.status).to.equal(401);
      expect(createProduct.called).to.be.false;
    });

    it('renvoie 400 si le nom est absent', async () => {
      const res = await api().post('/products').set(authHeader()).send({ price: '12.50', inventoryQuantity: 5 });

      expect(res.status).to.equal(400);
      expect(res.body.message).to.equal('Name, price, and inventoryQuantity are required');
    });

    it('renvoie 400 si le stock est absent', async () => {
      const res = await api().post('/products').set(authHeader()).send({ name: 'Mug', price: '12.50' });

      expect(res.status).to.equal(400);
    });

    it('renvoie 201 et crée le produit', async () => {
      const createProduct = sinon.stub(productModel, 'createProduct').resolves(PRODUCT);

      const res = await api()
        .post('/products')
        .set(authHeader())
        .send({ name: 'Mug', description: 'Mug en céramique', price: '12.50', inventoryQuantity: 5 });

      expect(res.status).to.equal(201);
      expect(res.body.product).to.deep.equal(PRODUCT);
      expect(createProduct.firstCall.args[0]).to.deep.equal({
        name: 'Mug',
        description: 'Mug en céramique',
        price: '12.50',
        inventoryQuantity: 5
      });
    });

    it('accepte aussi le champ inventory_quantity', async () => {
      const createProduct = sinon.stub(productModel, 'createProduct').resolves(PRODUCT);

      const res = await api()
        .post('/products')
        .set(authHeader())
        .send({ name: 'Mug', price: '12.50', inventory_quantity: 5 });

      expect(res.status).to.equal(201);
      expect(createProduct.firstCall.args[0].inventoryQuantity).to.equal(5);
    });
  });

  describe('PUT /products/:id', () => {
    it('renvoie 401 sans jeton', async () => {
      const res = await api().put('/products/1').send({ price: '15.00' });

      expect(res.status).to.equal(401);
    });

    it('renvoie 200 et le produit modifié', async () => {
      const updated = { ...PRODUCT, price: '15.00' };
      const updateProduct = sinon.stub(productModel, 'updateProduct').resolves(updated);

      const res = await api().put('/products/1').set(authHeader()).send({ price: '15.00' });

      expect(res.status).to.equal(200);
      expect(res.body.product).to.deep.equal(updated);
      expect(updateProduct.firstCall.args[0]).to.equal(1);
      expect(updateProduct.firstCall.args[1].price).to.equal('15.00');
    });

    it("renvoie 404 si le produit n'existe pas", async () => {
      sinon.stub(productModel, 'updateProduct').resolves(undefined);

      const res = await api().put('/products/999').set(authHeader()).send({ price: '15.00' });

      expect(res.status).to.equal(404);
    });
  });

  describe('DELETE /products/:id', () => {
    it('renvoie 401 sans jeton, sans rien supprimer', async () => {
      const deleteProduct = sinon.stub(productModel, 'deleteProduct');

      const res = await api().delete('/products/1');

      expect(res.status).to.equal(401);
      expect(deleteProduct.called).to.be.false;
    });

    it('renvoie 200 et le produit supprimé', async () => {
      sinon.stub(productModel, 'deleteProduct').resolves(PRODUCT);

      const res = await api().delete('/products/1').set(authHeader());

      expect(res.status).to.equal(200);
      expect(res.body.product).to.deep.equal(PRODUCT);
    });

    it("renvoie 404 si le produit n'existe pas", async () => {
      sinon.stub(productModel, 'deleteProduct').resolves(undefined);

      const res = await api().delete('/products/999').set(authHeader());

      expect(res.status).to.equal(404);
    });
  });
});
