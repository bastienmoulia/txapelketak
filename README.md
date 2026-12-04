# Txapelketak

Application web de gestion de tournois et de scores, pensée pour des organisateurs, administrateurs et observateurs, avec synchronisation en temps réel via Firebase.

La [vision produit](docs/product-vision.md) décrit les objectifs, y compris ceux qui ne sont pas encore disponibles. Cette page documente le fonctionnement actuel.

## En bref

Gestion de tournois, matchs et scores, avec une vue publique, des outils privés d’organisation, l’import/export YAML et une interface multilingue.

## Fonctionnalités disponibles

- **Formats de tournoi** : poules, élimination directe et format combiné
- **Consultation et gestion** : vue publique ; lien privé avec jeton pour les fonctions d’administration et d’organisation. Aucun compte classique n’est créé, mais l’application utilise une session Firebase Authentication anonyme pour les accès aux données.
- **Synchronisation en temps réel** : données et classements chargés depuis Firestore
- **Création** : assistant multi-étapes
- **Gestion du tournoi** : équipes, séries, poules, matchs, scores et créneaux horaires
- **Import/export YAML** : sauvegarde et restauration des données d’un tournoi
- **Descriptions Markdown**
- **Langues** : français, basque (euskara), anglais et espagnol
- **Thèmes** : clair, sombre et automatique

## Stack technique

| Catégorie       | Technologie                                                  |
| --------------- | ------------------------------------------------------------ |
| Framework       | Angular 22 (composants standalone, chargement différé)        |
| UI              | PrimeNG 21 + PrimeIcons 7                                    |
| CSS             | Tailwind CSS 4 + tailwindcss-primeui                         |
| État            | NgRx Signals                                                 |
| i18n            | Transloco                                                    |
| Backend         | Firebase Hosting, Firestore, Authentication, Cloud Functions |
| Markdown        | marked                                                       |
| Import/Export   | js-yaml                                                      |
| Utilitaires     | ngxtension                                                   |
| Tests unitaires | Vitest + @analogjs/vitest-angular                            |
| Tests E2E       | Playwright                                                   |
| Qualité         | ESLint (TypeScript + CSS + HTML)                             |
| CI/CD           | GitHub Actions                                               |

Les versions exactes déclarées et résolues sont celles de `package.json`, `pnpm-lock.yaml` et des manifestes de `functions/`.

## Organisation du code

- `src/app/tournaments/` : création et consultation des tournois, équipes, phases et matchs
- `src/app/admin/` : gestion privée des tournois
- `src/app/shared/` : composants, services et utilitaires partagés
- `functions/` : Cloud Functions, avec son propre manifeste et fichier de verrouillage pnpm
- `firestore.rules` : règles d’accès Firestore
- `public/i18n/` : traductions ; `e2e/` : tests Playwright

### Routes

| Route                               | Description                                |
| ----------------------------------- | ------------------------------------------ |
| `/`                                 | Page d’accueil                              |
| `/tournaments`                      | Liste des tournois                          |
| `/tournaments/new`                  | Création d’un tournoi                       |
| `/tournaments/:tournamentId`        | Vue publique d’un tournoi                   |
| `/tournaments/:tournamentId/:token` | Interface privée de gestion du tournoi      |

## Prérequis

- Node.js 24 LTS (24.15.0 minimum pour le frontend)
- pnpm 12.25.1 (via Corepack ou installé séparément)
- Java 21 ou plus récent pour l'émulateur Firestore

## Installation

Si Corepack est installé, activez-le avec `corepack enable`, puis :

```bash
pnpm install --frozen-lockfile
```

La CLI Firebase est installée par pnpm. Installez et compilez aussi les Cloud Functions avant de lancer leurs émulateurs ou de les déployer :

```bash
pnpm run functions:install --frozen-lockfile
pnpm run functions:build
```

Le frontend et les Cloud Functions ont chacun leur fichier de verrouillage. Pour lister les mises à jour qui respectent les plages de versions déclarées :

```bash
pnpm outdated --compatible
pnpm --dir functions outdated --compatible
```

## Lancement en local

### Frontend seul

```bash
pnpm run serve
```

### Frontend + émulateurs Firebase

```bash
pnpm start
```

