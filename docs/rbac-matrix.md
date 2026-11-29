# Matrice RBAC — Lunflow SecureData

Ce document décrit les **deux niveaux** d'autorisation :

1. **Matrice applicative** (couche 2) — ce que l'API autorise pour chaque rôle applicatif.
2. **Matrice MongoDB native** (couche 1) — les privilèges réels (`actions`) accordés à chaque identité MongoDB via `db.createRole()`.

La couche MongoDB est volontairement **au moins aussi restrictive** que la couche applicative au niveau des collections : si l'API laissait passer une requête par erreur, MongoDB la refuserait.

Légende : **C** = CREATE, **R** = READ, **U** = UPDATE, **D** = DELETE, **R\*** = lecture restreinte (champs filtrés ou vue), **Rₒ** = lecture de ses propres documents uniquement (contrôle de propriété), **U\*** = mise à jour restreinte (champs / transitions limités), **D\*** = suppression conditionnelle, — = aucun accès.

## 1. Rôles applicatifs

| Code | Rôle | Département | Identité MongoDB |
|---|---|---|---|
| `SUPER_ADMIN` | Super administrateur / DBA applicatif | ADMINISTRATION | `lf_app_admin` |
| `HR_MANAGER` | Responsable RH | HR | `lf_hr_manager` |
| `HR_AGENT` | Agent RH | HR | `lf_hr_agent` |
| `FINANCE_MANAGER` | Responsable financier | FINANCE | `lf_finance_manager` |
| `ACCOUNTANT` | Comptable | FINANCE | `lf_accountant` |
| `LOGISTICS_MANAGER` | Responsable logistique | LOGISTICS | `lf_logistics` |
| `PRODUCTION_MANAGER` | Responsable production | PRODUCTION | `lf_production` |
| `AUDITOR` | Auditeur (lecture seule) | AUDIT | `lf_auditor` |
| `EMPLOYEE` | Employé (self-service) | tous | `lf_self_service` |

> `EMPLOYEE` est ajouté au cahier des charges pour implémenter le scénario 6 (propriété des données personnelles).

## 2. Matrice applicative par collection (CRUD)

| Collection | SUPER_ADMIN | HR_MANAGER | HR_AGENT | FINANCE_MGR | ACCOUNTANT | LOGISTICS_MGR | PRODUCTION_MGR | AUDITOR | EMPLOYEE |
|---|---|---|---|---|---|---|---|---|---|
| `employees` | — | C R U | C R\* U\* | — | — | — | — | R\* (vue) | Rₒ (vue) |
| `contracts` | — | C R U | R | — | — | — | — | — | — |
| `attendance` | — | R | C R U | — | — | — | — | — | Rₒ |
| `payroll` | — | C R U | — | — | — | — | — | — | Rₒ |
| `invoices` | — | — | — | C R U D\* | C R U\* | — | — | R | — |
| `transactions` | — | — | — | R | R | — | — | R | — |
| `budgets` | — | — | — | C R U | — | — | — | R | — |
| `expenses` | — | — | — | C R U | C R | — | — | R | — |
| `suppliers` | — | — | — | — | — | C R U | — | R | — |
| `inventory` | — | — | — | — | — | C R U | — | R | — |
| `stock_movements` | — | — | — | — | — | C R U | — | R | — |
| `purchase_orders` | — | — | — | — | — | C R U D\* | — | R | — |
| `deliveries` | — | — | — | — | — | C R U | — | R | — |
| `production_orders` | — | — | — | — | — | — | C R U | R | — |
| `machines` | — | — | — | — | — | — | R | R | — |
| `production_reports` | — | — | — | — | — | — | C R | R | — |
| `app_users` | C R U | — | — | — | — | — | — | — | — |
| `application_roles` | R | — | — | — | — | — | — | — | — |
| `security_events` | R | — | — | — | — | — | — | R | — |

