# ENFANTS BÉNIS Schools

Plateforme de gestion scolaire (Bénin) : vitrine publique, inscriptions, espace parent, administration multi-établissements.
Cette version livre la **Phase 1** du cahier des charges. Les phases 2 à 6 sont décrites dans `docs/ARCHITECTURE.md`.

## Ce qui fonctionne aujourd'hui (Phase 1)

| Domaine | État |
|---|---|
| Identité visuelle, logo, design responsive mobile | ✅ |
| Page d'accueil publique (présentation, enseignements, actualités, événements, galerie, contact, carte) | ✅ contenu éditable depuis l'administration |
| Comptes, connexion, déconnexion, mot de passe oublié, verrouillage après 5 échecs, sessions révocables | ✅ |
| Rôles et permissions vérifiés **côté serveur** + permissions individuelles configurables | ✅ |
| Multi-établissements avec isolation des données | ✅ |
| Années scolaires, niveaux (4 ordres), classes, effectifs, archivage | ✅ |
| Parents (plusieurs enfants par compte), confidentialité stricte entre familles | ✅ |
| Préinscription : brouillon → soumission → examen → documents demandés → accepté/refusé → finalisée | ✅ |
| Matricule unique, affectation à une classe, plafond d'effectif, compte financier créé à l'inscription | ✅ |
| Documents (PDF/JPG/PNG, contrôle du contenu réel, accès restreint) | ✅ |
| Notifications internes, journal d'audit | ✅ |
| Tableau de bord administrateur (chiffres réels uniquement) | ✅ |
| Enseignants, notes, bulletins, présences (Phase 2) · comptabilité (Phase 3) · Pi Network (Phase 4) · messagerie, rapports PDF/Excel (Phase 5) | ⏳ le schéma de base de données existe déjà |

## Installation

Prérequis : Node.js ≥ 20, PostgreSQL ≥ 14.

```bash
npm run install:all
cp server/.env.example server/.env      # puis renseigner DATABASE_URL et JWT_SECRET
createdb enfants_benis
npm run db:migrate                       # applique les migrations
SEED_ADMIN_PASSWORD='un-mot-de-passe-solide1' npm run db:seed   # catalogue de permissions + 1er établissement + Super administrateur
npm run dev:server                       # API sur http://localhost:4000
npm run dev:client                       # application sur http://localhost:5173
```

Se connecter avec `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD`, **changer ce mot de passe**, puis :
1. *Établissements* : compléter nom, adresse, coordonnées GPS, textes de la vitrine, documents obligatoires.
2. *Années scolaires* : créer l'année en cours.
3. *Classes et niveaux* : créer les classes (les niveaux standards sont préconfigurés).
4. *Utilisateurs* : créer directeur, secrétaires, etc.

## Tests

```bash
createdb enfants_benis_test
TEST_DATABASE_URL=postgres://user:pass@localhost:5432/enfants_benis_test npm test
```
24 tests automatisés (authentification, permissions, isolation entre établissements, confidentialité entre parents, circuit d'inscription, plafond d'effectif, documents).

## Déploiement

- **API** : `npm --prefix server run build`, puis `node server/dist/src/index.js` avec les variables de `.env.example`. Exécuter `npm run db:migrate` à chaque mise à jour. `NODE_ENV=production` active les cookies `Secure` et exige un `JWT_SECRET` de 32 caractères minimum.
- **Frontend** : `npm --prefix client run build` produit `client/dist` (fichiers statiques).
- Servir frontend et API **sous le même domaine en HTTPS** (reverse proxy : `/api` → API, le reste → `client/dist` avec repli sur `index.html`). Renseigner `CLIENT_ORIGINS` avec l'URL publique.
- Stockage des documents : `STORAGE_DIR` doit être un volume persistant, hors dossier public, **sauvegardé**.
- Sauvegardes : planifier `pg_dump` quotidien de la base + sauvegarde du dossier de stockage.
- E-mails : la réinitialisation de mot de passe est prête mais **aucun service d'envoi n'est branché** (en production, le lien n'est pas affiché ; voir `server/src/routes/auth.ts`, repère `TODO(production)`).

## Documentation

- `docs/ARCHITECTURE.md` : architecture, modèle de données, sécurité, plan des phases.
- `docs/GUIDE_ADMINISTRATION.md` : guide d'utilisation pour la direction et le secrétariat.

## Phase 2 — Pédagogie (livrée)

- **Enseignants** : espace dédié `/enseignant` (classes, notes, présences, observations, bulletins du professeur principal). Un enseignant ne voit et ne modifie que ses classes et ses matières (contrôle côté serveur).
- **Configuration** (admin) : matières (unicité par établissement), affectation matière/enseignant/coefficient par classe, professeur principal, périodes, règles de calcul (barème, moyenne de passage, poids par type d'évaluation, appréciations) par établissement, ordre ou niveau.
- **Notes** : évaluations (devoir, interrogation, composition, examen), saisie avec validation du barème, absence = note vide (exclue de la moyenne).
- **Bulletins** : BROUILLON → VALIDÉ (figé, notes verrouillées) → PUBLIÉ (parents notifiés). Réouverture motivée et journalisée. PDF d'une page. Rang avec ex æquo.
- **Présences** : appel par classe et par date ; les parents ne sont notifiés qu'à la première déclaration d'une absence ou d'un retard.
- **Calendrier scolaire** par établissement. **Parents** : bulletins publiés, absences, observations visibles de leurs seuls enfants.
- Choix assumé : pas de notification « nouvelle note » — les notes restent invisibles aux parents jusqu'à la publication du bulletin.
- Tests : `npm test` dans `server/` (45 tests).
