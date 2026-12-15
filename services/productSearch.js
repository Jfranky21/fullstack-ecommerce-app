const searchProducts = (products, criteria) => {
  return products.filter((product) =>
    product.name.toLowerCase().includes(criteria.search.toLowerCase())
  );
};

module.exports = { searchProducts };
