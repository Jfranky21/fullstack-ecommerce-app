const { expect } = require('chai');
const sinon = require('sinon');
const db = require('../../db');
const productModel = require('../../models/productModel');

const PRODUCT = { id: 1, name: 'Mug', description: 'Mug en céramique', price: '12.50', inventory_quantity: 5 };

describe('productModel (unit)', () => {
  afterEach(() => sinon.restore());

  describe('getAllProducts', () => {
    it('renvoie tous les produits triés par id', async () => {
      const products = [PRODUCT, { ...PRODUCT, id: 2, name: 'Tee-shirt' }];
      const stub = sinon.stub(db, 'query').resolves({ rows: products });

      const result = await productModel.getAllProducts();

      expect(result).to.deep.equal(products);
      expect(stub.firstCall.args[0]).to.match(/FROM products\s+ORDER BY id ASC/);
    });

    it("renvoie une liste vide s'il n'y a aucun produit", async () => {
      sinon.stub(db, 'query').resolves({ rows: [] });

      expect(await productModel.getAllProducts()).to.deep.equal([]);
    });

    it('renvoie le prix et le stock de chaque produit', async () => {
      const stub = sinon.stub(db, 'query').resolves({ rows: [] });

      await productModel.getAllProducts();

      expect(stub.firstCall.args[0]).to.include('price');
      expect(stub.firstCall.args[0]).to.include('inventory_quantity');
    });
  });

  describe('getProductById', () => {
    it('renvoie la première ligne', async () => {
      const stub = sinon.stub(db, 'query').resolves({ rows: [PRODUCT] });

      const result = await productModel.getProductById(1);

      expect(result).to.deep.equal(PRODUCT);
      expect(stub.calledOnce).to.be.true;
      expect(stub.firstCall.args[0]).to.match(/WHERE id = \$1/);
      expect(stub.firstCall.args[1]).to.deep.equal([1]);
    });

    it('renvoie undefined si le produit est absent', async () => {
      sinon.stub(db, 'query').resolves({ rows: [] });

      expect(await productModel.getProductById(999)).to.be.undefined;
    });
  });

  describe('createProduct', () => {
    it('insère le produit avec les paramètres dans le bon ordre et renvoie la ligne créée', async () => {
      const stub = sinon.stub(db, 'query').resolves({ rows: [PRODUCT] });

      const result = await productModel.createProduct({
        name: 'Mug',
        description: 'Mug en céramique',
        price: '12.50',
        inventoryQuantity: 5
      });

      expect(result).to.deep.equal(PRODUCT);
      expect(stub.firstCall.args[0]).to.match(/INSERT INTO products \(name, description, price, inventory_quantity\)/);
      expect(stub.firstCall.args[1]).to.deep.equal(['Mug', 'Mug en céramique', '12.50', 5]);
    });

    it('transmet un stock de 0 tel quel', async () => {
      const stub = sinon.stub(db, 'query').resolves({ rows: [{ ...PRODUCT, inventory_quantity: 0 }] });

      await productModel.createProduct({ name: 'Mug', description: '', price: '12.50', inventoryQuantity: 0 });

      expect(stub.firstCall.args[1][3]).to.equal(0);
    });

    it("propage l'erreur de la base (ex. stock négatif refusé par la contrainte CHECK)", async () => {
      const dbError = Object.assign(new Error('violates check constraint'), { code: '23514' });
      sinon.stub(db, 'query').rejects(dbError);

      let caught;
      try {
        await productModel.createProduct({ name: 'Mug', description: '', price: '12.50', inventoryQuantity: -1 });
      } catch (err) {
        caught = err;
      }

      expect(caught).to.equal(dbError);
    });
  });

  describe('updateProduct', () => {
    it('met à jour le produit avec les paramètres dans le bon ordre (id en dernier)', async () => {
      const updated = { ...PRODUCT, price: '15.00', inventory_quantity: 8 };
      const stub = sinon.stub(db, 'query').resolves({ rows: [updated] });

      const result = await productModel.updateProduct(1, {
        name: 'Mug',
        description: 'Mug en céramique',
        price: '15.00',
        inventoryQuantity: 8
      });

      expect(result).to.deep.equal(updated);
      expect(stub.firstCall.args[0]).to.match(/UPDATE products/);
      expect(stub.firstCall.args[0]).to.match(/WHERE id = \$5/);
      expect(stub.firstCall.args[1]).to.deep.equal(['Mug', 'Mug en céramique', '15.00', 8, 1]);
    });

    it('transmet undefined pour les champs absents (COALESCE garde alors la valeur actuelle)', async () => {
      const stub = sinon.stub(db, 'query').resolves({ rows: [PRODUCT] });

      await productModel.updateProduct(1, { price: '15.00' });

      expect(stub.firstCall.args[1]).to.deep.equal([undefined, undefined, '15.00', undefined, 1]);
      expect(stub.firstCall.args[0]).to.match(/inventory_quantity = COALESCE\(\$4, inventory_quantity\)/);
    });

    it('transmet un stock de 0 tel quel (rupture de stock)', async () => {
      const stub = sinon.stub(db, 'query').resolves({ rows: [{ ...PRODUCT, inventory_quantity: 0 }] });

      await productModel.updateProduct(1, { inventoryQuantity: 0 });

      expect(stub.firstCall.args[1][3]).to.equal(0);
    });

    it("renvoie undefined si le produit n'existe pas", async () => {
      sinon.stub(db, 'query').resolves({ rows: [] });

      expect(await productModel.updateProduct(999, { price: '15.00' })).to.be.undefined;
    });
  });

  describe('deleteProduct', () => {
    it('supprime le produit et renvoie la ligne supprimée', async () => {
      const stub = sinon.stub(db, 'query').resolves({ rows: [PRODUCT] });

      const result = await productModel.deleteProduct(1);

      expect(result).to.deep.equal(PRODUCT);
      expect(stub.firstCall.args[0]).to.match(/DELETE FROM products\s+WHERE id = \$1/);
      expect(stub.firstCall.args[1]).to.deep.equal([1]);
    });

    it("renvoie undefined si le produit n'existe pas", async () => {
      sinon.stub(db, 'query').resolves({ rows: [] });

      expect(await productModel.deleteProduct(999)).to.be.undefined;
    });

    it("propage l'erreur de la base (ex. produit encore présent dans une commande)", async () => {
      const dbError = Object.assign(new Error('violates foreign key constraint'), { code: '23503' });
      sinon.stub(db, 'query').rejects(dbError);

      let caught;
      try {
        await productModel.deleteProduct(1);
      } catch (err) {
        caught = err;
      }

      expect(caught).to.equal(dbError);
    });
  });
});
