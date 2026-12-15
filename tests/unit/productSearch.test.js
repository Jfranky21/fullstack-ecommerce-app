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

  it('renvoie tout le catalogue quand aucun texte n\'est cherché', () => {
    expect(searchProducts(catalogue, {})).to.have.length(3);
    expect(searchProducts(catalogue, { search: '   ' })).to.have.length(3);
  });

  it('filtre les produits par prix minimum et maximum', () => {
    const ids = (criteria) => searchProducts(catalogue, criteria).map((p) => p.id);

    expect(ids({ maxPrice: 15 })).to.deep.equal([2]);
    expect(ids({ minPrice: 10, maxPrice: 18 })).to.deep.equal([3]);
    expect(ids({ search: 'forge', minPrice: 10 })).to.deep.equal([3]);
  });
});
