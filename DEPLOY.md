# DEPLOY — T4CTILE by TAKATAK (`SFH7X57N3B5FJ`)

## État vérifié — 2026-12-20

- Dépôt `takatakca/T4CTILE`, `main` = `b53efcb1001809301ce5a0f003d9b51d27098820`.
- Les PR #6 et #8 sont fusionnées. La CI Node 22 vérifie les types, les tests et la compilation. Matt reste responsable de la fusion dans `main`.
- Le rapport TWILO du 2026-11-13 confirme que les 11 applications ont été soumises au Clover App Market le 2026-11-10 et étaient en attente de révision à cette date. La décision actuelle propre à T4CTILE n'a pas été relue directement dans le portail. La note DRAFT du 2026-10-30 est historique et ne doit pas être présentée comme le statut courant.
- Plans déjà configurés selon la note Drive T4CTILE et l'issue #5 : FREE préexistant `2XH8XR860G42M` (US/USD 0 $), Base `YTP5S3FAJ2RA0` (CAD 50 $), Premium `A1DAP53QX8M00` (CAD 100 $), VIP `C57WKMVFFH4KM` (CAD 150 $). Ne pas recréer, dupliquer, acheter ni souscrire.
- `t4ctile.on2go.ca` n'avait aucun enregistrement A, AAAA ou CNAME lors du contrôle DNS en lecture seule du 2026-12-14 (DNSChecker.ca). La sonde HTTP n'a pas pu atteindre l'hôte.
- Aucune preuve actuelle de ressource Coolify, PostgreSQL de production, variables runtime, OAuth/webhooks actifs, installation Clover LIVE, acceptation d'un marchand ou essai physique de borne.

**Verdict : NO-GO LIVE.** La prochaine dépendance externe est la création/validation DNS et de la ressource Coolify par le propriétaire, puis la configuration Clover autorisée. Aucun secret, DNS, ressource Coolify, marchand, commande, paiement ou listing n'a été modifié ici.

## 1. Developer Dashboard (portail développeur Clover, compte 9KJ25ATT15TTW)

- Lire le statut actuel de l'app `SFH7X57N3B5FJ` et les éventuelles demandes `Changes Required`. La lecture actuelle du portail reste une action propriétaire à effectuer.
- Permissions à confirmer : Inventory R · Orders R/W · Merchant R · Employees R · Customers R/W. Ne pas demander de permissions supplémentaires sans justification testable.
- OAuth : URL de redirection attendue `{APP_BASE_URL}/api/clover/connect/callback`.
- Webhooks : URL attendue `{APP_BASE_URL}/api/clover/webhooks`, événements O, I, A. Le code de vérification Clover doit être traité par le propriétaire dans le portail et la valeur d'authentification conservée uniquement dans le coffre/serveur.
- Facturation : les plans FREE, Base, Premium et VIP listés ci-dessus existent déjà selon les notes disponibles. Vérifier leurs libellés/prix dans le portail; ne jamais les recréer.
- Fiche marketplace : les 11 applications ont été soumises le 2026-11-10. Ne pas téléverser ou soumettre une seconde fois sauf demande Clover explicite.

## 2. Variables d'environnement (noms seulement; valeurs dans Coolify)

`CLOVER_APP_ID` (= `SFH7X57N3B5FJ`) · `CLOVER_CLIENT_ID` · `CLOVER_CLIENT_SECRET` · `CLOVER_WEBHOOK_AUTH` · `CLOVER_API_BASE` · `APP_BASE_URL` · `DATABASE_URL` · `SOURCE_COMMIT`

Variables supplémentaires selon les fonctionnalités : `TOKEN_ENCRYPTION_KEY` · `SESSION_SECRET` · `ADMIN_TOKEN` · `OWN_MERCHANTS` · `NEVER_WRITE_MERCHANTS` · `FOODHUB_URL` · `FOODHUB_SUITE_SECRET`.

