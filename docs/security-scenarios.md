# Scénarios de sécurité & Rapport de tests — Lunflow SecureData

Tous les résultats ci-dessous proviennent d'exécutions **réelles** contre MongoDB 7.0.48 (`--auth`, SCRAM-SHA-256) et l'API Express (`tests/` + `database/tests/rbac-native-tests.js`).

## 1. Les 7 scénarios de sécurité détaillés

### Scénario 1 — Confidentialité RH
1. **Contexte métier** : Un agent RH crée/met à jour les dossiers employés ; un responsable financier tente de consulter les salaires ou la paie.
2. **Risque de sécurité** : Divulgation de rémunérations confidentielles et données personnelles (RGPD / loi tunisienne 2004-63).
3. **Utilisateurs impliqués** : `hr.agent@lunflow.test` (`HR_AGENT`), `hr.manager@lunflow.test` (`HR_MANAGER`), `finance.manager@lunflow.test` (`FINANCE_MANAGER`).
4. **Permissions requises** : `EMPLOYEES_READ` (annuaire RH), `EMPLOYEES_READ_SENSITIVE` & `PAYROLL_READ` (salaires/paie).
5. **Configuration MongoDB** : `hrAgentRole` possède `find/insert/update` sur `employees` mais **aucun** privilège sur `payroll` ni sur `invoices`. `financeManagerRole` n'a **aucun** privilège sur `employees` ou `payroll`.
6. **Implémentation API** : `hrRoutes.js` applique `authorizePermission()` et projette `{ salary: 0, birthDate: 0, address: 0 }` pour `HR_AGENT`.
7. **Test réussi** : `S1-T01` (HR Agent lit les employés sans `salary`), `S1-T05` (HR Manager lit employés + `salary` + `payroll`).
8. **Test d'échec attendu** : `S1-T02` (HR Agent → `GET /api/hr/payroll`), `S1-T04` (Finance Manager → `GET /api/hr/employees` et `/payroll`), `M14`/`M15` (MongoDB natif).
9. **Résultat attendu** : HTTP 403 + événement `DENIED` ; MongoDB code `13 Unauthorized`.
10. **Résultat réel** : **PASS** — HTTP 403 (`PAYROLL_READ` / `EMPLOYEES_READ`) + code 13 MongoDB + événement journalisé.

### Scénario 2 — Protection des données financières
1. **Contexte métier** : Un comptable enregistre des factures ; un responsable logistique tente de lire les transactions financières.
2. **Risque de sécurité** : Fraude comptable, consultation non autorisée de la trésorerie, élévation vers l'administration des rôles.
3. **Utilisateurs impliqués** : `accountant@lunflow.test` (`ACCOUNTANT`), `logistics.manager@lunflow.test` (`LOGISTICS_MANAGER`).
4. **Permissions requises** : `INVOICES_CREATE`, `INVOICES_APPROVE` (Manager uniquement), `TRANSACTIONS_READ`, `BUDGETS_READ`.
5. **Configuration MongoDB** : `accountantRole` : `find/insert/update` sur `invoices` (sans `remove`), `find` sur `transactions`, **aucun** accès sur `budgets` ni `application_roles`. `logisticsRole` : aucun accès Finance.
6. **Implémentation API** : `financeRoutes.js` bloque l'approbation (`status: 'approved'`) par le comptable (séparation des tâches).
7. **Test réussi** : `S2-T06` (Comptable crée une facture), `M10` (insert natif).
8. **Test d'échec attendu** : `S2-T06` (approbation par comptable → 403, budgets → 403, admin roles → 403), `S2-T07` (Logistique → transactions → 403), `M11`/`M13`/`M18`.
9. **Résultat attendu** : Rejet HTTP 403 + code 13 MongoDB.
10. **Résultat réel** : **PASS**.

### Scénario 3 — Protection logistique
1. **Contexte métier** : Le responsable logistique met à jour l'inventaire ; un responsable de production tente de modifier un fournisseur.
2. **Risque de sécurité** : Altération frauduleuse des fournisseurs ou des niveaux de stock par un département externe.
3. **Utilisateurs impliqués** : `logistics.manager@lunflow.test`, `production.manager@lunflow.test`.
4. **Permissions requises** : `INVENTORY_UPDATE`, `SUPPLIERS_UPDATE`.
5. **Configuration MongoDB** : `logisticsRole` limité aux 5 collections logistiques ; `productionRole` n'a aucun privilège sur `suppliers`.
6. **Implémentation API** : `logisticsRoutes.js` protégé par `authorizePermission()`.
7. **Test réussi** : `S3-T08` (Logistics Manager met à jour `STK001`), `M16`.
8. **Test d'échec attendu** : `S3-T08` (Production Manager → `PUT /api/logistics/suppliers/SUP001`), `M23`.
9. **Résultat attendu** : HTTP 403 (`SUPPLIERS_UPDATE`) + code 13 MongoDB.
10. **Résultat réel** : **PASS**.

