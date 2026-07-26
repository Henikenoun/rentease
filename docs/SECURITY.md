# Sécurité

## Action immédiate sur le secret communiqué

Une clé Gemini a été incluse dans les échanges de conception. Elle doit être
considérée comme compromise : **révoquez-la dans la console du fournisseur,
contrôlez son historique d'utilisation, puis créez une nouvelle clé**. La
nouvelle valeur doit rester hors du dépôt et ne figurer que dans un gestionnaire
de secrets ou, pour le poste local, dans `.env`.

Le dépôt ne recopie volontairement pas la clé divulguée. `AI_ENABLED=false` est
la valeur sûre tant que la rotation n'est pas terminée.

## Modèle de menace

Les actifs prioritaires sont les identités, contrats, coordonnées, documents,
historique financier, réclamations et journaux d'audit. Les menaces principales
sont :

- accès horizontal d'un locataire aux données d'un autre ;
- élévation d'un locataire vers des fonctions d'administration ;
- vol ou rejeu d'une session ;
- injection SQL, HTML, fichier ou prompt ;
- exposition d'un document par URL prévisible ;
- altération ou substitution d'une version PDF sans détection ;
- présentation d'un accusé interne comme une signature certifiée ;
- fuite de données personnelles vers les journaux ou un fournisseur IA ;
- double écriture concurrente d'un contrat ou paiement ;
- indisponibilité par saturation HTTP, base, file ou fournisseur externe ;
- dépendance logicielle ou image compromise.

## Contrôles obligatoires

### Identité et sessions

- hacher les mots de passe avec une bibliothèque reconnue et un coût révisé
  périodiquement ;
- appliquer une longueur minimale, accepter les gestionnaires de mots de passe
  et ne pas imposer de règles de composition arbitraires ;
- réponses de connexion génériques, temporisation et limitation de tentatives ;
- jeton d'accès court et rotation du jeton de renouvellement ;
- si les jetons sont en cookies : `HttpOnly`, `Secure` en production,
  `SameSite=Lax` ou plus strict, portée et durée minimales ;
- invalider les sessions après réinitialisation, changement de rôle ou incident ;
- réserver les opérations administratives sensibles à une réauthentification et
  prévoir le MFA avant une exposition publique.

### Autorisation et isolation

Chaque cas d'usage contrôle rôle **et appartenance à la ressource** côté API. Le
navigateur masque des actions pour l'ergonomie, jamais comme mécanisme de
sécurité. Les listes, exports, statistiques, fichiers et recherches sont soumis
aux mêmes filtres.

Les tests doivent couvrir :

- locataire A demandant les identifiants de B ;
- mutation directe d'un rôle ou d'un `ownerId` dans le corps JSON ;
- accès à un document archivé ou à une URL expirée ;
- agrégat statistique révélant une autre propriété ;
- action administrateur hors de son périmètre.

### Validation et fichiers

- DTO avec liste positive de champs, taille et format bornés ;
- requêtes SQL paramétrées exclusivement ;
- sorties HTML échappées et Markdown assaini ;
- type de fichier contrôlé par signature et non par extension ;
- limite de taille, nom généré, stockage S3 privé et analyse antivirus ;
- métadonnée en base liée au bucket, à la clé d'objet, à la version et à
  l'empreinte SHA-256 ;
- buckets MinIO non publics, compte applicatif distinct du root et droits
  limités aux opérations objet nécessaires ;
- versioning activé pour les documents et signatures, sans droit applicatif de
  suppression définitive d'une ancienne version ;
- téléchargement via autorisation serveur ou URL signée courte ;
- aucune exécution, prévisualisation active ou partage public par défaut.

Un PDF généré est versionné dans le domaine et dans le stockage objet. Le
versioning facilite la récupération, mais ne remplace pas une sauvegarde hors
hôte.

L'accusé de réception interne conserve participant, date, document et trace
d'audit. Il ne doit jamais être affiché ou vendu comme une signature
électronique certifiée. Un adaptateur de fournisseur qualifié exige une revue
juridique, des webhooks authentifiés et la conservation de son dossier de
preuve avant activation.

### Réseau et navigateur

Compose ne publie que nginx sur `8080`. PostgreSQL, Redis et MinIO restent sur
un réseau interne ; la console MinIO est désactivée. En production :

- terminer TLS avec des suites modernes et activer HSTS uniquement après
  validation HTTPS ;
