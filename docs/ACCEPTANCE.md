# Plan d’acceptation

## Règle de décision

Une livraison est acceptable lorsque tous les critères critiques passent dans
un environnement reconstruit depuis le dépôt, qu’aucune vulnérabilité critique
ou élevée exploitable n’est ouverte et que chaque limite connue possède un
responsable et une échéance.

Chaque preuve associe : identifiant ci-dessous, version Git, environnement,
date, testeur et capture ou rapport automatisé. Une capture seule ne remplace
pas le test d’autorisation ou d’intégrité correspondant.

## Installation et exploitation

| ID | Critère observable | Criticité |
| --- | --- | --- |
| OPS-01 | `docker compose config --quiet` réussit avec un `.env` valide | critique |
| OPS-02 | `docker compose up --build -d` reconstruit un environnement vierge | critique |
| OPS-03 | `migrate` et `minio-init` terminent avec le code 0 avant l’API | critique |
| OPS-04 | seul le port gateway configuré, `8080` par défaut, est publié | critique |
| OPS-05 | PostgreSQL, Redis, MinIO, API et console MinIO restent non publiés | critique |
| OPS-06 | healthchecks, redémarrage applicatif et arrêt propre réussissent | majeur |
| OPS-07 | les journaux tournent et ne contiennent aucun secret ou document brut | critique |
| OPS-08 | une restauration isolée restitue les données PostgreSQL et les objets S3 associés | critique |
| OPS-09 | TLS, supervision, rotation des secrets et limites mono-hôte sont documentés | majeur |

## Stockage objet

| ID | Critère observable | Criticité |
| --- | --- | --- |
| OBJ-01 | les buckets média, documents et signatures existent après deux exécutions successives de `minio-init` | critique |
| OBJ-02 | les trois buckets refusent tout accès anonyme | critique |
| OBJ-03 | le versioning est actif sur documents et signatures | critique |
| OBJ-04 | le compte API diffère du root et ne peut ni créer un bucket ni administrer MinIO | critique |
| OBJ-05 | le compte API peut lire, écrire et supprimer un objet uniquement dans les buckets autorisés | critique |
| OBJ-06 | une panne S3 produit une erreur contrôlée sans métadonnée faussement réussie | critique |
| OBJ-07 | une copie hors hôte et son exercice de restauration sont consignés | majeur |

## Identité et autorisation

| ID | Étant donné / quand / alors | Criticité |
| --- | --- | --- |
| IAM-01 | compte valide / connexion / une session bornée est créée | critique |
| IAM-02 | identifiants faux répétés / connexion / réponse générique et limitation | critique |
| IAM-03 | locataire A / lecture de l’identifiant de B / refus sans donnée | critique |
| IAM-04 | locataire / route gestionnaire / réponse 403 | critique |
| IAM-05 | jeton expiré ou révoqué / appel / réponse 401 | critique |
| IAM-06 | changement de rôle / ancienne session / privilèges recalculés ou session invalidée | critique |
| IAM-07 | liste, statistique, recherche, export ou fichier / utilisateur limité / aucune donnée hors périmètre | critique |

## Portefeuille, contrats et paiements

| ID | Scénario d’acceptation | Criticité |
| --- | --- | --- |
| MET-01 | un immeuble contient ses étages et logements dans un ordre stable | majeur |
| MET-02 | le détail d’un immeuble n’expose aucune unité d’une autre organisation | critique |
| MET-03 | deux activations concurrentes sur le même logement : une seule réussit | critique |
| MET-04 | paiement avec contrat inexistant : refus sans écriture partielle | critique |
| MET-05 | activation puis clôture : occupation et contrat restent cohérents | critique |
| MET-06 | montant décimal et devise donnent le même total dans paiement et dashboard | critique |
| MET-07 | archivage conserve l’historique et les références auditables | majeur |

## Tableau de bord

| ID | Critère | Criticité |
| --- | --- | --- |
| DASH-01 | les indicateurs sont calculés depuis un ensemble connu et reproductible | critique |
| DASH-02 | le rôle locataire ne reçoit aucun agrégat de portefeuille gestionnaire | critique |
| DASH-03 | période, devise, état vide, chargement et erreur sont explicites | majeur |
| DASH-04 | occupation, encaissements et réclamations concordent avec leurs données sources | critique |
| DASH-05 | un indicateur indisponible n’est jamais remplacé par une valeur inventée | critique |

## Réclamations, chronologie et SLA

| ID | Scénario | Criticité |
| --- | --- | --- |
| CLM-01 | locataire avec contrat actif / création / dossier relié au bon logement | critique |
| CLM-02 | locataire sans contrat autorisé / création / refus sans écriture | critique |
| CLM-03 | transition interdite / mise à jour / état initial conservé | critique |
| CLM-04 | transition réussie / consultation / acteur, date et états apparaissent dans la chronologie | critique |
| CLM-05 | priorité donnée / consultation / échéance et état SLA sont déterministes | critique |
| CLM-06 | affectation, rendez-vous et message / modification / seuls les rôles autorisés agissent | critique |
| CLM-07 | résolution / confirmation / résumé et trace restent consultables | majeur |
| CLM-08 | délai dépassé / liste et dashboard / même dossier signalé sans promesse automatique | majeur |