### Scénario 4 — Sécurité de la production
1. **Contexte métier** : Le responsable production gère les ordres de fabrication ; un comptable tente de modifier un ordre (`PROD001`).
2. **Risque de sécurité** : Sabotage ou perturbation de la chaîne de production.
3. **Utilisateurs impliqués** : `production.manager@lunflow.test`, `accountant@lunflow.test`.
4. **Permissions requises** : `PRODUCTION_ORDERS_CREATE`, `PRODUCTION_ORDERS_UPDATE`.
5. **Configuration MongoDB** : `productionRole` uniquement sur `production_orders`, `machines`, `production_reports`. `accountantRole` sans accès Production.
6. **Implémentation API** : `productionRoutes.js` protégé par `authorizePermission()`.
7. **Test réussi** : `S4-T09` (Production Manager lit les ordres), `M20`.
8. **Test d'échec attendu** : `S4-T09` (Accountant → `PUT /api/production/orders/PROD001`), `M24`.
9. **Résultat attendu** : HTTP 403 (`PRODUCTION_ORDERS_UPDATE`) + code 13 MongoDB.
10. **Résultat réel** : **PASS**.

### Scénario 5 — Accès direct non autorisé à MongoDB
1. **Contexte métier** : Un utilisateur tente de se connecter directement à MongoDB avec une identité sans rôle (`lf_intruder`), sans identifiants, ou avec un mauvais mot de passe.
2. **Risque de sécurité** : Contournement total de l'application web si la base de données n'impose pas son propre RBAC.
3. **Utilisateurs impliqués** : `lf_intruder` (sans rôle), utilisateur anonyme, `lf_hr_agent` avec mot de passe erroné.
4. **Permissions requises** : Authentification SCRAM-SHA-256 + rôle MongoDB explicite.
5. **Configuration MongoDB** : `mongod --auth --setParameter authenticationMechanisms=SCRAM-SHA-256`.
6. **Implémentation API** : Aucun secret MongoDB dans le frontend ; `errorHandler.js` masque les détails internes.
7. **Test réussi** : `M49`–`M52` (le DBA crée, attribue, révoque un rôle temporaire).
8. **Test d'échec attendu** : `M42`–`M45`, `N05` (`lf_intruder`, anonyme, mauvais mot de passe).
9. **Résultat attendu** : MongoDB `code 13 Unauthorized` et `code 18 AuthenticationFailed`.
10. **Résultat réel** : **PASS** (prouvé via `mongosh` et le driver Node.js).

### Scénario 6 — Propriété des données employé (Ownership)
1. **Contexte métier** : L'employée `EMP014` (`employee@lunflow.test`) consulte sa propre fiche et ses bulletins de paie, puis tente d'accéder à ceux de `EMP015`.
2. **Risque de sécurité** : Usurpation horizontale (IDOR) entre collègues.
3. **Utilisateurs impliqués** : `employee@lunflow.test` (`EMPLOYEE`, `EMP014`), `hr.manager@lunflow.test` (`HR_MANAGER`).
4. **Permissions requises** : Propriété (`req.user.employeeId === targetId`) ou bypass `EMPLOYEES_READ_SENSITIVE`.
5. **Configuration MongoDB** : `employeeSelfServiceRole` a `find` sur `employees_directory` (vue sans salaire), `attendance`, `payroll` (limite documentée : MongoDB ne filtre pas par document).
6. **Implémentation API** : Middleware `checkOwnership()` dans `selfServiceRoutes.js` + filtre serveur `{ employeeId: targetId }`.
7. **Test réussi** : `S6-T10` (`EMP014` lit ses propres profil/paie ; `HR_MANAGER` lit `EMP015`).
8. **Test d'échec attendu** : `S6-T10` (`EMP014` → `/api/self-service/EMP015/profile` et `/payroll`).
9. **Résultat attendu** : HTTP 403 `ACCESS_DENIED` + événement `OWNERSHIP_VIOLATION`.
10. **Résultat réel** : **PASS**.

