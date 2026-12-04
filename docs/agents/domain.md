# Documentation du domaine

Utiliser ce guide lors d’un travail de modélisation du domaine ou lorsqu’une évolution fixe un terme ou une décision structurante.

## Vocabulaire

- Consulter d’abord le code et le README pour reprendre les termes réellement employés.
- Créer `GLOSSARY.md` à la racine uniquement lorsqu’un terme partagé est stabilisé et mérite une définition durable. Ajouter les termes nécessaires, leurs distinctions et les synonymes à éviter ; ne pas créer un fichier vide ou un glossaire préventif.
- Une fois créé, employer les termes du glossaire dans les noms de concepts, tests, issues et propositions.

## Décisions d’architecture

- Créer un ADR dans `docs/adr/` uniquement lorsqu’une décision est prise et qu’il est utile d’en conserver le contexte, les options et les conséquences. Ne pas enregistrer une simple piste comme décision adoptée.
- Avant de modifier une décision documentée, lire les ADR qui concernent le sujet et signaler explicitement tout conflit qui n’a pas été résolu.
- Pour un dépôt organisé ultérieurement en plusieurs contextes, documenter une décision au niveau où elle s’applique et garder les termes locaux près de leur contexte.
