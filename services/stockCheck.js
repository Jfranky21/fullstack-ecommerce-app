// T2 : vérification du stock avant d'ajouter ou de modifier un article du panier.

const hasEnoughStock = ({ requested, alreadyInCart = 0, available }) =>
  requested + alreadyInCart <= available;

module.exports = { hasEnoughStock };