Précisions :
- **HR_AGENT R\* / U\*** : le salaire est masqué dans les réponses ; l'agent ne peut pas modifier `salary`, `position` ni `status` (réservés au HR_MANAGER).
- **ACCOUNTANT U\*** : uniquement le champ `status`, transitions `draft → pending` et `approved → paid`. L'approbation (`pending → approved`) est réservée au FINANCE_MANAGER (séparation des tâches : celui qui saisit n'approuve pas).
- **D\*** : suppression autorisée uniquement pour une facture `draft`/`cancelled` (finance) ou une commande `draft` (logistique). Toute autre suppression est refusée par l'API ; pour les autres rôles, l'action `remove` n'existe même pas dans le rôle MongoDB.
- **Aucune suppression** sur les données RH (désactivation par `status`) ni sur `security_events` (journal *append-only*).
- **SUPER_ADMIN** n'a **aucun accès aux données métiers** : séparation des tâches entre administration de la sécurité et exploitation.

## 3. Permissions transverses

| Permission | SUPER_ADMIN | HR_MANAGER | HR_AGENT | FINANCE_MGR | ACCOUNTANT | LOGISTICS_MGR | PRODUCTION_MGR | AUDITOR | EMPLOYEE |
|---|---|---|---|---|---|---|---|---|---|
| MANAGE USERS (comptes applicatifs) | ✔ | — | — | — | — | — | — | — | — |
| MANAGE ROLES (affectation des rôles applicatifs) | ✔ | — | — | — | — | — | — | — | — |
| VIEW AUDIT LOGS | ✔ | — | — | — | — | — | — | ✔ | — |
| Consulter l'état de sécurité MongoDB | ✔ | — | — | — | — | — | — | — | — |
| Gérer utilisateurs / rôles **MongoDB** | `lf_dba` via mongosh uniquement | — | — | — | — | — | — | — | — |

> La gestion des **rôles MongoDB** (`createRole`, `grantRolesToUser`, `revokeRolesFromUser`…) n'est **pas** exposée par l'API web : elle est réservée à l'identité humaine `lf_dba` via `mongosh`. L'identité applicative `lf_app_admin` peut seulement **consulter** (`viewRole`, `viewUser`).

## 4. Codes de permission applicatifs

Définis dans [`backend/src/security/permissions.js`](../backend/src/security/permissions.js) — source unique de vérité, recopiée dans la collection `application_roles` pour affichage.

| Rôle | Permissions |
|---|---|
| SUPER_ADMIN | `USERS_READ`, `USERS_MANAGE`, `ROLES_READ`, `ROLES_MANAGE`, `AUDIT_READ`, `DB_SECURITY_READ` |
| HR_MANAGER | `EMPLOYEES_READ`, `EMPLOYEES_READ_SENSITIVE`, `EMPLOYEES_CREATE`, `EMPLOYEES_UPDATE`, `EMPLOYEES_UPDATE_SENSITIVE`, `CONTRACTS_READ`, `CONTRACTS_CREATE`, `CONTRACTS_UPDATE`, `ATTENDANCE_READ`, `PAYROLL_READ`, `PAYROLL_CREATE`, `PAYROLL_UPDATE`, `HR_REPORTS` |
| HR_AGENT | `EMPLOYEES_READ`, `EMPLOYEES_CREATE`, `EMPLOYEES_UPDATE`, `CONTRACTS_READ`, `ATTENDANCE_READ`, `ATTENDANCE_CREATE`, `ATTENDANCE_UPDATE` |
| FINANCE_MANAGER | `INVOICES_READ`, `INVOICES_CREATE`, `INVOICES_UPDATE`, `INVOICES_APPROVE`, `INVOICES_DELETE`, `TRANSACTIONS_READ`, `BUDGETS_READ`, `BUDGETS_CREATE`, `BUDGETS_UPDATE`, `EXPENSES_READ`, `EXPENSES_CREATE`, `EXPENSES_UPDATE`, `FINANCE_REPORTS` |
| ACCOUNTANT | `INVOICES_READ`, `INVOICES_CREATE`, `INVOICES_UPDATE_STATUS`, `TRANSACTIONS_READ`, `EXPENSES_READ`, `EXPENSES_CREATE` |
| LOGISTICS_MANAGER | `SUPPLIERS_*`, `INVENTORY_*`, `STOCK_MOVEMENTS_*` (C/R/U), `PURCHASE_ORDERS_READ/CREATE/UPDATE/DELETE`, `DELIVERIES_*` (C/R/U), `LOGISTICS_REPORTS` |
| PRODUCTION_MANAGER | `PRODUCTION_ORDERS_READ/CREATE/UPDATE`, `MACHINES_READ`, `PRODUCTION_REPORTS_READ/CREATE` |
| AUDITOR | `EMPLOYEES_DIRECTORY_READ`, `INVOICES_READ`, `TRANSACTIONS_READ`, `BUDGETS_READ`, `EXPENSES_READ`, `SUPPLIERS_READ`, `INVENTORY_READ`, `STOCK_MOVEMENTS_READ`, `PURCHASE_ORDERS_READ`, `DELIVERIES_READ`, `PRODUCTION_ORDERS_READ`, `MACHINES_READ`, `PRODUCTION_REPORTS_READ`, `AUDIT_READ` |
| EMPLOYEE | `SELF_PROFILE_READ`, `SELF_ATTENDANCE_READ`, `SELF_PAYROLL_READ` |

