# Vision produit

> Ce document décrit le périmètre visé, pas l’état livré. Les fonctionnalités déjà disponibles sont répertoriées dans le [README](../README.md) ; vérifier le code avant de présenter un objectif comme réalisé.

## Objectif

Txapelketa aide les organisateurs à préparer et suivre des tournois, saisir des résultats fiables et rendre leur progression facile à consulter. La gestion doit rester simple, les données cohérentes et les modifications importantes traçables.

## Identité

Garder le nom Txapelketa et une identité courte, accessible et indépendante d’un sport particulier.

## Utilisateurs et accès

- **Observateur** : consulte les matchs, les résultats et les classements publics.
- **Organisateur** : planifie et gère les matchs, les équipes et les scores.
- **Administrateur** : configure le tournoi et gère les accès des organisateurs.

L’accès ne repose pas sur la création d’un compte classique. Les liens privés donnent accès aux fonctions de gestion ; les droits doivent être vérifiés côté serveur, pas seulement dans l’interface.

## Fonctionnalités visées

### Tournois et participants

- Créer, modifier et archiver un tournoi ; un tournoi archivé reste consultable en lecture seule.
- Définir le format et les phases actives : poules, élimination directe, ou combinaison des deux.
- Gérer les joueurs ou équipes, individuellement ou en lot. Avant une suppression, expliquer son impact sur les matchs existants.
- Pour les poules, répartir les participants en groupes, gérer plusieurs séries et établir le classement de chaque groupe.
- Pour la phase finale, produire un tableau à élimination directe, avec une consolante facultative. Pour un format combiné, qualifier les meilleurs participants des groupes.

### Matchs et résultats

- Planifier les matchs manuellement ou automatiquement et suivre leur état : à venir, en cours, terminé ou annulé.
- Valider les scores selon le format retenu et les bornes du tournoi.
- Permettre l’annulation ou la correction d’un score avec un commentaire obligatoire et conserver l’historique avant/après, avec auteur et date.

### Classements et statistiques

- Présenter les classements par groupe, général et final.
- Rendre les règles de départage configurables ; prévoir une base générique (points, différence, confrontations directes) et indiquer les critères appliqués.
- Présenter les statistiques des participants et du tournoi, notamment les matchs joués, victoires, défaites, points, progression et meilleurs résultats.

### Import, export et audit

- Exporter et restaurer les données complètes d’un tournoi au format YAML.
- Évaluer l’export PDF des classements et des résultats.
- Tracer les actions sensibles, notamment les créations, suppressions et modifications de score ; permettre de consulter le journal par date, type d’action et utilisateur.

## Qualité d’usage

- Guider la création d’un tournoi dans un assistant court.
- Faciliter la consultation des matchs avec des filtres rapides par groupe, état et participant.
- Simplifier la saisie des scores, avec validation immédiate et raccourcis clavier adaptés.
- Proposer un suivi public en direct des scores, classements et états des matchs.
- Prendre en charge le clavier, un contraste suffisant et une interface compréhensible dans les langues `fr`, `eu`, `en` et `es`.

## Fiabilité et performance

- Protéger les écritures critiques par les contrôles d’accès et les mécanismes transactionnels adaptés.
- Tester les règles de classement, la validation des scores, les parcours de création et de sauvegarde avec des volumes de données variés.
- Traiter une réponse inférieure à 300 ms pour les actions courantes comme un objectif à mesurer et préciser ; les exports lourds en sont exclus. Ce seuil n’est pas une garantie de performance actuelle.

## Orientation technique

La direction est une application Angular organisée par domaine, avec Firebase pour l’hébergement et les données de tournoi, une synchronisation en temps réel et des règles d’accès par rôle. Les détails et versions actuellement utilisés sont documentés dans le [README](../README.md) et les manifestes ; cette vision ne remplace pas ces sources.