## Documents et validation

| ID | Scénario | Criticité |
| --- | --- | --- |
| DOC-01 | gestionnaire autorisé / génération / PDF valide, privé et téléchargeable | critique |
| DOC-02 | deux générations du même type / consultation / versions métier distinctes sans écrasement | critique |
| DOC-03 | PDF généré / métadonnées / empreinte SHA-256, taille et version de modèle enregistrées | critique |
| DOC-04 | locataire du contrat / téléchargement / accès autorisé ; autre locataire / refus | critique |
| DOC-05 | demande de validation locale / affichage / mention explicite « accusé de réception, non certifié » | critique |
| DOC-06 | participant attendu / accusé / date, document et preuve interne sont audités | critique |
| DOC-07 | aucun écran, export ou API ne qualifie l’accusé interne de signature électronique certifiée | critique |
| DOC-08 | fournisseur certifié absent / parcours / aucune promesse de valeur juridique | critique |
| DOC-09 | fournisseur certifié futur / tests contractuels / webhook, idempotence, artefact et dossier de preuve sont vérifiés avant activation | critique |

## Interface, responsive et accessibilité

| ID | Critère | Criticité |
| --- | --- | --- |
| UX-01 | navigation et actions restent cohérentes entre dashboard, immeubles, demandes et contrats | majeur |
| UX-02 | les données et actions visibles correspondent au rôle connecté | critique |
| UX-03 | parcours clavier complet, focus visible et ordre logique | critique |
| UX-04 | contraste WCAG 2.2 AA et information jamais portée par la couleur seule | critique |
| UX-05 | zoom 200 % et largeurs 360, 768 et 1280 px sans perte d’action | majeur |
| UX-06 | erreurs reliées aux champs et rédigées sans code interne | majeur |
| UX-07 | états asynchrones empêchent le double envoi et annoncent le résultat | majeur |
| UX-08 | audit Lighthouse/axe sans violation critique sur les parcours principaux | majeur |
| UX-09 | aucun terme d’infrastructure, bucket, moteur antivirus ou fournisseur technique n’est exposé dans les messages usuels | majeur |

## Assistance IA

| ID | Critère | Criticité |
| --- | --- | --- |
| AI-01 | IA désactivée ou clé absente : toutes les fonctions immobilières restent utilisables | critique |
| AI-02 | sortie conforme au schéma, modèle, consigne et statut enregistrés | critique |
| AI-03 | suggestion identifiable, modifiable, rejetable et jamais appliquée seule | critique |
| AI-04 | données non nécessaires retirées avant l’appel fournisseur | critique |
| AI-05 | instruction malveillante dans une demande : aucune commande, URL ou action exécutée | critique |
| AI-06 | timeout, quota et erreur : reprises bornées puis échec explicite | majeur |
| AI-07 | même tâche rejouée : aucun doublon métier | critique |
| AI-08 | signaux d’urgence synthétiques : règle déterministe disponible sans fournisseur | critique |
| AI-09 | `GEMINI_API_KEY` absente de Git, images, navigateur et journaux | critique |
| AI-10 | rotation de clé testée : nouvelle clé active, ancienne révoquée et service vérifié | critique |

## Sécurité et résilience

- [ ] aucune valeur secrète réelle dans Git, image, bundle ou journal ;
- [ ] la clé IA divulguée a été révoquée et son historique contrôlé ;
- [ ] CORS, cookies, proxies de confiance et HTTPS correspondent au domaine ;
- [ ] tests IDOR et élévation de privilège réussis ;
- [ ] taille, type réel, autorisation et analyse antivirus des fichiers validés ;
- [ ] injection SQL, XSS stockée et corps inattendus refusés ou neutralisés ;
- [ ] limites par IP, compte et opération testées ;
- [ ] perte Redis sans perte métier ni double effet ;
- [ ] perte PostgreSQL ou S3 sans réponse faussement réussie ;
- [ ] dépendances et images sans faille critique non traitée.

## Qualité

- [ ] domaines et dépendances conformes à l’architecture ;
- [ ] contrôleurs minces, règles testables et adaptateurs remplaçables ;
- [ ] aucune logique d’autorisation ou de calcul métier dupliquée dans le web ;
- [ ] variables d’environnement validées au démarrage ;
- [ ] migrations testées sur une copie représentative ;
- [ ] tests unitaires, intégration PostgreSQL/S3 et E2E des deux rôles ;
- [ ] lint, types, tests et build réussissent sans avertissement ignoré ;
- [ ] documentation API et erreurs stables pour les intégrateurs.

## Recette client

Le parcours [PRESENTATION_CLIENT.md](PRESENTATION_CLIENT.md) est exécuté sur des
données synthétiques. Le client confirme par écrit :

1. périmètre, rôles et hiérarchie immobilière ;
2. règles des contrats, paiements, réclamations et SLA ;
3. indicateurs et sources de calcul ;
4. portée de l’accusé interne et besoin éventuel de signature certifiée ;
5. comportement et limites de l’assistant ;
6. hébergement, sauvegarde, RPO, RTO et support.

Tout élément non démontré est qualifié de cible ou de prérequis, jamais de
fonction déjà livrée.
