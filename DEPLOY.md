# DEPLOY — T4CTILE by TAKATAK (`SFH7X57N3B5FJ`)

## État vérifié — 2027-01-01 (source GitHub seulement)

- Dépôt `takatakca/T4CTILE`. Référence de source à la rédaction, avant ce correctif : `ea51541da6a20fe449c0b25982eb8ccddc9c4a82`. Le SHA à déployer se lit sur `main` au moment du déploiement.
- Les PR #1, #3, #4, #6, #7, #8, #9 et #10 sont fusionnées. La CI Node 22 (types, tests, compilation) a réussi sur la référence ci-dessus le 2026-12-30 (UTC). Matt reste responsable de la fusion dans `main`.
- Le rapport TWILO du 2026-11-13 indique que les 11 applications ont été soumises au Clover App Market le 2026-11-10 et étaient alors en attente de révision. La décision actuelle propre à T4CTILE n'a pas été relue dans le portail. La note DRAFT du 2026-10-30 est historique.
- Plans déjà configurés selon la note Drive T4CTILE et l'issue #5 : FREE préexistant `2XH8XR860G42M` (US/USD 0 $), Base `YTP5S3FAJ2RA0` (CAD 50 $), Premium `A1DAP53QX8M00` (CAD 100 $), VIP `C57WKMVFFH4KM` (CAD 150 $). Ne pas recréer, dupliquer, acheter ni souscrire.
- `t4ctile.on2go.ca` : aucun enregistrement A, AAAA ou CNAME le 2026-12-14 (DNSChecker.ca) ; NXDOMAIN rapporté le 2026-12-31 vers 10 h 25 HNE. À revérifier avant tout déploiement.
- Aucun déploiement n'est enregistré sur GitHub. Aucune preuve actuelle de ressource d'hébergement, PostgreSQL de production, variables d'exécution, OAuth/webhooks actifs, installation Clover LIVE, acceptation d'un marchand ou essai physique de borne.

**Verdict : NO-GO LIVE.** Prochaines dépendances externes : confirmation de l'hébergement réel par le propriétaire, création et validation du DNS et de la ressource, puis configuration Clover autorisée. Aucun secret, DNS, ressource, marchand, commande, paiement ou listing n'a été modifié ici.

## 1. Developer Dashboard (portail développeur Clover, compte 9KJ25ATT15TTW)

- Lire le statut actuel de l'app `SFH7X57N3B5FJ` et les éventuelles demandes `Changes Required`. La lecture actuelle du portail reste une action propriétaire à effectuer.
- Permissions à confirmer : Inventory R · Orders R/W · Merchant R · Employees R · Customers R/W. Ne pas demander de permissions supplémentaires sans justification testable.
- OAuth : URL de redirection attendue `{APP_BASE_URL}/api/clover/connect/callback`.
- Webhooks : URL attendue `{APP_BASE_URL}/api/clover/webhooks`, événements O, I, A. Le code de vérification Clover doit être traité par le propriétaire dans le portail et la valeur d'authentification conservée uniquement dans le coffre/serveur.
- Facturation : les plans FREE, Base, Premium et VIP listés ci-dessus existent déjà selon les notes disponibles. Vérifier leurs libellés/prix dans le portail; ne jamais les recréer.
- Fiche marketplace : les 11 applications ont été soumises le 2026-11-10. Ne pas téléverser ou soumettre une seconde fois sauf demande Clover explicite.

## 2. Variables d'environnement (noms seulement; valeurs chez l'hébergeur)

Exigées par `/api/readiness` :
- `APP_BASE_URL` (origine HTTPS) · `DATABASE_URL` (PostgreSQL) · `CLOVER_CLIENT_SECRET` · `CLOVER_WEBHOOK_AUTH`.
- `TOKEN_ENCRYPTION_KEY` : 32 octets, en 64 caractères hexadécimaux ou en base64 standard (pas base64url).
- `SESSION_SECRET` : 32 caractères ou plus. `ADMIN_TOKEN` : 24 caractères ou plus.
- `SOURCE_COMMIT` : SHA complet de 40 caractères. Dans un conteneur, il est fourni à la construction de l'image et ne doit pas être remplacé à l'exécution par une autre valeur ou une valeur vide.

`T4CTILE_BUILD_COMMIT` est fixé par le Dockerfile : ne jamais le définir à la main. Un SHA déclaré ne prouve pas à lui seul la provenance de l'image.

