# Architecture de RentEase

## Objectifs

RentEase privilégie la cohérence métier, l’isolation des organisations, la
traçabilité et une évolution progressive. Le socle reste un monolithe modulaire
afin de conserver des transactions simples sans imposer prématurément le coût
de microservices.

Les propriétés recherchées sont :

- PostgreSQL comme source de vérité transactionnelle ;
- frontières métier et adaptateurs externes explicites ;
- autorisation recalculée côté API pour chaque ressource ;
- fichiers privés, versionnés et accessibles après contrôle du périmètre ;
- traitements asynchrones idempotents et observables ;
- assistance IA facultative et supervisée ;
- déploiements reproductibles sans secret dans le dépôt.

## Vue d’ensemble

```mermaid
flowchart LR
  U[Gestionnaire ou locataire] -->|HTTPS en production| G[Passerelle nginx]
  G --> W[Interface Next.js]
  G --> A[API NestJS]
  W -->|rendu serveur interne| A
  A --> P[(PostgreSQL)]
  A --> R[(Redis)]
  R --> Q[Worker]
  Q --> P
  A --> S[Port de stockage objet]
  S --> M[(MinIO / S3 privé)]
  Q -->|si activé, données minimisées| AI[Fournisseur IA]
```

nginx est le seul service publié par Compose. PostgreSQL, Redis et MinIO sont
sur le réseau interne `data`. La console MinIO est désactivée et aucun port de
stockage n’est publié sur l’hôte.

## Conteneurs et responsabilités

| Conteneur | Responsabilité | État durable |
| --- | --- | --- |
| `gateway` | routage, limites et en-têtes défensifs | aucun |
| `web` | interface Next.js, responsive et accessibilité | aucun |
| `api` | cas d’usage, autorisation, transactions et audit | PostgreSQL |
| `worker` | tâches asynchrones et assistance IA | PostgreSQL / Redis |
| `migrate` | migrations versionnées puis arrêt | PostgreSQL |
| `postgres` | données métier et journal transactionnel | `postgres_data` |
| `redis` | file de travaux et données éphémères | `redis_data` |
| `minio` | objets S3 privés | `minio_data` |
| `minio-init` | buckets, versioning et compte applicatif, puis arrêt | aucun |

`migrate` et `minio-init` sont des tâches bloquantes. L’API ne démarre qu’après
leur succès. Redis ne doit jamais être l’unique emplacement d’une information
métier.

## Modules métier

| Module | Responsabilité et invariants |
| --- | --- |
| Identity & Access | comptes, sessions, rôles et périmètres |
| Portfolio | immeubles, étages, logements, médias et disponibilité |
| Leases | contrats, occupation exclusive et cycle de vie |
| Billing | échéances, paiements, rapprochement et historique |
| Claims | demandes, SLA, affectation, rendez-vous, conversation et chronologie |
| Documents | PDF, versions, stockage et validation |
| Dashboard | projections de lecture et indicateurs déterministes |
| AI Assistance | demandes IA, résultats et revue humaine |
| Audit | acteur, action, ressource, résultat et corrélation |

Les contrôleurs traduisent HTTP et appliquent les politiques de rôle. Les
services orchestrent les cas d’usage. Les règles indépendantes du transport,
comme les machines d’état ou le calcul de délai, restent testables séparément.
Les intégrations sont placées derrière des ports afin qu’un fournisseur puisse
être remplacé sans réécrire le domaine.

## Modèle métier essentiel

```mermaid
erDiagram
  ORGANIZATION ||--o{ BUILDING : possède
  BUILDING ||--o{ FLOOR : contient
  FLOOR ||--o{ PROPERTY : organise
  PROPERTY ||--o{ LEASE : fait_objet
  USER ||--o{ LEASE : occupe
  LEASE ||--o{ PAYMENT : reçoit
  LEASE ||--o{ CLAIM : autorise
  CLAIM ||--o{ CLAIM_EVENT : trace
  CLAIM ||--o{ AI_ASSISTANCE : reçoit
  LEASE ||--o{ LEASE_DOCUMENT : documente
  LEASE_DOCUMENT ||--o{ SIGNATURE_REQUEST : valide
```

