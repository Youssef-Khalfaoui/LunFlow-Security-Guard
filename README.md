# Lunflow SecureData

**Secure Enterprise Data Management System Using MongoDB Role-Based Access Control (RBAC)**  
Projet académique — *Sécurité et contrôle d'accès au Big Data*.

> **Contexte :** Inspiré de **Lunflow** (`lunflow.com`), la plateforme tunisienne **No-Code / Low-Code BPM & workflows** propulsée par l'IA développée par **Lunar TC** (Sfax, Tunisie — fondée par Mahdi Ghribi) pour la gestion des processus **GRH, Finance, Logistique, Production et Qualité/Sécurité (HSE)** (écosystème **BIGTECH Africa 2025**, Tunis). **Lunflow SecureData** est une simulation académique étendue aux contrats et à la paie afin d'illustrer la confidentialité des données sensibles ; toutes les données sont 100 % synthétiques.

## Architecture de sécurité (2 couches)
1. **Couche 1 — MongoDB Native RBAC :** MongoDB 7.0 démarré avec `--auth` (SCRAM-SHA-256), **11 rôles personnalisés** dans `lunflow_securedata` + `lunflowDbaRole` dans `admin`, **12 identités DB distinctes**, **19 collections** validées par `$jsonSchema` strict, **1 vue** sans salaire (`employees_directory`), et journal d'audit **append-only** (`lf_audit_writer` : `insert` uniquement).
2. **Couche 2 — RBAC applicatif Express :** Authentification bcrypt + JWT HS256 en cookie `httpOnly`, protection CSRF *double-submit*, relecture serveur du rôle à chaque requête, pools MongoDB séparés par identité, contrôle de propriété employé (`checkOwnership`), masquage de champs sensibles et validation Zod stricte.
3. **Frontend :** React 19, Vite 8, Tailwind CSS 4, Recharts et le design system open-source **Meta Astryx** (`@astryxdesign/core` + `@astryxdesign/theme-neutral`).

---

## Installation et exécution locale (depuis un environnement vierge)

### 1. Prérequis
- Docker & Docker Compose v2+
- Node.js 20+ (testé sur Node `v22.22.1`) et npm
- Git

### 2. Ouvrir le projet & installer les dépendances
```bash
cd lunflow-securedata
(cd backend && npm install)
(cd frontend && npm install)
```

### 3. Configurer les variables d'environnement
Générez un fichier `.env` contenant des secrets aléatoires (permissions `600`, ignoré par Git) :
```bash
./scripts/generate-env.sh
```
*(Ou copiez `.env.example` vers `.env` et remplacez les mots de passe.)*

### 4. Démarrer MongoDB et initialiser la base (collections, validateurs, index, rôles, utilisateurs, données synthétiques)
```bash
./scripts/db-reset.sh
```
Ce script lance le conteneur `lunflow-securedata-mongo` (port local `127.0.0.1:27018`), crée les 19 collections + la vue `employees_directory`, les 35 index, les 11 rôles MongoDB personnalisés, les 12 utilisateurs MongoDB + `lf_dba`, et insère les données synthétiques.

### 5. Démarrer le backend (Terminal 1)
```bash
cd backend
npm start
# API disponible sur http://127.0.0.1:4000
```

### 6. Démarrer le frontend (Terminal 2)
```bash
cd frontend
npm run dev
# Interface disponible sur http://localhost:5173
```

---

## Comptes de démonstration (mot de passe : `Lunflow@2026!`)

| Email | Rôle applicatif | Identité MongoDB | Portée |
|---|---|---|---|
| `dba.admin@lunflow.test` | `SUPER_ADMIN` | `lf_app_admin` | Utilisateurs, rôles, audit, statut DB (aucune donnée métier) |
| `hr.manager@lunflow.test` | `HR_MANAGER` | `lf_hr_manager` | RH complet (incluant salaires & paie) |
| `hr.agent@lunflow.test` | `HR_AGENT` | `lf_hr_agent` | Employés (salaires masqués), présences, contrats (R) |
| `finance.manager@lunflow.test` | `FINANCE_MANAGER` | `lf_finance_manager` | Factures (dont approbation), budgets, dépenses, transactions |
| `accountant@lunflow.test` | `ACCOUNTANT` | `lf_accountant` | Factures (sans approbation), dépenses, transactions (pas de budgets) |
| `logistics.manager@lunflow.test` | `LOGISTICS_MANAGER` | `lf_logistics` | Fournisseurs, inventaire, mouvements, commandes, livraisons |
| `production.manager@lunflow.test` | `PRODUCTION_MANAGER` | `lf_production` | Ordres de production, machines, rapports |
| `auditor@lunflow.test` | `AUDITOR` | `lf_auditor` | Lecture seule autorisée + vue annuaire + audit |
| `employee@lunflow.test` | `EMPLOYEE` (`EMP014`) | `lf_self_service` | Espace personnel uniquement (scénario 6 ownership) |
| `disabled.agent@lunflow.test` | `HR_AGENT` (désactivé) | — | Test de blocage de compte désactivé |

---

## Tests de sécurité et inspection `mongosh`

### Tests RBAC natifs MongoDB (54 tests réels via `mongosh`)
```bash
docker exec lunflow-securedata-mongo mongosh --quiet \
  --file /lunflow-db/tests/rbac-native-tests.js
```

### Inspection des rôles, utilisateurs et privilèges en tant que DBA (`lf_dba`)
```bash
set -a && source .env && set +a
docker exec lunflow-securedata-mongo mongosh --quiet \
  -u lf_dba -p "$LF_DBA_PASSWORD" --authenticationDatabase admin \
  --file /lunflow-db/tests/inspect-rbac.js
```

### Exemples de gestion des rôles par le DBA (créer, attribuer, modifier, révoquer, supprimer)
```bash
set -a && source .env && set +a
docker exec lunflow-securedata-mongo mongosh --quiet \
  -u lf_dba -p "$LF_DBA_PASSWORD" --authenticationDatabase admin \
  --file /lunflow-db/roles/manage-roles-examples.js
```

### Tests automatisés API, Authentification, RBAC et Intégration (Jest + Supertest — 28 tests)
```bash
cd backend && npm test
```

### Réinitialisation complète pour démonstration
```bash
./scripts/db-reset.sh
```

---

## Documentation académique incluse
- [Architecture technique](./docs/architecture.md)
- [Conception de la base de données](./docs/database-design.md)
- [Matrice RBAC complète (Couche 1 + Couche 2)](./docs/rbac-matrix.md)
- [Scénarios de sécurité & Rapport de tests](./docs/security-scenarios.md)
- [Rapport technique complet en français (19 sections)](./docs/rapport-technique-fr.md)
- [Présentation universitaire en français (15 slides)](./docs/presentation-fr.md)
- [Guide de démonstration pratique](./docs/demonstration-guide.md)
