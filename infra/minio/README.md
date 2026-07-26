# Stockage objet RentEase

La composition démarre MinIO uniquement sur le réseau Docker interne `data`.
Elle ne publie ni l'API S3 ni une console d'administration sur l'hôte et
désactive l'interface navigateur. Le volume `minio_data` conserve les objets
entre les redémarrages.

`minio-init` peut être relancé sans dupliquer les ressources. Il :

- crée les buckets privés `media`, `documents` et `signatures ;
- active l'historique des versions pour `documents` et `signatures` ;
- crée un compte applicatif différent du compte root ;
- applique une politique limitée à la lecture, l'écriture et la suppression
  d'objets dans ces trois buckets. Elle n'autorise ni administration, ni
  création de bucket, ni suppression définitive d'une ancienne version.

L'API reçoit :

```text
MINIO_ENDPOINT=http://minio:9000
MINIO_ACCESS_KEY
MINIO_SECRET_KEY
MINIO_BUCKET_DOCUMENTS
MINIO_BUCKET_MEDIA
MINIO_BUCKET_SIGNATURES
```

## Vérification locale

Après avoir copié `.env.example` vers `.env` et remplacé les valeurs
`change-me` :

```powershell
docker compose up -d minio
docker compose run --rm minio-init
docker compose ps minio
docker compose logs minio-init
```

La dernière commande ne doit afficher aucun secret.

## Passage en production

### Image et exposition

L'image communautaire épinglée dans `.env.example` convient au développement
isolé, pas à une nouvelle production : le projet communautaire a été archivé
et ses dernières images sont concernées par des avis de sécurité publiés en
2026. Avant livraison, utiliser une distribution MinIO maintenue et corrigée,
épinglée par digest, vérifier sa licence et suivre ses avis de sécurité. MinIO
recommande AIStor `RELEASE.2026-04-14T21-32-45Z` ou une version ultérieure.
Conserver l'API sur un réseau privé et la console non publiée.

### Secrets

Ne pas utiliser `.env` comme coffre-fort. Injecter les deux identités depuis le
gestionnaire de secrets de la plateforme. Le root sert uniquement à
l'initialisation et aux opérations contrôlées ; l'application ne reçoit que
son compte limité. Générer des valeurs aléatoires d'au moins 32 caractères,
les séparer par environnement et organiser leur rotation.

Une relance de `minio-init` avec le même `MINIO_ACCESS_KEY` et un nouveau
`MINIO_SECRET_KEY` remplace le secret applicatif. Pour changer aussi l'access
key, basculer l'API puis révoquer explicitement l'ancien compte.

### Sauvegarde

Le volume et l'historique des versions ne remplacent pas une sauvegarde.
Copier régulièrement les objets vers un stockage chiffré, séparé de l'hôte et
protégé contre la suppression. Aligner cette copie avec la sauvegarde
PostgreSQL, car la base contient les références aux objets. Définir rétention,
RPO et RTO, surveiller chaque exécution et tester une restauration complète au
moins chaque trimestre.

### TLS

Le HTTP interne convient au Compose mono-hôte isolé. Si MinIO sort de cet hôte
ou traverse un réseau partagé, utiliser TLS entre l'API et le stockage,
valider la chaîne de certificats et remplacer `MINIO_ENDPOINT` par l'URL HTTPS
privée. Ne jamais désactiver la validation du certificat.

### Analyse des fichiers

Un fichier téléversé doit rester indisponible jusqu'à la fin d'une analyse
antivirus asynchrone. Contrôler aussi sa taille, son type réel et son nom, puis
supprimer ou isoler tout fichier refusé. L'interface utilisateur doit rester
simple : afficher par exemple « Analyse de sécurité en cours » ou « Ce fichier
ne peut pas être utilisé », sans mentionner MinIO, un bucket ou le moteur
antivirus.