### Scénario 7 — Auditeur en lecture seule
1. **Contexte métier** : L'auditeur consulte les factures, l'annuaire et les logs d'audit, puis tente de supprimer la facture `INV001`.
2. **Risque de sécurité** : Altération de données comptables ou falsification des journaux d'audit.
3. **Utilisateurs impliqués** : `auditor@lunflow.test` (`AUDITOR` → `lf_auditor`).
4. **Permissions requises** : Actions `find` uniquement (aucun `insert`, `update`, `remove`).
5. **Configuration MongoDB** : `auditorRole` n'accorde que `find` sur les collections autorisées + vue `employees_directory`.
6. **Implémentation API** : `AUDITOR` ne détient aucune permission `*_CREATE`, `*_UPDATE`, `*_DELETE`.
7. **Test réussi** : `S7-T11` (lecture factures, annuaire sans salaire, audit logs), `M25`–`M28`.
8. **Test d'échec attendu** : `S7-T11` (`DELETE /api/finance/invoices/INV001` → 403), `M29`–`M34`, `N03`.
9. **Résultat attendu** : HTTP 403 (`INVOICES_DELETE`) + MongoDB code `13 Unauthorized` + journalisation.
10. **Résultat réel** : **PASS**.

---

## 2. Rapport synthétique des tests de sécurité (Résultats réels)

Exécutés le **26/11/2026** sur MongoDB `7.0.48` (`lunflow_securedata`) et Node.js `v22.22.1`.

| Test | Utilisateur / Identité | Opération | Attendu | Réel | Statut |
|---|---|---|---|---|---|
| S1-T01 | HR Agent | `GET /api/hr/employees` (sans salaire) | Allow | HTTP 200 (salary absent) | PASS |
| S1-T02 | HR Agent | `GET /api/hr/payroll` | Deny | HTTP 403 (`PAYROLL_READ`) | PASS |
| S1-T03 | HR Agent | `GET /api/finance/invoices` | Deny | HTTP 403 (`INVOICES_READ`) | PASS |
| S1-T04 | Finance Manager | `GET /api/hr/payroll` | Deny | HTTP 403 (`PAYROLL_READ`) | PASS |
| S2-T06 | Accountant | `POST /api/finance/invoices` | Allow | HTTP 201 | PASS |
| S2-T06b | Accountant | `PUT /api/finance/invoices/:id` (approve) | Deny | HTTP 403 (`INVOICES_APPROVE`) | PASS |
| S2-T07 | Logistics Manager | `GET /api/finance/transactions` | Deny | HTTP 403 (`TRANSACTIONS_READ`) | PASS |
| S3-T08 | Production Manager | `PUT /api/logistics/suppliers/SUP001` | Deny | HTTP 403 (`SUPPLIERS_UPDATE`) | PASS |
| S4-T09 | Accountant | `PUT /api/production/orders/PROD001` | Deny | HTTP 403 (`PRODUCTION_ORDERS_UPDATE`) | PASS |
| S6-T10 | Employee (EMP014) | `GET /api/self-service/EMP015/payroll` | Deny | HTTP 403 (`OWNERSHIP_VIOLATION`) | PASS |
| S7-T11 | Auditor | `DELETE /api/finance/invoices/INV001` | Deny | HTTP 403 (`INVOICES_DELETE`) | PASS |
| ADM-T12 | Super Admin | `GET /api/hr/payroll` (séparation tâches) | Deny | HTTP 403 (`PAYROLL_READ`) | PASS |
| T-AUTH-07 | Anonyme | Login avec injection NoSQL `{$ne:""}` | Deny | HTTP 400 (`INVALID_INPUT`) | PASS |
| T-AUTH-08 | Accountant | Mutation cookie sans en-tête CSRF | Deny | HTTP 403 (`CSRF_TOKEN_INVALID`) | PASS |
| T-AUTH-09 | Auditor | Rejeu de JWT après logout | Deny | HTTP 401 (`TOKEN_REVOKED`) | PASS |
| M01–M54 | 12 identités MongoDB | Suite native `mongosh` (54 cas) | 54 PASS | **54 PASS / 0 FAIL** | PASS |
| Jest Suite | API + Driver + Audit | `npm test` (4 suites, 28 cas) | 28 PASS | **28 PASS / 0 FAIL** | PASS |
