# ADR-0001 — Monolithe modulaire comme architecture initiale

- Statut : accepté
- Date : 2026-07-26
- Décideurs : équipe RentEase

## Contexte

RentEase couvre des domaines fortement transactionnels : un bien, son contrat,
ses paiements et ses réclamations doivent rester cohérents. L'équipe doit livrer
et faire évoluer une première solution commerciale sans multiplier les
déploiements, les contrats réseau et les pannes partielles.

Le produit nécessite toutefois des frontières claires, une file asynchrone pour
l'IA et la possibilité d'extraire ultérieurement un domaine soumis à une charge
ou une gouvernance différente.

## Décision

Construire l'API NestJS comme un **monolithe modulaire** et conserver
PostgreSQL comme source de vérité unique.

Les modules initiaux sont Identity & Access, Portfolio, Leases, Billing, Claims,
Insights, AI Assistance et Audit. Chaque module possède un contrôleur, un
service d'application, des DTO validés et, lorsque nécessaire, des politiques
ou machines d'état extraites. Les frontières NestJS restent les façades
publiques ; les couches supplémentaires sont introduites quand la complexité le
justifie.

Les traitements lents ou externes sont confiés à un worker séparé. Leur
publication utilise une réservation SQL versionnée et un identifiant de tâche
idempotent ; une outbox transactionnelle est le durcissement prévu avant une
topologie multi-nœuds à garantie stricte. Cette séparation de processus ne
transforme pas le domaine IA en microservice autonome : le schéma métier et les
contrats restent gouvernés dans le même produit.

## Raisons

- les invariants inter-domaines restent atomiques et compréhensibles ;
- un déploiement applicatif et une migration coordonnée réduisent le risque
  opérationnel ;
- les tests d'intégration reproduisent plus facilement la réalité ;
- les frontières de code permettent le travail parallèle et préparent une
  extraction si elle devient justifiée ;
- le worker isole latence, coût et instabilité du fournisseur IA du chemin HTTP.

## Alternatives examinées

### Microservices dès le départ

Rejetés pour l'instant. Ils ajouteraient découverte, authentification
interservice, transactions distribuées, observabilité et compatibilité de
contrats sans besoin de charge ou d'organisation démontré.

### Application en couches techniques globales

Rejetée. Des dossiers globaux `controllers`, `services` et `repositories`
facilitent les dépendances transversales et rendent les règles métier difficiles
à localiser.

### Serverless par fonctionnalité

Non retenu comme architecture principale : les limites de durée, les connexions
SQL et la cohérence des transactions compliqueraient les principaux flux. Des
tâches isolées pourront l'utiliser plus tard si le fournisseur et le coût le
justifient.

## Conséquences

Positives :

- cohérence transactionnelle directe ;
- exploitation et débogage plus simples ;
- réutilisation contrôlée des primitives ;
- coût initial réduit ;
- extraction future guidée par des limites déjà explicites.

Négatives :

- mise à l'échelle de l'API par ensemble plutôt que par module ;
- discipline d'équipe indispensable pour préserver les frontières ;
- une mauvaise requête ou migration peut affecter plusieurs domaines ;
- les livraisons des modules restent coordonnées.

Mesures :

- règles d'import et tests d'architecture dans la CI ;
- propriétaires de modules et revue des façades publiques ;
- timeouts, limites de ressources et worker séparé ;
- migrations expand/migrate/contract et sauvegarde vérifiée ;
- métriques par module malgré le déploiement commun.

## Critères de réexamen

Réexaminer cette décision si au moins un signal mesuré apparaît durablement :

- profil de charge d'un module incompatible avec le reste ;
- cadence de livraison indépendante devenue un frein majeur ;
- exigences réglementaires ou d'isolation distinctes ;
- équipe autonome capable d'exploiter un service sur toute sa durée de vie ;
- disponibilité requise impossible à atteindre dans le déploiement commun.

Une extraction doit documenter propriété des données, contrat versionné,
idempotence, reprise, observabilité, sécurité et coût. Elle n'est pas déclenchée
uniquement parce qu'un module est volumineux.
