// T3 : recherche de produits dans le catalogue.

// Met un texte en minuscules pour comparer sans tenir compte de la casse.
const normalize = (text) => text.toLowerCase();

const searchProducts = (products, criteria) => {
  const searchedText = normalize((criteria.search || '').trim());

  if (searchedText === '') {
    return products;
  }

  return products.filter((product) => normalize(product.name).includes(searchedText));
};

module.exports = { searchProducts };
