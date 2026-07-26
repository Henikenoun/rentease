# RentEase

RentEase réunit le pilotage d’un parc locatif, le suivi des immeubles et
logements, les contrats, les paiements, les réclamations et leurs documents.
L’objectif est simple : donner au gestionnaire une vue actionnable tout en
laissant au locataire une information claire, limitée à son propre dossier.

## Produit actuel

- **Tableau de bord** : occupation, encaissements, échéances et réclamations,
  avec des vues adaptées au rôle connecté.
- **Immeubles et logements** : immeubles, étages, unités, disponibilité et
  détail opérationnel du portefeuille.
- **Réclamations** : priorité, délai de service, responsable, rendez-vous,
  conversation, chronologie des changements et confirmation de résolution.
- **Documents locatifs** : génération PDF versionnée, téléchargement autorisé
  et suivi de validation.
- **Validation documentaire** : le fournisseur actuellement livré enregistre
  un accusé de réception interne. Il ne constitue pas une signature
  électronique certifiée. Un fournisseur qualifié doit être intégré et validé
  avant de présenter cette fonction comme une signature légale.
- **Assistant** : aide à formuler ou trier une demande, avec repli
  déterministe et validation humaine. Il ne décide ni d’une urgence réelle, ni
  d’un paiement, ni de la clôture d’un dossier.

L’interface est responsive, accessible au clavier et fondée sur des composants
et variables CSS réutilisables. Elle conserve une expérience cohérente plutôt
que de dupliquer le produit en modes globaux.

## Socle technique

- Next.js et TypeScript pour l’interface ;
- NestJS et un monolithe modulaire pour l’API ;
- worker Node.js et Redis pour les traitements asynchrones ;
- PostgreSQL 18.4 comme source de vérité transactionnelle ;
- MinIO derrière un port de stockage S3 remplaçable pour les fichiers privés ;
- nginx comme unique point d’entrée public ;
- Docker Compose pour le développement et l’exploitation mono-hôte.

Les décisions et limites sont détaillées dans :

- [l’architecture](docs/ARCHITECTURE.md) ;
- [la stratégie produit](docs/PRODUCT_STRATEGY.md) ;
- [la sécurité](docs/SECURITY.md) et [l’assistance IA](docs/AI.md) ;
- [le plan d’acceptation](docs/ACCEPTANCE.md) ;
- [le parcours de présentation client](docs/PRESENTATION_CLIENT.md) ;
- [l’ADR du monolithe modulaire](docs/adr/0001-monolithe-modulaire.md).

## Démarrage local avec Docker

Pré-requis : Docker Engine 26+, Compose v2 et au moins 4 Gio de mémoire.

1. Créer la configuration locale :

   ```powershell
   Copy-Item .env.example .env
   ```

2. Remplacer chaque valeur `change-me`. Pour produire un secret aléatoire :

   ```powershell
   [Convert]::ToHexString([Security.Cryptography.RandomNumberGenerator]::GetBytes(32)).ToLower()
   ```

   Les identifiants root MinIO, applicatifs MinIO, JWT et Redis doivent tous
   être distincts.

3. Conserver `AI_ENABLED=false` tant qu’une nouvelle clé fournisseur n’a pas
   été créée. La clé communiquée pendant la conception doit être révoquée. La
   nouvelle valeur est injectée avec `GEMINI_API_KEY` dans `.env` en local et
   depuis un gestionnaire de secrets en production ; elle n’entre jamais dans
   Git, une image ou le bundle web.

4. Valider puis démarrer :

   ```powershell
   docker compose config --quiet
   docker compose up --build -d
   docker compose ps
   ```

`migrate` applique les migrations. `minio-init` crée de façon idempotente les
buckets privés et le compte applicatif avant le démarrage de l’API. Les buckets
de documents et de signatures ont leur historique de versions activé.