Facultatives, avec valeur par défaut ou fonction désactivée : `CLOVER_APP_ID` et `CLOVER_CLIENT_ID` (`SFH7X57N3B5FJ`) · `CLOVER_API_BASE` (`https://api.clover.com`) · `CLOVER_WEB_URL` (déduite) · `APP_TIMEZONE` (`America/Toronto`) · `SUPPORT_URL` (bouton de soutien affiché seulement pour une adresse `https://`) · `OWN_MERCHANTS` · `FOODHUB_URL` · `FOODHUB_SUITE_SECRET`.

`NEVER_WRITE_MERCHANTS` : par défaut `RNVTBYMCKXEJ1`. Si la variable est définie, elle REMPLACE ce défaut : toujours y inclure `RNVTBYMCKXEJ1`.

Ne jamais copier de valeur secrète dans GitHub, Drive, les journaux ou cette documentation. Ne jamais remplacer/faire expirer une clé existante.

## 3. Vérification source et tests

Sur la branche à accepter, exécuter Node 22 : `npm ci --no-audit --no-fund`, `npm run typecheck`, `npm test`, `npm run build`. Vérifier la CI du commit en revue. Les tests simulés ne certifient ni le marchand ni la production.

Une origine HTTPS ne doit contenir ni identifiants, ni chemin applicatif, ni paramètres, ni fragment. Le contrôle renvoie uniquement le nom du critère en défaut.

## 4. Soumission

La soumission initiale est rapportée comme effectuée le 2026-11-10 (11/11), en attente de révision au 2026-11-13. Vérifier l'état T4CTILE actuel dans le portail avant toute décision. Soumettre ou resoumettre seulement après une demande Clover explicite et une autorisation spécifique de Matt.

## 5. Mise en ligne de l'app (Coolify)

Adresse proposée : `https://t4ctile.on2go.ca`. **DNS absent au contrôle du 2026-12-14** : aucun A, AAAA ou CNAME retourné. La ressource Coolify et l'URL ne sont donc pas certifiées.

### 5.1 Premier déploiement (intervention propriétaire, chaque action autorisée une à une)

1. Arrêter avec Matt et Alkao l'hébergeur, l'adresse, la base et les preuves acceptées. La procédure ci-dessous suppose Coolify (Dockerfile, port 3000) ; tout autre hébergeur demande une procédure distincte.
2. Vérifier les prérequis, la compatibilité du schéma, les sauvegardes et la version de repli. La première lecture du stockage peut créer des tables et un index.
3. Créer/vérifier la ressource pour `takatakca/T4CTILE`, branche `main`, le domaine HTTPS et une base PostgreSQL dédiée (`DATABASE_URL`). La mémoire est réservée au développement et aux tests.
4. Saisir les variables de la section 2, sauf `CLOVER_WEBHOOK_AUTH` (pas encore connue) et `T4CTILE_BUILD_COMMIT`.
5. Construire l'image avec l'argument `SOURCE_COMMIT` égal au SHA complet déployé (Docker : `--build-arg SOURCE_COMMIT=<SHA>`). La façon de le transmettre chez l'hébergeur est à confirmer. Ce document n'autorise aucun déploiement.
6. Attendu à ce stade : `/api/health` répond 200 ; `/api/readiness` répond 503 avec `missing: ["CLOVER_WEBHOOK_AUTH"]`. Tout autre élément manquant : corriger avant de continuer. Ne jamais contourner ce contrôle.
7. Le propriétaire autorisé inscrit l'URL de webhook dans le portail Clover (section 5.2), lit le code de vérification par `GET APP_BASE_URL/api/clover/webhooks` avec `Authorization: Bearer $ADMIN_TOKEN`, puis le colle dans le portail.
8. Saisir `CLOVER_WEBHOOK_AUTH`, redémarrer, puis exiger `/api/readiness` = 200 avec la révision complète approuvée (section 5.4).
9. Seulement après acceptation, créer la tâche planifiée (toutes les 5 min) : `wget -qO- --header="Authorization: Bearer $ADMIN_TOKEN" "$APP_BASE_URL/api/cron"`.

### 5.2 Clover Developer Dashboard (app `SFH7X57N3B5FJ`)

