# T2 : vérification du stock dans le panier, développée en TDD

**Auteur :** Evan KESTANE (EK)
**Branche :** `tdd/t2-stock` (PR #39, ferme l'Issue #18)
**Résultat :** le panier refuse une quantité qui dépasse le stock du produit. `POST /cart/:userId/items` et `PUT /cart/:userId/items/:productId` répondent `409 Conflict` avec le message `Not enough inventory for <produit>`, le même que pour une commande refusée. Avant T2, on pouvait mettre 50 articles dans le panier pour un stock de 2, et le client ne découvrait le problème qu'au moment de commander.

## Démarche

Chaque comportement a d'abord été décrit par un test qui échoue (RED), puis le code minimum a été écrit pour le faire passer (GREEN), puis le code a été amélioré sans changer son comportement (REFACTOR). Chaque étape correspond à un commit.

La règle de stock est isolée dans une fonction pure, `hasEnoughStock` (`services/stockCheck.js`), pour pouvoir la tester en unitaire sans base de données. Les deux routes du panier l'appellent ensuite.

Les tests sont écrits à trois niveaux :

- **unitaire** (Mocha, Chai) : la fonction `hasEnoughStock` seule ;
- **API** (Supertest, Sinon) : les routes, avec les modèles remplacés par des stubs ;
- **intégration** (Supertest, vraie base PostgreSQL) : les routes, le modèle et la base ensemble.

## Les 4 cycles

| Cycle | Étape | Commit | Résultat des tests |
| --- | --- | --- | --- |
| 1. Quantité supérieure au stock | RED | [459f78b](https://github.com/Jfranky21/fullstack-ecommerce-app/commit/459f78b) | Erreur `Cannot find module '../../services/stockCheck'` |
| | GREEN | [7c02aa2](https://github.com/Jfranky21/fullstack-ecommerce-app/commit/7c02aa2) | 2 passing (87 en unitaire) |
| | REFACTOR | aucun | Fonction d'une ligne |
| 2. Quantité déjà dans le panier | RED | [2744d38](https://github.com/Jfranky21/fullstack-ecommerce-app/commit/2744d38) | 2 passing, 1 failing : `expected true to be false` |
| | GREEN | [003f1e4](https://github.com/Jfranky21/fullstack-ecommerce-app/commit/003f1e4) | 3 passing (88 en unitaire) |
| | REFACTOR | aucun | Fonction d'une expression |
| 3. Route POST (ajout) | RED | [59f035a](https://github.com/Jfranky21/fullstack-ecommerce-app/commit/59f035a) | API : 1 passing, 2 failing ; intégration : 2 failing ; tous `expected 201 to equal 409` |
| | GREEN | [cde22db](https://github.com/Jfranky21/fullstack-ecommerce-app/commit/cde22db) | Unitaire 88, API 89, intégration 26, tests d'origine 40 |
| | REFACTOR | reporté au cycle 4 | Le code à factoriser n'existait qu'une fois |
| 4. Route PUT (modification) | RED | [1f5e80a](https://github.com/Jfranky21/fullstack-ecommerce-app/commit/1f5e80a) | API : 2 passing, 1 failing `expected 404 to equal 409` ; intégration : 1 failing `expected 200 to equal 409` |
| | GREEN | [fbc1424](https://github.com/Jfranky21/fullstack-ecommerce-app/commit/fbc1424) | Unitaire 88, API 93, intégration 27, tests d'origine 40 |
| | REFACTOR | [5e4a225](https://github.com/Jfranky21/fullstack-ecommerce-app/commit/5e4a225) | Unitaire 88, API 93, intégration 27, tests d'origine 40 |

Les nombres incluent tous les tests du projet de chaque niveau. Les 40 tests d'origine (`test/smoke.test.js`) ont été lancés à chaque GREEN et REFACTOR des routes : ils passent toujours.

## Évolution du code

### Cycle 1 : quantité supérieure au stock

**RED.** Le test décrit la règle de base, avec le cas limite où la quantité est égale au stock.

```js
it('accepte une quantité inférieure ou égale au stock', () => {
  expect(hasEnoughStock({ requested: 2, available: 5 })).to.be.true;
  expect(hasEnoughStock({ requested: 5, available: 5 })).to.be.true;
});

it('refuse une quantité supérieure au stock', () => {
  expect(hasEnoughStock({ requested: 50, available: 2 })).to.be.false;
});
```

**GREEN.** Code minimum :

```js
const hasEnoughStock = ({ requested, available }) => requested <= available;
```

### Cycle 2 : quantité déjà dans le panier

**RED.** Ajouter 2 mugs quand il y en a déjà 2 dans le panier, pour un stock de 3, doit être refusé. La fonction du cycle 1 ne comparait que 2 à 3 et acceptait.

```js
it('tient compte de la quantité déjà dans le panier', () => {
  // 2 déjà dans le panier + 2 demandés = 4, pour un stock de 3
  expect(hasEnoughStock({ requested: 2, alreadyInCart: 2, available: 3 })).to.be.false;
  // 1 déjà dans le panier + 2 demandés = 3, pour un stock de 3
  expect(hasEnoughStock({ requested: 2, alreadyInCart: 1, available: 3 })).to.be.true;
});
```

**GREEN.** La quantité déjà présente est ajoutée. La valeur par défaut `0` garde les tests du cycle 1 au vert.

```js
const hasEnoughStock = ({ requested, alreadyInCart = 0, available }) =>
  requested + alreadyInCart <= available;
```

### Cycle 3 : route POST (ajout au panier)

**RED.** Trois tests d'API (stock dépassé, stock dépassé en cumulant avec le panier, ajout accepté) et deux tests d'intégration sur la vraie base :

```js
it('T2 : refuse un deuxième ajout qui ferait dépasser le stock', async () => {
  await addToCart(user, mug.id, 3);

  const res = await addToCart(user, mug.id, 3); // 3 + 3 = 6, stock de 5

  expect(res.status).to.equal(409);
  expect(await cartItemsOf(user.id)).to.deep.equal([{ product_id: mug.id, quantity: 3 }]);
});
```

**GREEN.** Après avoir vérifié que le produit existe, la route lit le panier, retrouve la quantité déjà présente et appelle `hasEnoughStock`. Si le stock ne suffit pas, elle répond 409 sans rien ajouter.

```js
const cart = await cartModel.getCartByUserId(userId);
const itemInCart = cart.items.find((item) => Number(item.product_id) === Number(productId));

const enoughStock = hasEnoughStock({
  requested: Number(quantity),
  alreadyInCart: itemInCart ? Number(itemInCart.quantity) : 0,
  available: Number(product.inventory_quantity)
});

if (!enoughStock) {
  return res.status(409).json({
    message: `Not enough inventory for ${product.name}`
  });
}
```

Deux tests existants ont été adaptés dans ce commit, car ils reposaient sur l'ancien comportement :

- le test d'API « 201 et ajoute l'article » simule maintenant aussi la lecture du panier ;
- le test d'intégration de commande « stock insuffisant » mettait 3 tee-shirts au panier pour un stock de 1, ce qui est désormais refusé. Il met maintenant 1 tee-shirt au panier, puis le stock passe à 0 avant la commande, comme si un autre client avait acheté le dernier. La commande doit toujours être refusée par `orderModel`.

**REFACTOR.** Reporté au cycle 4 : la logique à factoriser n'existait que dans une route.

### Cycle 4 : route PUT (modification de la quantité)

**RED.** La nouvelle quantité **remplace** l'ancienne : elle ne s'ajoute pas à ce qui est déjà dans le panier. Un test le vérifie explicitement, pour empêcher de réutiliser par erreur l'addition du cycle 2.

```js
it("remplace la quantité : elle ne s'ajoute pas à celle déjà dans le panier", async () => {
  // 2 dans le panier, nouvelle quantité 3, stock de 3 : la quantité finale est 3, donc acceptée.
  ...
  expect(res.status).to.equal(200);
});
```

**GREEN.** La route récupère le produit et compare la nouvelle quantité seule au stock.

```js
const product = await productModel.getProductById(productId);

if (!product) {
  return res.status(404).json({ message: 'Product not found' });
}

const enoughStock = hasEnoughStock({
  requested: Number(quantity),
  available: Number(product.inventory_quantity)
});
```

Les deux tests d'API existants de `PUT` simulent maintenant aussi la lecture du produit. Un test « 404 si le produit n'existe pas » a été ajouté dans ce commit : sans la vérification `if (!product)`, la route aurait planté avec une erreur 500. En TDD strict, ce cas aurait dû avoir son propre commit RED.

**REFACTOR.** Les deux routes répétaient les conversions en nombre, la recherche de l'article dans le panier et le message d'erreur. Tout est regroupé dans `services/stockCheck.js` :

```js
const hasEnoughStock = ({ requested, alreadyInCart = 0, available }) =>
  Number(requested) + Number(alreadyInCart) <= Number(available);

const quantityInCart = (cartItems, productId) => {
  const item = cartItems.find((cartItem) => Number(cartItem.product_id) === Number(productId));
  return item ? item.quantity : 0;
};

const notEnoughStockMessage = (product) => `Not enough inventory for ${product.name}`;
```

La route `POST` devient :

```js
const cart = await cartModel.getCartByUserId(userId);

const enoughStock = hasEnoughStock({
  requested: quantity,
  alreadyInCart: quantityInCart(cart.items, productId),
  available: product.inventory_quantity
});

if (!enoughStock) {
  return res.status(409).json({ message: notEnoughStockMessage(product) });
}
```

Les résultats sont identiques avant et après le refactor.

## Ce que le TDD a apporté

- **Le défaut #18 corrigé et protégé :** les tests empêchent qu'il revienne.
- **Une différence de règle rendue explicite :** l'ajout cumule avec le panier, la modification remplace. Le test du cycle 4 l'impose.
- **Des tests existants rendus plus réalistes :** le test de commande « stock insuffisant » simule maintenant un vrai cas (le stock baisse entre l'ajout au panier et la commande) au lieu de s'appuyer sur un défaut.
- **13 tests pour la feature :** 3 unitaires, 7 d'API (dont le test 404 du cycle 4) et 3 d'intégration, tous exécutés dans le pipeline.

## Limites et suites possibles

- **Stock au moment de la commande :** le stock peut baisser entre l'ajout au panier et la commande. Ce cas reste géré par `createOrderFromCart`, qui revérifie le stock. Deux commandes simultanées du dernier article donnent encore une erreur 500 au lieu d'un 400 (Issue sur les commandes simultanées).
- **Quantité invalide :** une quantité `"abc"` ou `1.5` n'est toujours pas refusée proprement (Issue #20). `hasEnoughStock` ne remplace pas une validation du type de la quantité.
- **Interface :** la page panier désactivait déjà le bouton « + » quand la quantité atteint le stock, mais c'était la seule protection : un appel direct à l'API passait. La règle est maintenant appliquée par le serveur, et la page affiche son message d'erreur.
