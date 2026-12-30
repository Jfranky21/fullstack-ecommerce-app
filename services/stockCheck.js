// T2 : vérification du stock avant d'ajouter ou de modifier un article du panier.

const hasEnoughStock = ({ requested, available }) => requested <= available;

module.exports = { hasEnoughStock };