Ne jamais copier de valeur secrète dans GitHub, Drive, les journaux ou cette documentation. Ne jamais remplacer/faire expirer une clé existante.

## 3. Vérification source et tests

Sur la branche à accepter, exécuter Node 22 : `npm ci --no-audit --no-fund`, `npm run typecheck`, `npm test`, `npm run build`. Vérifier la CI du commit en revue. Les tests simulés ne certifient ni le marchand ni la production.

Une origine HTTPS ne doit contenir ni identifiants, ni chemin applicatif, ni paramètres, ni fragment. Le contrôle renvoie uniquement le nom du critère en défaut.

## 4. Soumission

La soumission initiale est rapportée comme effectuée le 2026-11-10 (11/11), en attente de révision au 2026-11-13. Vérifier l'état T4CTILE actuel dans le portail avant toute décision. Soumettre ou resoumettre seulement après une demande Clover explicite et une autorisation spécifique de Matt.

## 5. Mise en ligne de l'app (Coolify)

Adresse proposée : `https://t4ctile.on2go.ca`. **DNS absent au contrôle du 2026-12-14** : aucun A, AAAA ou CNAME retourné. La ressource Coolify et l'URL ne sont donc pas certifiées.

### 5.1 Coolify (intervention propriétaire)

1. Créer/vérifier une ressource distincte pour `takatakca/T4CTILE`, branche `main`, Build pack Dockerfile, port 3000 et domaine HTTPS validé.
2. Créer/vérifier une base PostgreSQL dédiée dans Coolify et injecter son URL interne dans `DATABASE_URL`. La mémoire n'est réservée qu'au développement et aux tests.
3. Définir les variables runtime listées à la section 2. `SOURCE_COMMIT` doit être le SHA complet (40 caractères hexadécimaux) de l'image effectivement déployée; ce n'est pas un secret.
4. Déployer seulement après validation du domaine, de la ressource, de la persistance, des sauvegardes et du retour arrière. Aucun déploiement n'est autorisé par ce document.
5. Configurer la tâche planifiée Coolify (toutes les 5 min) seulement après acceptation du service : `curl -fsS -H "Authorization: Bearer $ADMIN_TOKEN" "$APP_BASE_URL/api/cron"`.

### 5.2 Clover Developer Dashboard (app `SFH7X57N3B5FJ`)

- Site URL : `APP_BASE_URL`; Alternate Launch Path : `/api/clover/connect/callback`.
- REST Configuration : Default OAuth Response = Code.
- Webhook URL : `APP_BASE_URL/api/clover/webhooks`; événements O, I, A. Vérifier le challenge selon la procédure Clover et conserver le code d'authentification dans Coolify seulement.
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
- Le paiement intégré sur l'appareil Android/Kiosk + Payments API n'est pas livré; le parcours web actuel fait payer au comptoir.
- Fidélité LOY4LTY, carte-cadeau REW4RDS et ventes suggestives M4RKETING restent à intégrer/valider dans T4CTILE.
- Tester physiquement démarrage plein écran, cibles tactiles, options/panier, inactivité, reconnexion, reload et accessibilité sur l'appareil réel.
- Aucun ordre, paiement réel, courriel, abonnement, installation marchande, changement Clover ou soumission Marketplace sans autorisation spécifique de Matt et du propriétaire du magasin.

## 6. Tableau de bord premium, rôles et suite

1. Confirmer dans Clover la permission Employees: Read si elle est nécessaire et autorisée.
2. Après déploiement, vérifier le menu, Compte → Profil (nom/rôle confirmé), Actions autorisées et TAKATAK Suite.
3. La tâche `/api/cron` vide l'outbox et l'ancien journal selon le code; elle ne doit être planifiée qu'après configuration et validation de `ADMIN_TOKEN`.

Règles : propriétaire seul fusionne `main`; pas de secrets dans Git; PostgreSQL sur Coolify, jamais MongoDB; conserver les clés et le plan FREE existants; aucun write sur `RNVTBYMCKXEJ1`.
