// T3 : recherche de produits dans le catalogue.

// Met un texte en minuscules pour comparer sans tenir compte de la casse.
const normalize = (text) => text.toLowerCase();

const searchProducts = (products, criteria) => {
  const searchedText = normalize((criteria.search || '').trim());
  const minPrice = criteria.minPrice === undefined ? null : Number(criteria.minPrice);
  const maxPrice = criteria.maxPrice === undefined ? null : Number(criteria.maxPrice);

  return products.filter((product) => {
    const price = Number(product.price);

    if (searchedText !== '' && !normalize(product.name).includes(searchedText)) {
      return false;
    }
    if (minPrice !== null && price < minPrice) {
      return false;
    }
    if (maxPrice !== null && price > maxPrice) {
      return false;
    }
    return true;
  });
};

module.exports = { searchProducts };
