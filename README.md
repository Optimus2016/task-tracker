# Liste de courses

Application web de liste de courses partagée en temps réel (version bêta).

## Organisation

| Fichier | Rôle |
|---|---|
| `src/liste.js` | Objet Liste : créer, modifier, supprimer |
| `src/suivi.js` | Objet Suivi : cocher, décocher |
| `src/stockage.js` | Conservation des données (à remplacer si vous changez de solution) |
| `src/index.js` | Serveur : reçoit les actions et prévient tous les écrans |
| `public/` | Pages affichées dans le navigateur |
| `wrangler.jsonc` | Configuration Cloudflare |

## Tester sur un ordinateur

Il faut Node.js 22 ou plus récent.

    npm install
    npm run dev

Ouvrez l'adresse affichée dans deux fenêtres pour voir la synchronisation.

## Mettre en ligne

1. Déposez le contenu de ce dossier dans un dépôt GitHub privé.
2. Dans Cloudflare : Workers & Pages > Create application > Import a repository.
3. Choisissez le dépôt, puis Save and Deploy. Le nom du projet doit rester `liste-courses`.

Ensuite, chaque modification envoyée sur GitHub est mise en ligne automatiquement.

## Limite de la bêta

Il n'y a pas d'authentification : toute personne qui a l'adresse peut voir et modifier les listes.