- Site URL : `APP_BASE_URL`; Alternate Launch Path : `/api/clover/connect/callback`.
- REST Configuration : Default OAuth Response = Code.
- Webhook URL : `APP_BASE_URL/api/clover/webhooks`; événements O, I, A. Suivre les étapes 7 et 8 de la section 5.1. Conserver la valeur d'authentification chez l'hébergeur seulement.
- Plans : conserver les identifiants existants. Aucun achat, abonnement, changement de plan ou modification de clé n'est requis par cette relève.

### 5.3 Suite TAKATAK (facultatif, avec Food Hub)

Food Hub : `FOODHUB_SUITE_T4CTILE_URL=APP_BASE_URL/api/suite/events` et `FOODHUB_SUITE_T4CTILE_SECRET`. T4CTILE : `FOODHUB_URL=https://foodhub.on2go.ca` et `FOODHUB_SUITE_SECRET` (même valeur). Contrat : `takatakca/foodhubca` → `docs/TAKATAK_SUITE.md`. Ne pas activer tant que les deux services ne sont pas autorisés et vérifiés.

### 5.4 Contrôles HTTP après déploiement

Le 20 décembre 2026 à 09 h 58 HNE, les deux routes ci-dessous ont renvoyé HTTP 503 depuis le point de contrôle. La connexion en amont a échoué sans réponse applicative vérifiable. Faire confirmer la disponibilité depuis un accès indépendant.

1. `GET APP_BASE_URL/api/health` : contrôle de présence applicative et de stockage; ce endpoint partagé est une sonde de liveness et ne suffit pas à certifier la release.
2. `GET APP_BASE_URL/api/readiness` : contrôle strict T4CTILE. Il doit retourner HTTP 200, `ok: true`, `ready: true`, `storage: "ok"`, `storageMode: "postgres"`, `missing: []` et le SHA complet déployé dans `commit`. Sinon la release est NO-GO.
3. Répéter les requêtes directes sans cache et confirmer que le SHA exact reste servi sur l'hôte public. Une réponse DNS, une CI verte ou un aperçu ne remplace pas cette preuve.

Le nouvel endpoint `/api/readiness` échoue volontairement (HTTP 503) si PostgreSQL ne répond pas, si le stockage est en mémoire, si une configuration Clover obligatoire manque, si l'origine n'est pas HTTPS ou si `SOURCE_COMMIT` n'est pas un SHA complet. Il n'expose aucune valeur secrète.

### 5.5 Installation et acceptation

Vérifier la commande, l’impression et le paiement sur un marchand autorisé selon la procédure de revue Clover. Toute opération réelle nécessite une autorisation spécifique de Matt.

- Installer seulement sur un marchand de production explicitement autorisé par Matt; le marchand `RNVTBYMCKXEJ1` reste strictement en lecture seule.
- Vérifier OAuth, lecture du menu, jumelage/révocation de borne, changement de langue et écran d'attente.
- Impression cuisine : si le tableau de bord indique « Impression cuisine à vérifier », vérifier le billet en cuisine et ne pas repasser la commande. Essayer en français et en anglais une impression acceptée, refusée et interrompue (essai matériel autorisé séparément).
- Le paiement intégré sur l'appareil Android/Kiosk + Payments API n'est pas livré; le parcours web actuel fait payer au comptoir.
- Fidélité LOY4LTY, carte-cadeau REW4RDS et ventes suggestives M4RKETING restent à intégrer/valider dans T4CTILE.
- Tester physiquement démarrage plein écran, cibles tactiles, options/panier, inactivité, reconnexion, reload et accessibilité sur l'appareil réel.
- Aucun ordre, paiement réel, courriel, abonnement, installation marchande, changement Clover ou soumission Marketplace sans autorisation spécifique de Matt et du propriétaire du magasin.

## 6. Tableau de bord premium, rôles et suite

1. Confirmer dans Clover la permission Employees: Read si elle est nécessaire et autorisée.
2. Après déploiement, vérifier le menu, Compte → Profil (nom/rôle confirmé), Actions autorisées et TAKATAK Suite.
3. La tâche `/api/cron` vide l'outbox et l'ancien journal selon le code; elle ne doit être planifiée qu'après configuration et validation de `ADMIN_TOKEN`.

Règles : propriétaire seul fusionne `main`; pas de secrets dans Git; PostgreSQL sur Coolify, jamais MongoDB; conserver les clés et le plan FREE existants; aucun write sur `RNVTBYMCKXEJ1`.
