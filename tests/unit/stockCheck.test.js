const { expect } = require('chai');
const { hasEnoughStock } = require('../../services/stockCheck');

describe('T2 : vérification du stock (unit)', () => {
  it('accepte une quantité inférieure ou égale au stock', () => {
    expect(hasEnoughStock({ requested: 2, available: 5 })).to.be.true;
    expect(hasEnoughStock({ requested: 5, available: 5 })).to.be.true;
  });

  it('refuse une quantité supérieure au stock', () => {
    expect(hasEnoughStock({ requested: 50, available: 2 })).to.be.false;
  });
});
