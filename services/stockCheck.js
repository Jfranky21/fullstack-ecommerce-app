// T2 : vérification du stock avant d'ajouter ou de modifier un article du panier.

// Les quantités peuvent arriver sous forme de texte (corps de requête, PostgreSQL) :
// elles sont converties en nombres avant d'être comparées.
const hasEnoughStock = ({ requested, alreadyInCart = 0, available }) =>
  Number(requested) + Number(alreadyInCart) <= Number(available);

// Quantité d'un produit déjà présente dans les articles du panier (0 s'il n'y est pas).
const quantityInCart = (cartItems, productId) => {
  const item = cartItems.find((cartItem) => Number(cartItem.product_id) === Number(productId));
  return item ? item.quantity : 0;
};

// Même message que pour une commande refusée (models/orderModel.js).
const notEnoughStockMessage = (product) => `Not enough inventory for ${product.name}`;

module.exports = { hasEnoughStock, quantityInCart, notEnoughStockMessage };
