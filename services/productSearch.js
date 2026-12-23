// T3 : recherche de produits dans le catalogue.
// Critères possibles : search (texte dans le nom), minPrice et maxPrice (en euros).

// Met un texte en minuscules pour comparer sans tenir compte de la casse.
const normalize = (text) => text.toLowerCase();

// Convertit un critère de prix en nombre, ou null s'il n'est pas fourni.
const toPrice = (value) => (value === undefined ? null : Number(value));

const matchesText = (product, searchedText) =>
  searchedText === '' || normalize(product.name).includes(searchedText);

// Le prix vient de PostgreSQL sous forme de texte ("9.99") : on le convertit.
const matchesPrice = (product, minPrice, maxPrice) => {
  const price = Number(product.price);
  return (minPrice === null || price >= minPrice) && (maxPrice === null || price <= maxPrice);
};

const searchProducts = (products, criteria) => {
  const searchedText = normalize((criteria.search || '').trim());
  const minPrice = toPrice(criteria.minPrice);
  const maxPrice = toPrice(criteria.maxPrice);

  return products.filter(
    (product) => matchesText(product, searchedText) && matchesPrice(product, minPrice, maxPrice)
  );
};

module.exports = { searchProducts };
