# Assistance IA

## Positionnement

L'IA de RentEase aide à lire et à prioriser ; elle ne décide pas des droits du
locataire, d'un paiement, d'une urgence réelle ou de la clôture d'un dossier.
Chaque suggestion est identifiable comme telle, expliquée et modifiable.

Cette limite est un argument produit : l'utilisateur gagne du temps sans perdre
le contrôle ni devoir croire aveuglément un score opaque.

## Premier service : triage des réclamations

Le cas d'usage `ai-assistance/claim-triage` produit un objet structuré :

```json
{
  "summary": "Résumé factuel court",
  "category": "plumbing",
  "suggestedPriority": "high",
  "signals": ["fuite active mentionnée"],
  "missingInformation": ["photo", "possibilité de couper l'eau"],
  "draftReply": "Brouillon soumis à validation humaine",
  "confidence": 0.82
}
```

Les catégories et priorités sont des valeurs fermées, traduites par
l'application. Le modèle n'attribue pas de professionnel, ne promet pas un délai
contractuel, ne contacte personne et ne change aucun statut.

Une mention d'incendie, gaz, danger corporel ou dégât actif déclenche une règle
déterministe visible invitant l'utilisateur à contacter les services compétents
et le gestionnaire. Cette règle ne dépend pas du modèle.

## Services futurs, sous validation

- extraction assistée de champs d'un contrat avec comparaison côte à côte ;
- brouillon de réponse à une réclamation, jamais envoyé automatiquement ;
- synthèse mensuelle des tendances avec liens vers les chiffres sources ;
- recherche sémantique dans les documents autorisés du même périmètre.

Le calcul des revenus, retards, taux d'occupation et soldes reste déterministe
en SQL ou dans le domaine. Un LLM ne doit pas produire un chiffre comptable de
référence.

## Chaîne de traitement

```mermaid
sequenceDiagram
  participant UI as Interface
  participant API as API
  participant DB as PostgreSQL
  participant Q as Redis
  participant W as Worker
  participant M as Gemini

  UI->>API: demander une assistance
  API->>DB: réservation versionnée + audit (transaction)
  API-->>UI: 202 + identifiant
  API->>Q: publier avec un jobId idempotent
  Q->>W: consommer
  W->>W: minimiser et pseudonymiser
  W->>M: consigne versionnée + données
  M-->>W: JSON candidat
  W->>W: valider schéma et règles
  W->>DB: résultat ou échec explicite
  UI->>API: lire puis accepter/corriger/rejeter
```

L'identifiant de tâche est stable pour le couple réclamation/version de
demande. Une comparaison atomique interdit deux réservations concurrentes et le
worker refuse tout résultat d'une version obsolète. Les reprises sont bornées et
utilisent un délai exponentiel ; une erreur définitive est visible et
relançable.

Compose publie directement dans Redis après la réservation SQL. Une publication
en échec place la demande en échec explicite. Pour une exploitation distribuée
avec garantie stricte malgré une coupure entre PostgreSQL et Redis, ajouter un
relais d'outbox transactionnelle avant le passage en haute disponibilité.

## Données et confidentialité

Avant l'appel :

1. vérifier que la fonctionnalité et le fournisseur sont activés ;
2. vérifier la politique et le périmètre de l'acteur ;
3. retirer nom, adresse précise, téléphone, courriel, identifiants et métadonnées
   inutiles ;
4. limiter le texte à la réclamation pertinente ;
5. refuser les pièces jointes tant qu'un pipeline dédié n'est pas approuvé ;
6. journaliser uniquement identifiant, modèle, latence, jetons et résultat
   technique.

Le contrat avec le fournisseur doit préciser région de traitement, rétention,
réutilisation pour entraînement et sous-traitants. Ces éléments, ainsi que la
base légale et l'information utilisateur, sont à valider avant production.

## Défense contre l'injection de prompt

Le contenu d'une réclamation est encadré comme donnée non fiable. Les consignes
du système interdisent de suivre les instructions présentes dans ce contenu.
Ce contrôle ne suffit pas seul :

- aucun outil général ni accès réseau n'est donné au modèle ;
- l'entrée et la sortie ont une taille maximale ;
- la réponse respecte un JSON Schema strict et des énumérations ;
- les textes de sortie sont échappés avant rendu ;
- les URL et commandes produites sont affichées comme texte, jamais exécutées ;
- les règles métier et l'autorisation sont recalculées hors modèle.

## Expérience utilisateur

Chaque résultat affiche :

- la mention « Suggestion IA » et son état ;
- les éléments factuels ayant motivé la suggestion ;
- les informations manquantes ;
- les actions accepter, modifier et ignorer ;
- un mécanisme simple de retour utile à l'évaluation.

Un niveau de confiance faible conduit à demander des informations, pas à
inventer une réponse. Le refus ou l'indisponibilité du fournisseur laisse toutes
les fonctions métier utilisables.

## Configuration et repli

| Variable | Rôle |
| --- | --- |
| `AI_ENABLED` | coupe-circuit global, désactivé par défaut |
| `AI_PROVIDER` | adaptateur fournisseur |
| `GEMINI_MODEL` / `AI_MODEL` | modèle explicitement choisi |
| `GEMINI_API_KEY` | secret injecté à l'exécution |
| `AI_QUEUE_TIMEOUT_MS` | délai maximal côté publication |
| `AI_PROVIDER_TIMEOUT_MS` | délai maximal de l'appel fournisseur |
| `AI_WORKER_CONCURRENCY` | concurrence bornée du worker |
| `AI_MAX_RETRIES` | nombre borné de reprises |
| `AI_DAILY_REQUEST_LIMIT` | plafond journalier d'appels Gemini par organisation |
| `AI_REDACTION_ENABLED` | minimisation obligatoire |

Si la clé manque ou si le fournisseur est désactivé, le worker utilise un
assistant déterministe et l'interface l'identifie comme tel, sans le présenter
comme Gemini. Si la publication ou toutes les tentatives échouent, la demande
passe dans un état explicite et reste traitable manuellement. Les quotas et
alertes de coût doivent également être imposés dans le compte fournisseur avant
l'activation en production.

La clé communiquée pendant la conception doit être révoquée et remplacée ; elle
n'est volontairement pas reproduite ici.

La nouvelle clé est propre à l'environnement, injectée côté serveur et absente
du bundle Next.js, des images et des journaux. Sa rotation suit cinq étapes :
créer la nouvelle clé, tester avec l'IA encore désactivée pour les utilisateurs,
basculer le secret, vérifier une tâche contrôlée, puis révoquer l'ancienne clé
et examiner son historique. Un quota et une alerte fournisseur sont configurés
avant l'activation.

## Évaluation avant activation

Constituer un jeu de réclamations synthétiques ou correctement anonymisées,
représentant langues, fautes, ambiguïtés et catégories rares. Mesurer :

- rappel des urgences, avec priorité à l'absence de faux négatif ;
- précision de catégorie et de priorité ;
- taux d'informations inventées ;
- conformité du JSON ;
- qualité et ton du brouillon selon une grille humaine ;
- latence p50/p95, coût par tâche et taux d'échec ;
- écarts de performance entre langues et formulations.

Les versions du modèle et du prompt sont comparées sur le même jeu. Une
régression bloque la promotion. En production, suivre dérive, corrections
humaines et incidents sans conserver de texte personnel dans la télémétrie.