Cela lance :

- l'application Angular sur `http://localhost:4200`
- l'émulateur Auth sur le port `9099`
- l'émulateur Firestore sur le port `8080` avec import/export local de données
- l'émulateur Functions sur le port `5001`

## Scripts

| Commande                   | Description                                         |
| -------------------------- | --------------------------------------------------- |
| `pnpm start`               | App Angular + émulateurs Firebase                   |
| `pnpm run serve`           | App Angular seule                                   |
| `pnpm run serve:test`      | App avec configuration test                         |
| `pnpm run serve:prod`      | App avec configuration production                   |
| `pnpm run build`           | Build de production                                 |
| `pnpm run build:test`      | Build avec configuration test                       |
| `pnpm run watch`           | Build en mode watch                                 |
| `pnpm run test`            | Tests unitaires (Vitest)                            |
| `pnpm run test:coverage`   | Tests avec couverture de code                       |
| `pnpm run lint`            | Linting (ESLint)                                    |
| `pnpm run e2e`             | Tests end-to-end (Playwright)                       |
| `pnpm run e2e:ui`          | Tests E2E avec interface Playwright                 |
| `pnpm run test:rules`      | Tests des règles Firestore (émulateur)              |
| `pnpm run emulators`       | Démarre les émulateurs Auth, Firestore et Functions |
| `pnpm run emulators:stop`  | Stoppe les émulateurs                               |
| `pnpm run emulators:reset` | Redémarre les émulateurs                            |

## Tests

Installez Chromium pour les tests unitaires et end-to-end : `pnpm exec playwright install chromium`.

### Tests unitaires

- **Runner** : Vitest avec `@analogjs/vitest-angular`
- **Environnement** : navigateur Playwright (Chromium)
- **Couverture** : Istanbul (formats text, html, lcov)
- **Lancement** : `pnpm run test` ou `pnpm run test:coverage`

### Tests end-to-end

- **Framework** : Playwright
- **Navigateur** : Chromium
- **Parallélisation** : activée (`fullyParallel: true`)
- **Rapports** : HTML + captures d'écran et vidéos en cas d'échec
- **Lancement** : `pnpm run e2e` ou `pnpm run e2e:ui`
- **CI des pull requests** : Playwright utilise la configuration Angular `development` avec les émulateurs Firebase Auth, Firestore et Functions, sans dépendre de la base distante `test`.

### Tests des règles Firestore

