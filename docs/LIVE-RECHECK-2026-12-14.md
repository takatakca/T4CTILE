# T4CTILE — relecture de relève et preuve de disponibilité — 2026-12-14

## Décision

**NO-GO LIVE.** Cette relève a été basculée vers T4CTILE après constat que Havana était déjà activement travaillé dans un autre fil. Aucun merge, déploiement, DNS, changement Coolify, modification de secret, action Clover, installation marchand, commande, paiement, abonnement, courriel ou soumission Marketplace n'a été effectué.

## État GitHub relu

- Dépôt : `takatakca/T4CTILE`.
- `main` : `0c74d1245d585e4d0b5cac487e96493ae8e0a112`.
- PR #6 : ouverte, non fusionnée; branche `t4ctile/production-acceptance-20261205`, tête `c855c004c58540ed967f3ce566e8f35a9eb25f61`.
- Run CI #11 sur la tête PR #6 : SUCCESS. Étapes exécutées : checkout, setup Node 22, `npm ci`, `npm run typecheck`, `npm test`, `npm run build`. La validation concerne la branche PR, pas la production.
- Aucun nouveau travail T4CTILE concurrent n'apparaissait dans les PR récentes consultées; PR #6 et issue #5 n'avaient pas été mises à jour depuis le 6 décembre.

## Trois contrôles indépendants terminés

1. **Source/CI :** le commit de main, la PR #6 et son run #11 ont été relus. La CI de PR #6 est verte; la PR n'est pas fusionnée.
2. **DNS/public :** consultation en lecture seule de `t4ctile.on2go.ca` sur DNSChecker.ca. Aucun A, AAAA ou CNAME trouvé. Le site ne distingue pas NXDOMAIN de NODATA et n'affiche pas l'heure du contrôle. Source : https://dnschecker.ca/dns-lookup. Le fetch HTTP public de `https://t4ctile.on2go.ca/api/health` n'a pas fourni de réponse exploitable.
3. **Santé/stockage/configuration :** le code `app/api/health/route.ts` de main renvoie un statut sain dès que `getStore().getKv('health')` répond. Il rapporte `storageMode` et `missing`, mais ne fait pas échouer la réponse quand le stockage est en mémoire ou quand la configuration Clover manque. Ce endpoint partagé est donc une sonde de liveness, pas un contrôle de release complet.

## Correctif source ajouté sur cette branche

Branche : `fix/t4ctile-release-readiness-20261214`.

- `app/api/readiness/route.ts` : endpoint T4CTILE app-specific fail-closed. Il exige une lecture de stockage réussie, le mode PostgreSQL, la configuration Clover obligatoire, une origine HTTPS et un SHA source complet de 40 caractères. Il renvoie HTTP 503 sinon et n'expose aucune valeur secrète.
- `tests/readiness.test.ts` : cas de succès synthétique et échecs mémoire, configuration Clover manquante, stockage inaccessible, URL HTTP et SHA incomplet.
- `README.md` : statut de soumission clarifié, statut LIVE NO-GO, paiement au comptoir distingué du paiement appareil non livré, PR #6 clairement non fusionnée.
- `DEPLOY.md` : plans déjà existants (aucune duplication), soumission du 10 novembre / attente au 13 novembre qualifiées, DNS absent, étapes propriétaire et vérification stricte `/api/readiness`.
- `WORKLOG.md` : revendication de travail indépendante inscrite avant modification.

## Historique Drive utilisé

- Note T4CTILE du 2026-10-30 : fiche, permissions, plans et statut DRAFT historique.
- Journal TWILO du 2026-11-13 : indique 11/11 applications soumises le 2026-11-10 et en attente de révision à cette date; signale que le prototype T4CTILE n'était pas encore relié à Clover.
- Relève TAKATAK du 2026-12-12 : `t4ctile.on2go.ca` sans DNS, création DNS et ressource Coolify encore requises.
- Issue GitHub #5 : critères P0 de déploiement, PostgreSQL, Clover, installation LIVE et acceptation physique.

## Blocages hors périmètre autonome

- DNS : aucun A/AAAA/CNAME pour `t4ctile.on2go.ca`. La création ou correction de la zone relève du propriétaire.
- Coolify : ressource de l'app, volume, PostgreSQL, variables runtime et preuve de déploiement non accessibles/confirmés.
- Clover : statut actuel de l'app, OAuth, webhooks, secrets et installation LIVE non relus dans le portail.
- Appareil/magasin : modèle réel, installation, propriétaire du magasin et acceptation physique à confirmer.
- Paiement réel, commande, abonnement et modification Marketplace interdits sans autorisation spécifique.

## Prochaine séquence propriétaire

1. Créer/valider DNS HTTPS et ressource Coolify dédiée; configurer PostgreSQL et `SOURCE_COMMIT` avec le SHA exact.
2. Configurer les variables Clover dans le coffre/Coolify et relire l'état du portail sans recréer les plans existants.
3. Déployer uniquement après validation de la ressource, puis vérifier `/api/health` et `/api/readiness` en HTTP direct. Exiger 200, `ready=true`, `storageMode=postgres`, `missing=[]` et SHA exact.
4. Obtenir l'autorisation explicite de Matt pour l'installation sur un marchand LIVE, les tests de commande/paiement et l'acceptation physique.
5. Ne pas fusionner PR #6 ou cette branche automatiquement; Matt reste seul à fusionner `main`.

## PR #7 — contrôle de la branche de relève

- PR #7 : https://github.com/takatakca/T4CTILE/pull/7, brouillon ouvert contre `main`; aucun merge.
- La lecture de `.github/workflows/ci.yml` sur `main` retourne 404. Le workflow `T4CTILE CI` existe sur la branche PR #6 seulement, car il y a été ajouté et PR #6 n'est pas fusionnée.
- PR #7 n'a donc aucun run CI ni statut de commit au moment de cette relecture. Les fichiers `app/api/readiness/route.ts` et `tests/readiness.test.ts` ont été relus depuis la branche, mais leurs tests/typecheck/build ne sont pas déclarés réussis.
- Après mise à disposition d'un workflow sur `main`, exécuter et vérifier les quatre étapes sur le HEAD final de PR #7 avant toute acceptation.
