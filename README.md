# Txapelketak

Application web de gestion de tournois et de scores, pensée pour des organisateurs, administrateurs et observateurs, avec synchronisation temps réel via Firebase.

## Objectif

Txapelketak permet de :

- créer et configurer des tournois ;
- gérer joueurs/équipes, matchs, créneaux horaires et scores ;
- visualiser classements et résultats en temps réel ;
- administrer les tournois via un lien privé (sans inscription) ;
- exporter/importer les données au format YAML ;
- proposer une interface multilingue (fr, eu, en, es) avec thème clair/sombre.

## Fonctionnalités

- **3 types de tournois** : poules (groupes), phase finale (élimination directe), poules + phase finale
- **Accès sans compte** : lien public pour les observateurs ; lien privé avec jeton pour les administrateurs et organisateurs
- **Temps réel** : synchronisation instantanée des scores et classements via Firestore
- **Wizard de création** : assistant multi-étapes pour créer un tournoi
- **Gestion complète** : équipes, séries, poules, matchs, scores, créneaux horaires
- **Import/export YAML** : sauvegarde et restauration des données de tournoi
- **Descriptions Markdown** : les descriptions de tournoi supportent le format Markdown
- **4 langues** : français, basque (euskara), anglais, espagnol
- **Thème** : clair, sombre ou automatique

## Stack technique

| Catégorie       | Technologie                                                  |
| --------------- | ------------------------------------------------------------ |
| Framework       | Angular 22 (standalone components, lazy loading)             |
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

AngularFire utilise la préversion 22 du canal `next` avec le SDK Firebase 13. PrimeNG 21 reste inchangé et ne déclare pas de compatibilité officielle avec Angular 22.

## Structure du projet

```
src/app/
├── home/                    # Page d'accueil (features, tournois récents)
├── tournaments/
│   ├── list/                # Liste des tournois
│   ├── new/                 # Création (wizard multi-étapes)
│   ├── detail/              # Détail public d'un tournoi
│   └── types/               # Composants par type de tournoi
│       ├── poules/          #   Format poules (groupes)
│       ├── finale/          #   Format phase finale
│       ├── poules-finale/   #   Format combiné
│       └── shared/          #   Composants partagés (dashboard, games, poules-tab, teams)
├── admin/                   # Espace administration (accès par jeton)
│   └── types/
│       ├── admin-poules/    #   Admin poules
│       ├── admin-finale/    #   Admin phase finale
│       ├── admin-poules-finale/ # Admin combiné
│       └── shared/          #   Paramètres, utilisateurs, créneaux, import/export, suppression
├── shared/
│   ├── header/              # En-tête de l'application
│   ├── header-actions/      # Actions de l'en-tête
│   ├── role-badge/          # Badge de rôle utilisateur
│   ├── tournament-header/   # En-tête de tournoi
│   ├── tournaments-table/   # Tableau de tournois réutilisable
│   ├── pipes/               # Pipes (statut tournoi)
│   ├── router/              # Stratégie de titre dynamique
│   └── services/            # Firebase, Markdown, Transloco, Datepicker
├── store/                   # État applicatif (NgRx Signals)
│   ├── tournaments.store    #   Liste des tournois
│   ├── tournament-detail.store # Détail d'un tournoi
│   └── poules.store         #   Équipes, séries, créneaux, matchs
├── testing/                 # Utilitaires de test (providers Transloco)
├── app.config.ts            # Configuration de l'application
├── app.routes.ts            # Routes principales
└── app.ts                   # Composant racine

public/i18n/                 # Traductions (fr, eu, en, es)
e2e/                         # Tests end-to-end Playwright
functions/                   # Cloud Functions (projet pnpm distinct)
```

### Routes

| Route                               | Description                               |
| ----------------------------------- | ----------------------------------------- |
| `/`                                 | Page d'accueil                            |
| `/tournaments`                      | Liste des tournois                        |
| `/tournaments/new`                  | Création de tournoi                       |
| `/tournaments/:tournamentId`        | Vue publique d'un tournoi                 |
| `/tournaments/:tournamentId/:token` | Interface admin/organisateur (lien privé) |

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
