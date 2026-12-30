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

  it('tient compte de la quantité déjà dans le panier', () => {
    // 2 déjà dans le panier + 2 demandés = 4, pour un stock de 3
    expect(hasEnoughStock({ requested: 2, alreadyInCart: 2, available: 3 })).to.be.false;
    // 1 déjà dans le panier + 2 demandés = 3, pour un stock de 3
    expect(hasEnoughStock({ requested: 2, alreadyInCart: 1, available: 3 })).to.be.true;
  });
});
