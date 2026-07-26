# RentEase API

API NestJS 11 multi-organisation. Toutes les routes sont préfixées par `/api`;
Swagger est disponible sur `/api/docs` quand `SWAGGER_ENABLED=true`.

## Démarrage

```sh
npm ci
npx prisma generate
npm run migration:run
npm run seed
npm run start:dev
```

Le seed local crée l’organisation `demo-rentease` avec :

- gestionnaire : `manager@demo.rentease.tn` / `RentEase!Demo2026`
- locataire : `tenant@demo.rentease.tn` / `Tenant!Demo2026`

Ces valeurs ne sont acceptées que hors production. En production,
`SEED_MANAGER_PASSWORD` et `SEED_TENANT_PASSWORD` sont obligatoires.

## Routes principales

- `POST /api/auth/login`, `POST /api/auth/refresh`,
  `POST /api/auth/logout`, `GET /api/auth/me`, `GET /api/auth/csrf`
- `GET /api/users`, `POST /api/users/tenants`,
  `PATCH /api/users/tenants/:id/status`
- `GET|POST /api/properties`, `GET|PATCH /api/properties/:id`
- `GET|POST /api/properties/:propertyId/media`,
  `DELETE /api/properties/:propertyId/media/:mediaId`
- `GET|POST /api/leases`, `GET /api/leases/:id`,
  `PATCH /api/leases/:id/status`
- `GET|POST /api/payments`, `GET /api/payments/:id`,
  `PATCH /api/payments/:id/status`
- `GET|POST /api/claims`, `GET|PATCH /api/claims/:id`
- `POST /api/ai/claims/:claimId/triage`, `GET /api/ai/status`
- `GET /api/dashboard`, `GET /api/health`, `GET /api/health/live`

Les listes sont paginées sous la forme
`{ data, meta: { page, limit, total, pages } }`.

## Sécurité et limites intentionnelles

L’authentification navigateur utilise des cookies access/refresh `HttpOnly`;
les refresh tokens sont hashés avec Argon2 puis rotés. Les mutations utilisant
les cookies doivent envoyer `x-csrf-token`. Les API de connexion, d’IA et les
routes générales ont des quotas distincts.

Les routes média gèrent uniquement des métadonnées validées. Le téléversement,
le scan antivirus et les URL signées doivent être fournis par un adaptateur de
stockage objet. L’API ne contient pas de client Gemini : elle ne transmet que
le payload minimal à BullMQ. Sans worker, le job reste en attente et la réponse
annonce explicitement le mode `DEGRADED`; aucune suggestion n’est envoyée ou
appliquée automatiquement.

Le Docker Compose mono-hôte est adapté à un pilote ou une petite production,
pas à de la haute disponibilité. Les sauvegardes PostgreSQL, TLS, secrets
externes, scan d’images et supervision doivent être fournis par la plateforme
de déploiement.
