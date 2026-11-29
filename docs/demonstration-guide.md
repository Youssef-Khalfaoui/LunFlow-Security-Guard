# Guide de démonstration académique — Lunflow SecureData

Ce guide permet de dérouler une soutenance fluide de **10 à 12 minutes** prouvant que la sécurité est réellement appliquée par **MongoDB** et par l'**API Express**.

## Préparation (1 minute avant la soutenance)
```bash
./scripts/db-reset.sh          # repart d'une base propre
cd backend && npm start        # terminal 1 (API sur http://127.0.0.1:4000)
cd frontend && npm run dev     # terminal 2 (UI sur http://127.0.0.1:5173)
```
Ouvrir `http://localhost:5173`. Mot de passe de tous les comptes de démonstration : `Lunflow@2026!`.

## Fil conducteur de la démonstration

### Étape 1 — HR Agent (`hr.agent@lunflow.test`)
1. Cliquer sur **HR Agent** puis **Sign in**.
2. Ouvrir **Human Resources → Employees** : les employés s'affichent, **sans la colonne salaire** (bannière *Field-Level Confidentiality Active*).
3. Retourner au **Dashboard** → dans *Live Backend RBAC Verification*, cliquer **Test** sur **Finance Invoices** et **HR Payroll** → **HTTP 403 Access Denied** (`INVOICES_READ` / `PAYROLL_READ`).

### Étape 2 — Accountant (`accountant@lunflow.test`)
1. Se déconnecter puis se connecter en **Accountant**.
2. Ouvrir **Finance → Invoices** → créer une nouvelle facture brouillon (**New Invoice**).
3. Montrer l'absence de bouton *Approve* (séparation des tâches) et tester **HR Payroll** depuis le Dashboard → **HTTP 403 Access Denied**.

### Étape 3 — Auditor (`auditor@lunflow.test`)
1. Se connecter en **Auditor (Read-Only)**.
2. Montrer l'accès en lecture aux factures, à l'inventaire et à l'annuaire employés (sans salaire, servi depuis la **vue MongoDB** `employees_directory`).
3. Dans le Dashboard, cliquer **Test** sur **Delete Invoice (INV001)** → **HTTP 403 Access Denied** (`INVOICES_DELETE`).

### Étape 4 — Employee Self-Service (`employee@lunflow.test` — `EMP014`)
1. Se connecter en **Employee (EMP014)** et ouvrir **My Employee Space**.
2. Montrer ses propres bulletins de paie et présences (`EMP014`).
3. Cliquer sur **Attempt Other Employee (EMP015)** → **HTTP 403 Access Denied** (`OWNERSHIP_VIOLATION`).

### Étape 5 — Super Admin (`dba.admin@lunflow.test`) & Supervision
1. Se connecter en **Super Admin / DBA**.
2. Ouvrir **Security & Admin → Security Monitoring** : montrer les graphiques Recharts, le compteur de requêtes refusées et la liste des activités suspectes générées pendant les étapes 1 à 4.
3. Ouvrir **Security & Admin → MongoDB RBAC Status** : montrer les 11 rôles personnalisés et les 12 utilisateurs SCRAM-SHA-256 lus en direct depuis MongoDB.

### Étape 6 — Preuve directe dans `mongosh` (couche 1)
Dans un terminal, prouver que MongoDB lui-même applique le RBAC sans passer par l'application :
```bash
# Inspecter utilisateurs, rôles et privilèges en tant que DBA
set -a && source .env && set +a
docker exec lunflow-securedata-mongo mongosh --quiet \
  -u lf_dba -p "$LF_DBA_PASSWORD" --authenticationDatabase admin \
  --file /lunflow-db/tests/inspect-rbac.js

# Exécuter les 54 tests RBAC natifs (code 13 Unauthorized / code 18 AuthFailed)
docker exec lunflow-securedata-mongo mongosh --quiet \
  --file /lunflow-db/tests/rbac-native-tests.js
```
