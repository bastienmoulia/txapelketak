# Txapelketak

Application web de gestion de tournois et de scores, pensée pour des organisateurs, administrateurs et observateurs, avec synchronisation temps réel via Firebase.

## Objectif

Txapelketak permet de :

- créer et configurer des tournois ;
- gérer joueurs/équipes, matchs, créneaux horaires et scores ;
- visualiser classements et résultats en temps réel ;
- administrer les tournois via un accès par jeton URL (sans inscription) ;
- exporter/importer les données au format YAML ;
- proposer une interface multilingue (fr, eu, en, es) avec thème clair/sombre.

## Fonctionnalités

- **3 types de tournois** : poules (groupes), phase finale (élimination directe), poules + phase finale
- **Accès par rôle via URL** : administrateur, organisateur, observateur — sans authentification classique
- **Temps réel** : synchronisation instantanée des scores et classements via Firestore
- **Wizard de création** : assistant multi-étapes pour créer un tournoi
- **Gestion complète** : équipes, séries, poules, matchs, scores, créneaux horaires
- **Import/export YAML** : sauvegarde et restauration des données de tournoi
- **Descriptions Markdown** : les descriptions de tournoi supportent le format Markdown
- **PWA** : installable sur mobile et desktop via service worker
- **4 langues** : français, basque (euskara), anglais, espagnol
- **Thème** : clair, sombre ou automatique

## Stack technique

| Catégorie       | Technologie                                      |
| --------------- | ------------------------------------------------ |
| Framework       | Angular 21 (standalone components, lazy loading) |
| UI              | PrimeNG 21 + PrimeIcons 7                        |
| CSS             | Tailwind CSS 4 + tailwindcss-primeui             |
| État            | NgRx Signals                                     |
| i18n            | Transloco                                        |
| Backend         | Firebase Hosting + Firestore                     |
| Markdown        | marked                                           |
| Import/Export   | js-yaml                                          |
| Utilitaires     | ngxtension                                       |
| Tests unitaires | Vitest + @analogjs/vitest-angular                |
| Tests E2E       | Playwright                                       |
| Qualité         | ESLint (TypeScript + CSS + HTML)                 |
| CI/CD           | GitHub Actions                                   |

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
```

### Routes

| Route                     | Description                                    |
| ------------------------- | ---------------------------------------------- |
| `/`                       | Page d'accueil                                 |
| `/tournaments`            | Liste des tournois                             |
| `/tournaments/new`        | Création de tournoi                            |
| `/tournaments/:id`        | Vue publique d'un tournoi                      |
| `/tournaments/:id/:token` | Interface admin/organisateur (accès par jeton) |

## Prérequis

- Node.js >= 24.15
- pnpm 12.25.1 (via Corepack ou installé séparément)
- Firebase CLI (optionnel, recommandé pour l'émulation locale)

## Installation

Si Corepack est installé, activez-le avec `corepack enable`, puis :

```bash
pnpm install --frozen-lockfile
```

Pour utiliser les Firebase Functions en local ou les déployer :

```bash
pnpm run functions:install --frozen-lockfile
pnpm run functions:build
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

### Tests unitaires

- **Runner** : Vitest avec `@analogjs/vitest-angular`
- **Environnement** : navigateur Playwright (Chromium)
- **Couverture** : Istanbul (formats text, html, lcov)
- **Lancement** : `pnpm run test` ou `pnpm run test:coverage`

### Tests end-to-end

- **Framework** : Playwright
- **Navigateur** : Chromium (Firefox et WebKit disponibles en CI merge)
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

- **`firebase-hosting-merge.yml`** : lint + tests unitaires + E2E (multi-navigateurs) + tests des règles Firestore + build + déploiement des règles Firestore (bases `(default)` et `test`) + déploiement live Firebase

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

- **Hébergement** : Firebase Hosting (région `europe-west1`)
- **Base de données** : Firestore (émulé en local, base `test` séparée en CI)
- **Configuration** : `firebase.json`

### Modèle de données

```
Tournament
├── Teams[]
├── Series[]
│   └── Poules[]
│       └── Games[]
├── Users[] (admin/organizer, l'ID du document est le token)
├── Sessions[] (uid anonyme → token, privé)
└── TimeSlots[]
```

### Environnements

| Environnement | Firestore                   | Utilisation   |
| ------------- | --------------------------- | ------------- |
| `development` | Émulateur local (port 8080) | Développement |
| `test`        | Base Firestore `test`       | CI / E2E      |
| `production`  | Base Firestore par défaut   | Production    |

### Règles Firestore

- Définies dans `firestore.rules` et chargées via `firebase.json`.
- Lectures publiques des tournois publiés et des phases visibles (URL publique, sans compte).
- Les tournois en attente de validation et les poules/playoffs masqués sont réservés aux admins et organisateurs.
- Les tokens sont les IDs des documents `tournaments/{id}/users/{token}` : lisibles si on connaît le token, jamais listables publiquement.
- À l'ouverture de l'URL privée, l'app se connecte en **authentification anonyme** Firebase (invisible pour l'utilisateur) et écrit `tournaments/{id}/sessions/{uid} = { token }`.
- Toute écriture exige une session pointant vers un utilisateur existant du tournoi ; la gestion des utilisateurs et du tournoi est réservée au rôle `admin`.
- Seuls les admins gèrent la structure du tournoi (équipes, séries, phases, créneaux, création et suppression de matchs). Les organisateurs peuvent modifier les résultats, la date, l'arbitrage et le commentaire des matchs existants, et faire avancer une équipe en phase finale.
- Supprimer un utilisateur révoque immédiatement ses droits.
- Les comptes admin déjà migrés depuis l'ancienne collection `users` doivent être vérifiés manuellement par comparaison avec des liens admin de confiance.
- Le créateur d'un tournoi peut créer le premier admin tant que le tournoi est en `waitingValidation`.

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

Les anciennes poules, phases finales et matchs auxquels le champ `hiddenFromVisitors` manque doivent recevoir la valeur cohérente avant la publication des nouvelles règles :

```bash
cd functions
pnpm run migrate:users                      # simulation, n'écrit rien
pnpm run migrate:users --apply              # copie les utilisateurs
pnpm run migrate:users --apply --delete-old # copie + supprime l'ancienne collection
npm run migrate:phase-visibility                         # simulation
npm run migrate:phase-visibility -- --apply              # normalise les indicateurs manquants ou incohérents
```

Cette migration préserve les phases masquées (`true`), rend visibles les phases historiques sans indicateur (`false`) et synchronise la visibilité des matchs avec leur phase. Ajouter `--database=test` pour la base `test`.

## Ressources

- Angular : https://angular.dev
- PrimeNG : https://primeng.org
- Tailwind CSS : https://tailwindcss.com
- NgRx Signals : https://ngrx.io/guide/signals
- Transloco : https://jsverse.gitbook.io/transloco
- Firebase : https://firebase.google.com/docs
- Playwright : https://playwright.dev
- Vitest : https://vitest.dev
