const { expect } = require('chai');
const { searchProducts } = require('../../services/productSearch');

const catalogue = [
  { id: 2, name: 'Forge Notebook', price: '9.99' },
  { id: 3, name: 'Forge Pen', price: '17.99' },
  { id: 4, name: 'Smoke Test Product', price: '19.99' }
];

describe('T3 : recherche de produits (unit)', () => {
  it('renvoie seulement les produits dont le nom contient le texte cherché', () => {
    const result = searchProducts(catalogue, { search: 'pen' });

    expect(result.map((p) => p.id)).to.deep.equal([3]);
  });
});
