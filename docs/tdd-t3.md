# T3 : recherche de produits, développée en TDD

**Auteur :** Joseph Frank KAMGANG TAKAM (JFKT)
**Branche :** `jfkt/tdd-t3-recherche` (PR #6)
**Résultat :** `GET /products` accepte trois paramètres facultatifs, `search`, `minPrice` et `maxPrice`. Exemple : `/products?search=forge&minPrice=10`. Sans paramètre, la route renvoie tout le catalogue, comme dans l'application d'origine.

## Démarche

Chaque comportement a d'abord été décrit par un test qui échoue (RED), puis le code minimum a été écrit pour le faire passer (GREEN), puis le code a été amélioré sans changer son comportement (REFACTOR). Chaque étape correspond à un commit, ce qui permet de suivre l'évolution du code dans l'historique Git.

La logique de recherche est isolée dans une fonction pure, `searchProducts` (`services/productSearch.js`), pour pouvoir la tester en unitaire sans base de données. La route l'appelle ensuite.

Les tests utilisent Mocha et Chai. Le test de la route utilise Supertest, et Sinon remplace `productModel.getAllProducts` pour simuler la base.

## Les 4 cycles

| Cycle | Étape | Commit | Résultat des tests |
| --- | --- | --- | --- |
| 1. Recherche par nom | RED | [7ee238a](https://github.com/Jfranky21/fullstack-ecommerce-app/commit/7ee238a) | Erreur `Cannot find module '../../services/productSearch'` |
| | GREEN | [fab4311](https://github.com/Jfranky21/fullstack-ecommerce-app/commit/fab4311) | 3 passing |
| | REFACTOR | [315fe32](https://github.com/Jfranky21/fullstack-ecommerce-app/commit/315fe32) | 3 passing |
| 2. Recherche vide | RED | [1c813e8](https://github.com/Jfranky21/fullstack-ecommerce-app/commit/1c813e8) | 3 passing, 1 failing : `TypeError: Cannot read properties of undefined (reading 'toLowerCase')` |
| | GREEN | [84d1d84](https://github.com/Jfranky21/fullstack-ecommerce-app/commit/84d1d84) | 4 passing |
| | REFACTOR | aucun | Code jugé assez simple |
| 3. Filtre par prix | RED | [35ed155](https://github.com/Jfranky21/fullstack-ecommerce-app/commit/35ed155) | 4 passing, 1 failing : `expected [ 2, 3, 4 ] to deeply equal [ 2 ]` |
| | GREEN | [ee48abe](https://github.com/Jfranky21/fullstack-ecommerce-app/commit/ee48abe) | 5 passing |
| | REFACTOR | [0ec7557](https://github.com/Jfranky21/fullstack-ecommerce-app/commit/0ec7557) | 5 passing |
| 4. Route GET /products | RED | [8a50e90](https://github.com/Jfranky21/fullstack-ecommerce-app/commit/8a50e90) | 6 passing, 1 failing : `expected [ 2, 3, 4 ] to deeply equal [ 3 ]` |
| | GREEN | [a0cce98](https://github.com/Jfranky21/fullstack-ecommerce-app/commit/a0cce98) | 7 passing |
| | REFACTOR | aucun | La route ne gagne qu'un appel de fonction |

Les nombres de tests incluent les 2 tests unitaires de `productModel` écrits par Evan.

Le catalogue de test reprend les 3 produits du site en ligne :

```js
const catalogue = [
  { id: 2, name: 'Forge Notebook', price: '9.99' },
  { id: 3, name: 'Forge Pen', price: '17.99' },
  { id: 4, name: 'Smoke Test Product', price: '19.99' }
];
```

## Évolution du code

### Cycle 1 : recherche par nom

**RED.** Le test cherche « pen » en minuscules et attend uniquement « Forge Pen » (id 3). Il vérifie donc aussi que la recherche ne tient pas compte de la casse.

```js
it('renvoie seulement les produits dont le nom contient le texte cherché', () => {
  const result = searchProducts(catalogue, { search: 'pen' });

  expect(result.map((p) => p.id)).to.deep.equal([3]);
});
```

**GREEN.** Code minimum :

```js
const searchProducts = (products, criteria) => {
  return products.filter((product) =>
    product.name.toLowerCase().includes(criteria.search.toLowerCase())
  );
};
```

**REFACTOR.** Le texte cherché était mis en minuscules à chaque produit. Il l'est maintenant une seule fois, et la règle de comparaison porte un nom (`normalize`) :

```js
const normalize = (text) => text.toLowerCase();

const searchProducts = (products, criteria) => {
  const searchedText = normalize(criteria.search);

  return products.filter((product) => normalize(product.name).includes(searchedText));
};
```

### Cycle 2 : recherche vide

**RED.** Sans texte cherché, ou avec seulement des espaces, la route doit renvoyer tout le catalogue. Le test a révélé un vrai défaut : la fonction plantait (`TypeError`) quand `search` n'était pas fourni, ce qui aurait cassé `GET /products` sans paramètre.

```js
it('renvoie tout le catalogue quand aucun texte n\'est cherché', () => {
  expect(searchProducts(catalogue, {})).to.have.length(3);
  expect(searchProducts(catalogue, { search: '   ' })).to.have.length(3);
});
```

**GREEN.** Une valeur absente devient une chaîne vide, les espaces sont retirés, et une recherche vide renvoie tout :

```js
const searchProducts = (products, criteria) => {
  const searchedText = normalize((criteria.search || '').trim());

  if (searchedText === '') {
    return products;
  }

  return products.filter((product) => normalize(product.name).includes(searchedText));
};
```

### Cycle 3 : filtre par prix

**RED.** Trois cas : un prix maximum, une fourchette, et une combinaison texte et prix.

```js
it('filtre les produits par prix minimum et maximum', () => {
  const ids = (criteria) => searchProducts(catalogue, criteria).map((p) => p.id);

  expect(ids({ maxPrice: 15 })).to.deep.equal([2]);
  expect(ids({ minPrice: 10, maxPrice: 18 })).to.deep.equal([3]);
  expect(ids({ search: 'forge', minPrice: 10 })).to.deep.equal([3]);
});
```

**GREEN.** Le prix est converti avec `Number`, car PostgreSQL le renvoie sous forme de texte (`"9.99"`). Sans conversion, la comparaison se ferait entre textes, et « 100 » serait plus petit que « 9 ». Le retour anticipé du cycle 2 disparaît, puisqu'il faut pouvoir filtrer par prix sans texte de recherche.

```js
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
```

**REFACTOR.** Chaque règle est extraite dans une fonction nommée. `searchProducts` se lit maintenant comme une phrase : garder les produits qui correspondent au texte et au prix.

```js
const toPrice = (value) => (value === undefined ? null : Number(value));

const matchesText = (product, searchedText) =>
  searchedText === '' || normalize(product.name).includes(searchedText);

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
```

### Cycle 4 : branchement sur la route

**RED.** Le test appelle la vraie route avec Supertest. La base est simulée : `getAllProducts` renvoie le catalogue de test. Le second test garantit que le comportement d'origine (sans paramètre) est conservé.

```js
beforeEach(() => sinon.stub(productModel, 'getAllProducts').resolves(catalogue));
afterEach(() => sinon.restore());

it('applique la recherche et les filtres de prix passés dans l\'URL', async () => {
  const res = await request(app).get('/products?search=forge&minPrice=10');

  expect(res.status).to.equal(200);
  expect(res.body.products.map((p) => p.id)).to.deep.equal([3]);
});

it('renvoie tout le catalogue sans paramètre', async () => {
  const res = await request(app).get('/products');

  expect(res.body.products).to.have.length(3);
});
```

**GREEN.** Deux lignes modifiées dans `routes/products.routes.js` :

```diff
 const authMiddleware = require('../middleware/authMiddleware');
+const { searchProducts } = require('../services/productSearch');
 ...
     res.status(200).json({
-      products: products
+      products: searchProducts(products, req.query)
     });
```

`req.query` contient les paramètres de l'URL : `?search=forge&minPrice=10` donne `{ search: 'forge', minPrice: '10' }`.

## Ce que le TDD a apporté

- **Un défaut évité avant d'exister en production :** sans le cycle 2, `GET /products` sans paramètre aurait planté, alors que c'est l'appel utilisé par la page catalogue.
- **Une particularité de la base rendue visible :** le prix arrive sous forme de texte. Le test du cycle 3 l'a imposé et la conversion est documentée dans le code.
- **Un refactor sans risque :** les refactors des cycles 1 et 3 ont été faits avec les tests au vert avant et après.
- **5 tests pour la feature :** 3 sur la fonction et 2 sur la route, tous exécutés dans le pipeline (étape « 2. Tests unitaires »).

## Limites et suites possibles

- **Prix invalide :** `?maxPrice=abc` donne `NaN` après conversion, donc aucun produit ne correspond et la route renvoie une liste vide. Un cycle suivant pourrait renvoyer une erreur 400 avec un message clair.
- **Filtrage en JavaScript :** la route charge tout le catalogue puis le filtre. C'est adapté à un petit catalogue. Pour un gros volume, il faudrait filtrer directement en SQL (`WHERE name ILIKE ... AND price BETWEEN ...`).
- **Interface :** la recherche existe côté API, mais la page Products du frontend n'a pas encore de champ de recherche.