L’application est disponible sur <http://localhost:8080>. Aucun port
PostgreSQL, Redis, MinIO, API, Next.js ou console MinIO n’est publié sur l’hôte.

Le fichier d’exemple utilise `NODE_ENV=development` et
`COOKIE_SECURE=false` uniquement pour le HTTP local. Pour un domaine réel,
terminer HTTPS en amont puis imposer `NODE_ENV=production`,
`COOKIE_SECURE=true`, `SWAGGER_ENABLED=false` et une origine CORS exacte.

Pour suivre le démarrage :

```powershell
docker compose logs -f --tail=200 migrate minio minio-init api worker web gateway
```

## Préparer l’environnement showcase

Le jeu showcase est un outil d’exploitation destiné aux rendez-vous et aux
recettes internes. Il ne doit pas apparaître comme un mode, un menu ou une
fonction du produit présenté au client.

Dans un environnement isolé, après avoir défini explicitement
`SEED_MANAGER_PASSWORD` et `SEED_TENANT_PASSWORD` :

```powershell
docker compose run --rm migrate npm run seed:showcase
```

Le seed est idempotent et crée des données synthétiques cohérentes pour les
parcours réellement disponibles. Ne pas l’exécuter sur une organisation client
et ne jamais substituer ces données à une migration de données réelles. Le
parcours recommandé est décrit dans
[docs/PRESENTATION_CLIENT.md](docs/PRESENTATION_CLIENT.md).

Chaque logement reçoit une couverture HTTPS temporaire autorisée. Depuis la
fiche d’un bien, le gestionnaire peut ensuite importer un JPEG, PNG, WebP ou
AVIF dans le stockage privé ; l’image importée devient la couverture sans que
le bucket ou la clé objet ne soit exposé au navigateur.

## Commandes courantes

```powershell
npm run build
npm run lint
npm run test
npm run typecheck
docker compose restart api worker web
docker compose down
```

`docker compose down` conserve les volumes. `docker compose down --volumes`
efface les données ; ne l’utiliser que sur un environnement jetable après
vérification d’une sauvegarde restaurable.

## Sauvegarde et restauration

Exemple de sauvegarde PostgreSQL locale :

```powershell
New-Item -ItemType Directory -Force backups
docker compose exec postgres sh -lc 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc -f /tmp/rentease.dump'
docker compose cp postgres:/tmp/rentease.dump ./backups/rentease.dump
docker compose exec postgres rm -f /tmp/rentease.dump
```

Avant une restauration, tester la sauvegarde sur une base isolée et placer
l’application en maintenance :

```powershell
docker compose cp ./backups/rentease.dump postgres:/tmp/rentease-restore.dump
docker compose exec postgres sh -lc 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner /tmp/rentease-restore.dump'
docker compose exec postgres rm -f /tmp/rentease-restore.dump
```

La base contient les références, versions et empreintes des objets S3. Une
sauvegarde complète doit donc associer la copie PostgreSQL à une copie
chiffrée, hors hôte et cohérente des buckets MinIO. Le volume et le versioning
ne remplacent pas une sauvegarde. Les opérations MinIO, la rotation des secrets
et le TLS sont décrits dans
[infra/minio/README.md](infra/minio/README.md).

## Limites de l’environnement Compose

Cette composition est production-like mais non hautement disponible. Elle
fonctionne sur un seul hôte, sans bascule automatique, réplication PostgreSQL,
Redis redondant, gestionnaire central de secrets ni terminaison TLS.

Une production soumise à un SLA requiert au minimum :

- PostgreSQL, Redis et stockage objet maintenus avec une stratégie de reprise ;
- plusieurs réplicas applicatifs derrière HTTPS ;
- un gestionnaire de secrets et des images approuvées, épinglées par digest ;
- supervision, alertes, journaux et traces centralisés ;
- sauvegardes chiffrées hors site et exercices de restauration ;
- un fournisseur de signature certifié si cette portée juridique est vendue.
