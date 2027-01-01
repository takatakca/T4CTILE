# T4CTILE by TAKATAK

**App ID Clover (production) :** `SFH7X57N3B5FJ`
**Développeur :** TAKATAK (compte développeur Clover 9KJ25ATT15TTW)
**Soumission Clover :** les 11 applications ont été soumises le 2026-11-10; le rapport TWILO du 2026-11-13 les indique en attente de révision. Le statut actuel propre à T4CTILE n'a pas été relu directement dans le portail.
**Production non certifiée au 1er janvier 2027.** Dernier contrôle public consigné : HTTP 503 le 20 décembre 2026. Aucun SHA servi n'a pu être lu.
**Dépôt :** takatakca/T4CTILE · référence de source à la rédaction : `ea51541da6a20fe449c0b25982eb8ccddc9c4a82` (le SHA courant se lit sur `main`).

## Ce que fait l'app

Interface de commande tactile style grande chaîne + borne libre-service : menu en photos plein écran, gros boutons, options et panier branchés sur le menu Clover. La borne web crée la commande dans Clover et demande l'impression en cuisine; si la demande échoue, la commande est conservée, le client présente son numéro au comptoir et le personnel vérifie le billet, sans repasser la commande. Une demande acceptée ne prouve pas la sortie papier. Le client paie au comptoir. Le paiement intégré sur l'appareil Android/Kiosk + Payments API n'est pas livré.

## Paliers (doctrine de prix de Matt, 2026-10-28)

Chaque app a SES propres paliers. Base = le nécessaire essentiel · Premium = plus d'avantages · VIP = le full kit, tout ce que Clover offre pour la catégorie.

Les plans ont déjà été configurés dans le portail selon la note Drive T4CTILE : FREE préexistant `2XH8XR860G42M` (US seulement, USD 0 $); Canada CAD : Base `YTP5S3FAJ2RA0` 50 $ · Premium `A1DAP53QX8M00` 100 $ · VIP `C57WKMVFFH4KM` 150 $. Ne pas recréer ni souscrire.

- **Base 50 $/mois** — parcours borne complet (plein écran, démarrage auto) ; menu lu en direct (taxes incluses) ; commande créée dans Clover et imprimée en cuisine ; paiement au comptoir tant que le paiement sur appareil n'est pas livré ; bilingue FR/EN.
- **Premium 100 $/mois** — photos grand format depuis notre CDN (clé par ID d'article) ; extras et upsells visibles ; fidélité par téléphone à la borne (LOY4LTY) prévue; retour auto à l'accueil, écran d'attente promotionnel.
- **VIP 150 $/mois** — fonctions prévues : vente suggestive pilotée par M4RKETING ; paiement par carte-cadeau REW4RDS scannée ; accessibilité et thèmes par marque ; statistiques de parcours vers le dashboard TAKATAK ; mode tactile comptoir inclus.

## Permissions Clover visées

Inventory R · Orders R/W · Merchant R · Employees R · Customers R/W

## Structure

- `docs/listing/` — fiche marketplace (description FR/EN) et textes légaux
- `app/api/clover/` — points d'entrée webhook + OAuth
- `app/api/readiness/` — contrôle strict de préparation à la release T4CTILE
- `lib/clover/config.ts` — configuration par variables d'environnement (aucun secret dans le code)
- `config/app.config.json` — identité de l'app et paliers
- `DEPLOY.md` — état, exigences de déploiement et contrôles de release

## Le système unique TAKATAK

Cette application fait partie de la suite TAKATAK sur Clover : les apps partagent le dos d'événements (webhooks Clover), le client reconnu par son numéro de téléphone (+ courriel), et les commandes et paiements Clover. Aucune app ne vit en silo : les données qu'elle produit alimentent les autres apps de la suite (voir `docs/SUITE_KIT.md` et `takatakca/foodhubca/docs/TAKATAK_SUITE.md`).

## État du code au 1er janvier 2027

- Référence à la rédaction : `ea51541da6a20fe449c0b25982eb8ccddc9c4a82`.
- Les PR #6 à #10 sont fusionnées. La CI Node 22 vérifie les types, les tests et la compilation. Matt reste responsable de la fusion dans `main`.
- Le contrôle strict `/api/readiness` exige PostgreSQL répondant, les variables Clover, les trois clés (chiffrement, session, administration), une origine HTTPS et un SHA de source complet et cohérent. Voir `DEPLOY.md` § 2.
- Le endpoint partagé `/api/health` est une sonde de liveness et ne certifie pas à lui seul PostgreSQL, la configuration Clover ni l'identité de l'image.

**Ce qui marche dans le code :**
- Connexion Clover OAuth v2 (jetons scellés, rafraîchis seuls, supprimés à la désinstallation) · webhook Clover (vérification, X-Clover-Auth, chaque événement une fois) · PostgreSQL en production ou mémoire en développement/tests · session marchand · paliers lus depuis la facturation Clover · marchand `RNVTBYMCKXEJ1` en lecture seule · lien Suite TAKATAK avec Food Hub · accueil FR/EN, tableau de bord `/app`, pages légales, health/cron et clés d'appareils.
- Tableau de bord premium avec rôles Clover, actions autorisées, journal d'activité et export JSON.
- Borne web plein écran `/kiosk` (FR/EN, gros boutons, photos Premium, options min/max, panier, retour auto à l'accueil).
- Jumelage par clé de borne; commande vérifiée contre le menu Clover, commande Clover « Borne <nom> · #<n> » et demande d'impression cuisine; échec signalé à la borne et au tableau de bord, sans réimpression automatique.
- Le marchand peut configurer jusqu’à 10 articles complémentaires Premium par identifiant Clover. Le panier vérifie leur disponibilité dans le menu renvoyé par Clover.

**Ce qui reste :**
- Déploiement Coolify, DNS, PostgreSQL de production et preuves HTTP exact-SHA.
- Configuration OAuth/webhooks et vérification du statut actuel Clover dans le portail.
- Installation sur marchand de production autorisé et acceptation physique de la borne.
- Paiement sur appareil (Android Kiosk + Payments API), fidélité à la borne, carte-cadeau et intégrations d'upsell encore à intégrer/valider.

**Développer :** `npm ci` · `npm run dev` · `npm run typecheck` · `npm test` · `npm run build`. Règles : `AGENTS.md` ; journal : `WORKLOG.md`.