- **Outil** : `@firebase/rules-unit-testing` + Vitest (`firestore.rules.test.ts`)
- **Lancement** : `pnpm run test:rules` (démarre l'émulateur Firestore automatiquement)

## Qualité & CI/CD

Firebase Hosting charge Angular DevKit et `jsonc-parser` depuis le projet : ces dépendances sont déclarées explicitement pour pnpm.

### Pull Requests

- **`pr-lint-test.yml`** : lint + tests unitaires + tests des règles Firestore + tests E2E + rapport Playwright (artifact 30 jours)
- **`firebase-hosting-pull-request.yml`** : build + déploiement preview Firebase

### Merge sur `main`

- **`firebase-hosting-merge.yml`** : lint + tests unitaires + E2E + tests des règles Firestore + build + déploiement des règles Firestore (bases `(default)` et `test`) + déploiement live Firebase

### Déploiement manuel des Firebase Functions

- **`firebase-functions-deploy.yml`** : build + déploiement des Firebase Functions depuis `main` (déclenchement manuel via GitHub Actions)

## Internationalisation

Les textes UI sont traduits via Transloco et les fichiers JSON dans `public/i18n` :

- `fr.json` — Français
- `eu.json` — Euskara (Basque)
- `en.json` — English
- `es.json` — Español

Convention projet : variables TypeScript en anglais, textes utilisateur traduits.

## Données & Firebase

- **Hébergement** : Firebase Hosting
- **Backend** : Firestore, Firebase Authentication et Cloud Functions (`europe-west1`, Node.js 22 pour les fonctions déployées)
- **Configuration** : `firebase.json`

### Modèle de données

```
Tournament
├── Teams[]
├── Series[]
│   ├── Poules[]
│   │   └── Games[]
│   └── Playoffs[]
│       └── Games[]
├── Users[] (admin/organizer, l'ID du document est le token)
├── Sessions[] (uid anonyme → token, privé)
└── TimeSlots[]
```

### Environnements

| Environnement | Firestore                      | Utilisation                             |
| ------------- | ------------------------------ | --------------------------------------- |
| `development` | Émulateur local (port 8080)    | Développement                           |
| `test`        | Base Firestore distante `test` | `serve:test` et E2E hors workflow de PR |
| `production`  | Base Firestore par défaut      | Production                              |

### Règles Firestore

- Définies dans `firestore.rules` et chargées via `firebase.json`.
- Les tournois en cours ou archivés, ainsi que les phases visibles et leurs matchs, sont consultables sans compte. Les documents des tournois en attente de validation et les phases masquées sont réservés aux admins et organisateurs.
- Un lien privé contient un jeton qui donne les droits de son rôle. Ne le partagez qu'avec le destinataire prévu.
- À l'ouverture du lien privé, l'application utilise **Firebase Authentication en mode anonyme** et associe la session Firebase au jeton du tournoi, sans inscription. La liste des accès est réservée aux admins.
- Les écritures de gestion nécessitent un accès encore valide. Seul un admin peut gérer les accès ou modifier la configuration du tournoi. Supprimer un accès révoque les droits associés, y compris pour les sessions existantes.
- Seuls les admins gèrent la structure du tournoi (équipes, séries, phases, créneaux, création et suppression de matchs). Les organisateurs peuvent modifier les résultats, la date, l'arbitrage et le commentaire des matchs existants, et faire avancer une équipe en phase finale.
- À la création d'un tournoi, son créateur peut initialiser l'accès admin tant que le tournoi est en attente de validation.
- Les poules et phases finales disposent d'un indicateur `hiddenFromVisitors`, répercuté sur leurs matchs. Les migrations de données ne font pas partie de l'installation ni du déploiement courant.

#### Matrice des droits

| Action                                                                    | Visiteur | Organisateur | Admin |
| ------------------------------------------------------------------------- | :------: | :----------: | :---: |
| Voir un tournoi publié, ses équipes et ses créneaux                       |    ✅    |      ✅      |  ✅   |
| Voir un tournoi en attente de validation, ou les phases et matchs masqués |    ❌    |      ✅      |  ✅   |
| Saisir le score, la date, les arbitres et le commentaire d'un match       |    ❌    |      ✅      |  ✅   |
| Faire avancer un vainqueur en phase finale                                |    ❌    |      ✅      |  ✅   |
| Changer les équipes d'un match (hors avancement) ou l'exempt              |    ❌    |      ❌      |  ✅   |
| Créer ou supprimer des matchs                                             |    ❌    |      ❌      |  ✅   |
| Gérer les équipes, séries, poules, phases finales et créneaux             |    ❌    |      ❌      |  ✅   |
| Masquer ou afficher une phase aux visiteurs                               |    ❌    |      ❌      |  ✅   |
| Modifier le tournoi (nom, description, statut)                            |    ❌    |      ❌      |  ✅   |
| Gérer les utilisateurs et les liens d'accès                               |    ❌    |      ❌      |  ✅   |
| Supprimer le tournoi                                                      |    ❌    |      ❌      |  ✅   |

Prérequis : activer le fournisseur **Anonyme** dans Firebase Console → Authentication → Sign-in method.

Les règles sont déployées automatiquement sur les bases `(default)` et `test` à chaque merge sur `main` (déclarées dans `firebase.json`). Déploiement manuel si besoin :

```bash
pnpm exec firebase deploy --only firestore:rules
```

Le compte de service GitHub Actions (`FIREBASE_SERVICE_ACCOUNT_TXAPELKETAK_AC529`) doit avoir le rôle **Firebase Rules Admin** (ou équivalent).

## Ressources

- Angular : https://angular.dev
- PrimeNG : https://primeng.org
- Tailwind CSS : https://tailwindcss.com
- NgRx Signals : https://ngrx.io/guide/signals
- Transloco : https://jsverse.gitbook.io/transloco
- Firebase : https://firebase.google.com/docs
- Playwright : https://playwright.dev
- Vitest : https://vitest.dev