- configurer précisément les proxies de confiance et les origines CORS ;
- ajouter une Content-Security-Policy testée avec Next.js ;
- conserver les en-têtes `nosniff`, anti-cadrage, referrer et permissions ;
- définir des limites par compte et par opération métier, en plus de la limite
  par IP du gateway ;
- ne jamais exposer les endpoints de diagnostic détaillé au public.

### Secrets

`.env` est un confort local, pas un coffre-fort de production. Les secrets
doivent être injectés à l'exécution depuis un gestionnaire dédié, séparés par
environnement et dotés d'un propriétaire, d'une date de rotation et d'un droit
minimal. Une rotation couvre :

1. création de la nouvelle version ;
2. déploiement acceptant brièvement l'ancienne et la nouvelle si nécessaire ;
3. bascule ;
4. révocation de l'ancienne ;
5. vérification des journaux et documentation de l'opération.

Ne jamais écrire dans les journaux : mot de passe, jeton, cookie, chaîne de
connexion, clé IA, contenu complet d'un contrat, document ou réclamation.

`GEMINI_API_KEY` n'est lue que par le traitement serveur concerné. Elle n'est
jamais préfixée `NEXT_PUBLIC_`, transmise au navigateur ou intégrée à une image.
La rotation comprend la création d'une clé par environnement, le test avec
`AI_ENABLED=false` jusqu'à validation, la bascule, la révocation de l'ancienne
clé et le contrôle des journaux fournisseur.

### Photos de logements

- Les URLs externes sont limitées à HTTPS et à une allowlist de domaines.
- Les imports sont limités en taille et validés par signature binaire avant
  stockage.
- Les clés objet, buckets et adresses internes du stockage ne sortent jamais
  de l’API.
- La lecture d’une photo privée applique les mêmes contrôles d’organisation et
  de bail que la fiche du logement.

## Sécurité de l'IA

Le texte utilisateur et les documents sont non fiables, y compris lorsqu'ils
contiennent des instructions destinées au modèle. Le worker :

- sépare les instructions système des données ;
- supprime les données non nécessaires et pseudonymise les identités ;
- borne la taille et les types d'entrée ;
- exige une réponse structurée validée par schéma ;
- traite toutes les sorties comme non fiables avant affichage ;
- n'exécute ni URL, ni code, ni action métier proposé par le modèle ;
- conserve une validation humaine pour urgence, priorité, message et statut ;
- refuse l'envoi au fournisseur si le consentement ou la configuration manque.

Voir [AI.md](AI.md) pour le modèle de fonctionnement et de repli.

## Données, audit et conservation

Collecter uniquement les données utiles et documenter finalité, base légale,
durée de conservation et destinataires selon le pays de déploiement. Prévoir
export, rectification et suppression lorsque la loi l'exige, tout en conservant
les pièces comptables et traces légalement obligatoires.

L'audit est append-only et distingue l'acteur, l'action, la ressource, la date,
le résultat et l'identifiant de corrélation. Il ne stocke pas le secret ni le
contenu intégral. Son accès est lui-même audité.

Les sauvegardes PostgreSQL et S3 sont chiffrées, hors hôte, à accès minimal et
soumises aux mêmes délais de conservation. Leur fenêtre doit rester cohérente
car la base référence les objets. Un test de restauration complet est planifié
au moins trimestriellement pour une petite exploitation, plus souvent selon le
SLA.

## Chaîne de livraison

Avant livraison :

- lint, types, tests unitaires, intégration et E2E bloquants ;
- analyse des dépendances, secrets et images ;
- image exécutée sans privilège avec capacités minimales ;
- SBOM et provenance des images pour une production réglementée ;
- versions et digests maîtrisés, correctifs de sécurité suivis ;
- migrations sauvegardées et testées sur un volume représentatif ;
- test de charge ciblant authentification, tableau de bord et création de
  réclamation ;
- revue OWASP ASVS adaptée au niveau de risque.

## Réponse à incident

1. Contenir : désactiver le secret ou la session, isoler le composant.
2. Préserver : horodatages, corrélations et journaux en lecture seule.
3. Évaluer : données, utilisateurs et période concernés.
4. Corriger et tourner les secrets affectés.
5. Restaurer depuis un artefact vérifié et surveiller la récidive.
6. Notifier les parties et autorités dans les délais applicables.
7. Rédiger un retour sans blâme avec actions, responsables et échéances.

Les contacts d'astreinte, délais et obligations juridiques doivent être
complétés avant la mise en production réelle.
