# Test de réception (Pi Testnet uniquement)

L'application **envoie** quelques Test-Pi à des pionniers (paiement application → utilisateur, A2U). Ce n'est pas un paiement fait par l'utilisateur. **Cette fonction n'existe que dans le dépôt Testnet : ne jamais la copier dans Mainnet.**

## Règles
- 5 places au total (réglage `test_receive_settings.max_slots`, de 1 à 50), une seule par compte (et par compte Pi).
- Montant : 0,1 Test-Pi par défaut, `TEST_RECEIVE_AMOUNT` pour le changer, **plafond en dur de 1 Test-Pi**.
- Un seul envoi à la fois sur toute l'application.
- Le `pi_uid` du destinataire vient de la base de données, jamais du navigateur.
- Réseau fixé en dur sur « Pi Testnet » (Horizon `https://api.testnet.minepi.com`). Si Pi renvoie un autre réseau, le paiement est annulé et la demande refusée. La fonction reste aussi éteinte si `PI_NETWORK` n'est pas `testnet`.
- Ni la clé API ni la phrase secrète ne sont affichées, journalisées, renvoyées ou stockées. Les journaux ne contiennent qu'une étape et un code d'erreur.

## Prérequis côté Pi (à faire par vous)
1. URL de l'application validée dans le Developer Portal.
2. Portefeuille de l'application créé **sur Testnet** et approvisionné en Test-Pi.
3. `PI_API_KEY` de **cette** application.
4. Variables dans l'hébergeur (Render), saisies par vous :
   - `TEST_RECEIVE_ENABLED=1`
   - `WALLET_PRIVATE_SEED` : la phrase secrète (clé commençant par `S`) du portefeuille de l'application. **Secret : uniquement dans la variable d'environnement du serveur, jamais dans Git, jamais dans une conversation.**
   - `TEST_RECEIVE_AMOUNT` (facultatif).
La fonction est **éteinte par défaut** : il faut le drapeau, la clé API et une phrase secrète valide.

## Déroulé d'une demande
Réserver la place (fonction SQL atomique `reserve_test_receive`) → créer le paiement A2U chez Pi → vérifier réseau Testnet, adresse de destination, destinataire, montant → statut `envoi` → vérifier que l'expéditeur est le portefeuille de l'application → envoyer la transaction (actif natif, memo = identifiant du paiement Pi, timebounds 180 s) → enregistrer le `txid` (`envoye`) → `POST /payments/{id}/complete` (2 essais, `already_completed` vaut succès) → `complete`.

**Règle d'or : jamais de renvoi automatique d'un envoi dont le résultat est incertain.**
- Échec sûr (rien n'est parti) : paiement annulé, statut `echoue`, place libérée.
- Résultat incertain : statut `a_verifier`, aucune nouvelle tentative, la place reste occupée.
- Reprise toutes les 60 s des demandes bloquées depuis plus d'une minute : `envoye` avec `txid` → finalisée ; `envoi` → on interroge Pi, `txid` trouvé → finalisée, sinon `a_verifier` ; `reserve` → paiement annulé et `echoue`.

## Contrôle manuel d'une demande `a_verifier`
Le Super administrateur voit les demandes dans `GET /api/test-receive/admin`. Vérifier sur l'explorateur Testnet (`https://blockexplorer.minepi.com/testnet`, compte du portefeuille de l'application) si la transaction avec le memo = `payment_id` existe, puis, dans la base :
```sql
-- la transaction existe : finaliser chez Pi à la main ou marquer terminée
update test_receive_claims set status = 'complete', txid = '<txid>' where id = '<id>';
-- la transaction n'existe pas : libérer la place
update test_receive_claims set status = 'echoue', error_code = 'verifie_non_envoye' where id = '<id>';
```
Si le paiement reste ouvert chez Pi, l'annuler (`POST /v2/payments/{id}/cancel`) avant de libérer la place.

## Retirer la fonction (sans toucher au reste)
1. Supprimer `server/src/features/testReceive/` et `client/src/features/testReceive/`.
2. Supprimer les lignes marquées `// test-receive` dans `server/src/app.ts`, `server/src/index.ts`, `client/src/main.tsx` et `client/src/components/Layouts.tsx`.
3. Supprimer `server/tests/testReceive.test.ts` et la ligne `test-receive` ajoutée à `PARENT_OK` dans `server/tests/security.test.ts`.
4. Facultatif : nouvelle migration `DROP FUNCTION reserve_test_receive(uuid, text, numeric); DROP TABLE test_receive_events, test_receive_claims, test_receive_settings;`.
5. Facultatif : retirer `createPayment` de `server/src/lib/piApi.ts` et la dépendance `@stellar/stellar-sdk`.
