# Consignes du dépôt

## Sources de vérité

- Le [`README.md`](../README.md) décrit le fonctionnement actuel, la stack déclarée, l’installation et les commandes. Vérifier les manifestes et la configuration pour les valeurs exactes ; ne pas recopier des versions susceptibles de diverger.
- [`docs/product-vision.md`](../docs/product-vision.md) décrit les objectifs produit. Le consulter pour les changements de périmètre ou de comportement, et ne pas présenter une cible comme déjà livrée.
- Les consignes Angular spécifiques à `src/` sont dans [`.github/instructions/angular.instructions.md`](instructions/angular.instructions.md).

## Conventions produit et UI

- Écrire les identifiants TypeScript en anglais. Tous les textes visibles par l’utilisateur passent par Transloco et les fichiers JSON de `public/i18n/` (`fr`, `eu`, `en`, `es`).
- Pour PrimeNG, éviter les API dépréciées et ne pas utiliser l’attribut `styleClass` dans les templates ; préférer `class` et les bindings de classe Angular.
- Tout bouton sans texte visible doit avoir un `ariaLabel` et un `pTooltip` traduits, y compris lorsqu’il devient une icône seule sur petit écran.
- Pour confirmer une suppression ou une action destructive, suivre le modèle existant `ConfirmationService` / `p-confirmdialog` et réutiliser les traductions de confirmation adaptées. Ne pas imposer `p-dialog` comme mécanisme unique.
- Garder les interactions utilisables au clavier et les libellés accessibles ; vérifier les changements d’interface aux tailles d’écran concernées.

## Données et autorisation

- Les règles d’accès doivent être appliquées côté Firestore et Cloud Functions ; masquer une route ou un bouton dans l’interface ne constitue pas une autorisation.
- Lors d’un changement aux règles Firestore, adapter `firestore.rules.test.ts` et exécuter `pnpm run test:rules`.
- Conserver la validation des données aux frontières d’import et avant les écritures. Utiliser les tests ciblés existants pour couvrir les comportements modifiés.

Mettre à jour le README lorsqu’une modification change les commandes ou les fonctionnalités actuellement disponibles.