## 5. Matrice MongoDB native (couche 1)

Base : `lunflow_securedata`. Actions MongoDB : `find`, `insert`, `update`, `remove`.

| Collection | hrManagerRole | hrAgentRole | financeManagerRole | accountantRole | logisticsRole | productionRole | auditorRole | employeeSelfServiceRole | appAdminRole | authServiceRole | auditWriterRole |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `employees` | find insert update | find insert update | — | — | — | — | — | — | — | — | — |
| `employees_directory` (vue) | — | — | — | — | — | — | find | find | — | — | — |
| `contracts` | find insert update | find | — | — | — | — | — | — | — | — | — |
| `attendance` | find | find insert update | — | — | — | — | — | find | — | — | — |
| `payroll` | find insert update | — | — | — | — | — | — | find | — | — | — |
| `invoices` | — | — | find insert update remove | find insert update | — | — | find | — | — | — | — |
| `transactions` | — | — | find | find | — | — | find | — | — | — | — |
| `budgets` | — | — | find insert update | — | — | — | find | — | — | — | — |
| `expenses` | — | — | find insert update | find insert | — | — | find | — | — | — | — |
| `suppliers` | — | — | — | — | find insert update | — | find | — | — | — | — |
| `inventory` | — | — | — | — | find insert update | — | find | — | — | — | — |
| `stock_movements` | — | — | — | — | find insert update | — | find | — | — | — | — |
| `purchase_orders` | — | — | — | — | find insert update remove | — | find | — | — | — | — |
| `deliveries` | — | — | — | — | find insert update | — | find | — | — | — | — |
| `production_orders` | — | — | — | — | — | find insert update | find | — | — | — | — |
| `machines` | — | — | — | — | — | find | find | — | — | — | — |
| `production_reports` | — | — | — | — | — | find insert | find | — | — | — | — |
| `app_users` | — | — | — | — | — | — | — | — | find insert update | find update | — |
| `application_roles` | — | — | — | — | — | — | — | — | find | find | — |
| `security_events` | — | — | — | — | — | — | find | — | find | — | **insert** |
| base (`collection: ""`) | — | — | — | — | — | — | — | — | viewRole viewUser listCollections listIndexes | — | — |

Identités hors application :

| Identité | Base d'authentification | Rôles | Usage |
|---|---|---|---|
| `root` (MONGO_INITDB_ROOT_USERNAME) | `admin` | `root` | **Uniquement** l'initialisation du conteneur ; jamais utilisé par l'application |
| `lf_dba` | `admin` | `lunflowDbaRole` = `userAdmin` + `dbAdmin` + `read` sur `lunflow_securedata` | Administration humaine via mongosh : utilisateurs, rôles, index, validateurs |
| `lf_intruder` | `lunflow_securedata` | aucun | Démonstration d'un accès direct non autorisé (scénario 5) |

### Limites assumées de la couche MongoDB
- `employeeSelfServiceRole` possède `find` sur **toute** la collection `payroll` et `attendance` : MongoDB ne restreint pas par document. La restriction « ses propres documents » est imposée par l'API (`checkOwnership` + filtre `employeeId` forcé). Alternative plus stricte évoquée dans le rapport : vues par utilisateur, *Queryable Encryption* ou comptes MongoDB individuels.
- `hrAgentRole` doit pouvoir lire `employees` pour mettre à jour des fiches : le masquage du salaire est donc applicatif. L'auditeur, lui, n'a accès **qu'à la vue** `employees_directory` qui exclut physiquement les champs sensibles.
- Le refus de `remove` sur une facture *approuvée* par le FINANCE_MANAGER est une règle métier (applicative) : MongoDB accorde `remove` sur la collection.