Les contraintes critiques sont protégées dans l’application et la base :

- un seul contrat actif par logement ;
- montants décimaux et devise explicite ;
- réclamation créée uniquement pour un contrat autorisé ;
- transitions de contrats, paiements et demandes via machines d’état ;
- données toujours filtrées par organisation et, pour un locataire, par
  appartenance ;
- action sensible et changement de statut accompagnés d’une trace d’audit.

## Réclamations, chronologie et SLA

Le délai affiché est une donnée métier calculée à partir de la priorité et de la
configuration applicable. Il ne s’agit pas d’une estimation produite par l’IA.

Une réclamation peut conserver :

- son origine, sa priorité et son échéance ;
- ses transitions de statut ;
- son responsable et un rendez-vous planifié ;
- les messages entre acteurs autorisés ;
- la confirmation et le résumé de résolution ;
- les suggestions IA et la décision humaine correspondante.

Chaque transition écrit un événement horodaté. L’interface construit la
chronologie à partir de ces événements ; elle ne doit pas fabriquer un état
absent de la base.

## Documents et stockage objet

### Port S3 et adaptateur MinIO

Le domaine dépend de `ObjectStoragePort`, pas directement du SDK MinIO. Son
adaptateur actuel utilise l’API S3 et reçoit sa configuration à l’exécution :

```text
MINIO_ENDPOINT
MINIO_ACCESS_KEY
MINIO_SECRET_KEY
MINIO_BUCKET_DOCUMENTS
MINIO_BUCKET_MEDIA
MINIO_BUCKET_SIGNATURES
```

Le compte de l’API est distinct du compte root et limité aux trois buckets.
`minio-init` rend les buckets privés et active le versioning S3 sur
`documents` et `signatures`. Aucun droit d’administration ou de suppression
définitive d’une ancienne version n’est accordé à l’application.

L’adaptateur permet de remplacer le MinIO mono-hôte par un stockage S3 maintenu
sans modifier les cas d’usage, à condition de conserver les contrats de
confidentialité, versioning, intégrité et erreur.

### Photos des logements

`PropertyMedia` accepte deux sources présentées par le même contrat API :

- `EXTERNAL_URL` pour une couverture HTTPS temporaire dont l’hôte appartient à
  `PROPERTY_MEDIA_REMOTE_HOSTS` ;
- `MINIO` pour un fichier privé relié à `StoredFile`.

Les réponses du domaine ne contiennent jamais `storageKey`, bucket ou
identifiant interne de fichier. Une photo privée est diffusée par
`GET /properties/:propertyId/media/:mediaId/content` après contrôle du rôle, de
l’organisation et du bail. L’import limite les fichiers à 10 Mo, compare le
MIME déclaré aux octets réels, calcule SHA-256 puis crée l’objet et ses
métadonnées de façon compensable.

Le frontend utilise une seule galerie. Une URL externe passe par
l’optimisation d’images Next.js avec un hostname strict ; une image privée est
chargée directement depuis la route authentifiée de même origine afin de
conserver le cookie de session.

### PDF versionné

La génération d’un document locatif suit ce flux :

1. vérifier le rôle et l’accès au contrat ;
2. rendre le PDF côté serveur à partir des données transactionnelles ;
3. calculer son empreinte SHA-256 ;
4. déposer l’objet dans le bucket privé de documents ;
5. créer en transaction la métadonnée, la version métier et la version du
   modèle de PDF ;
6. écrire l’événement d’audit.

La version métier du document et le versioning S3 sont complémentaires. La
première explique au client quelle édition est active ; le second facilite la
récupération après écrasement ou suppression accidentelle. Aucun des deux ne
remplace une sauvegarde hors site.

Le téléchargement passe par l’API après autorisation. Les noms d’objet ne sont
pas des autorisations et les buckets ne sont jamais publics.

### Accusé interne et signature certifiée

`SignatureProviderPort` sépare le cycle documentaire du fournisseur de
signature. L’implémentation actuelle,
`InternalAcknowledgementProvider`, enregistre :

- les participants attendus ;
- leur accusé, sa date et l’empreinte du document ;
- le statut de la demande ;
- une preuve explicitement qualifiée `ACKNOWLEDGEMENT_ONLY`.

Cet accusé prouve une action dans RentEase, mais **ne constitue pas une
signature électronique certifiée**.

Un fournisseur certifié doit être ajouté comme nouvel adaptateur. Sa mise en
production exige au minimum vérification d’identité, webhooks authentifiés,
idempotence, récupération de l’artefact signé et de son dossier de preuve,
contrôle du statut final, conservation réglementaire et validation juridique
locale. L’interface ne peut employer le mot « signature certifiée » que lorsque
ce fournisseur et ces preuves sont réellement actifs.

## Assistance IA

L’API réserve une demande versionnée puis publie une tâche Redis. Le worker
minimise les données, appelle le fournisseur configuré, valide une réponse
structurée et conserve le modèle, la version de consigne et le résultat. Une
personne accepte, corrige ou rejette la suggestion.

La clé fournisseur est uniquement injectée à l’exécution :

```text
AI_ENABLED
AI_PROVIDER
AI_MODEL
GEMINI_MODEL
GEMINI_API_KEY
```

`GEMINI_API_KEY` n’est jamais exposée au navigateur, copiée dans une image ou
journalisée. La clé communiquée pendant la conception est considérée compromise
et doit être révoquée. Chaque environnement possède sa propre clé, avec
propriétaire, quota, alerte et procédure de rotation. `AI_ENABLED=false`
maintient l’application utilisable sans fournisseur.

Voir [AI.md](AI.md) pour le contrat de sortie, le repli et l’évaluation.

## Autorisation

L’authentification établit l’identité ; chaque cas d’usage vérifie ensuite le
rôle, l’organisation et l’appartenance à la ressource :

- un gestionnaire reste dans son organisation ;
- un locataire ne lit que son profil, son contrat, ses paiements, ses demandes
  et ses documents ;
- listes, statistiques, téléchargements et recherches appliquent les mêmes
  filtres ;
- un identifiant transmis par le navigateur n’est jamais une preuve d’accès.

Des tests négatifs couvrent les accès horizontaux et verticaux, notamment les
documents et les agrégats du tableau de bord.

## Interface

L’interface utilise une architecture d’information unique. Le rôle détermine
les données et actions disponibles ; la page et la largeur disponible
déterminent la densité. Il n’existe pas deux moteurs de navigation ou deux
logiques métier parallèles.

Les composants consomment des tokens CSS sémantiques. Les états ne reposent
jamais sur la couleur seule. Contraste, clavier, focus visible, zoom et
réduction des animations visent WCAG 2.2 AA.

## Observabilité et sauvegarde

Chaque requête et tâche reçoit un identifiant de corrélation. Les journaux
structurés excluent mots de passe, jetons, clés fournisseur, contenu intégral
des documents et texte privé envoyé à l’IA.

Les indicateurs d’exploitation couvrent :

- erreurs et latence HTTP ;
- saturation PostgreSQL ;
- profondeur, âge et échecs des tâches Redis ;
- santé et capacité du stockage objet ;
- documents générés, validations en échec et restaurations ;
- coût, latence et taux de repli IA.

Une sauvegarde cohérente associe PostgreSQL aux objets S3 correspondant à la
même fenêtre. Elle est chiffrée hors hôte et régulièrement restaurée en test.
Le versioning d’objet ne protège ni d’une panne d’hôte ni d’une suppression
administrative.

## Déploiement et montée en charge

Compose fournit un environnement mono-hôte reproductible, pas une plateforme
hautement disponible. Le chemin de production est :

1. choisir des services PostgreSQL, Redis et S3 maintenus selon le SLA ;
2. injecter les secrets depuis un gestionnaire dédié ;
3. terminer TLS et répliquer web, API et worker ;
4. exécuter les migrations et initialisations comme tâches contrôlées ;
5. centraliser métriques, journaux, traces et alertes ;
6. tester restauration, perte de fournisseur et rotation des clés ;
7. extraire un module seulement si sa charge ou son rythme le justifie.

Toute migration destructive suit une stratégie
`expand → migrate → contract` compatible avec deux versions applicatives.
