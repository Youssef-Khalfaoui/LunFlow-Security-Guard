# Présentation Universitaire — Lunflow SecureData
**Sécurité et contrôle d'accès au Big Data — MongoDB RBAC**

---

## Slide 1 — Page de garde
- **Titre :** Lunflow SecureData : Gestion sécurisée des données d'entreprise avec MongoDB RBAC
- **Cours :** Sécurité et contrôle d'accès au Big Data
- **Technologies :** MongoDB 7.0 · Node.js / Express · React 19 / Meta Astryx · Docker Compose
- **Objectif :** Démontrer une sécurité réelle à deux couches (MongoDB natif + API)

---

## Slide 2 — Présentation de Lunar TC & Lunflow
- **Éditeur :** **Lunar TC** (Sfax, Tunisie — fondée par **Mahdi Ghribi**, écosystème *Orange Fab Tunisie*)
- **Plateforme :** **Lunflow** (`lunflow.com`) — plateforme **No-Code / Low-Code BPM & workflows** propulsée par l'IA (*Dreyba AI*), éliminant papier, e-mails et fichiers Excel
- **Contexte :** **BIGTECH Africa 2025** (9–11 sept. 2025, Parc des Expositions du Kram, Tunis)
- **Domaines couverts :**
  - **GRH** (recrutement, onboarding, absences — étendu en démo à contrats & paie)
  - **Finance** (factures fournisseurs, notes de frais, budgets, transactions)
  - **Logistique** (commandes, livraisons, stocks & réapprovisionnement)
  - **Production** (planification, ordres de fabrication, maintenance préventive)
  - **Qualité & Sécurité (HSE)** (audits, incidents, traçabilité)
- *Cadre académique :* simulation pédagogique avec données 100 % synthétiques.

---

## Slide 3 — Contexte et problématique
- Base ERP centralisée = cible critique en cas d'accès non cloisonné.
- **7 menaces internes traitées :**
  1. RH lisant les transactions financières
  2. Logistique lisant les salaires
  3. Production modifiant un contrat RH
  4. Comptable modifiant un ordre de production
  5. Suppression non autorisée d'enregistrements
  6. Accès à l'administration sans privilège
  7. Employé consultant le dossier d'un autre employé (IDOR)

---

## Slide 4 — Objectifs du projet
- **Triade CIA :** Confidentialité, Intégrité, Disponibilité
- **Moindre privilège :** chaque rôle n'a que le strict nécessaire
- **Séparation des tâches :** DBA ≠ exploitation ; Comptable (saisie) ≠ Manager (approbation)
- **Défense en profondeur :** MongoDB RBAC natif + RBAC applicatif
- **Audit immuable :** traçabilité complète des accès autorisés et refusés

---

## Slide 5 — Données sensibles de l'entreprise
- **Critiques :** `app_users` (hash bcrypt), `employees.salary`, `payroll`, `contracts`, `transactions`, `security_events`
- **Opérationnelles sensibles :** `invoices`, `budgets`, `purchase_orders`, `production_orders`
- **Stratégie :** validation `$jsonSchema` stricte + vue MongoDB `employees_directory` sans salaire

---

## Slide 6 — Architecture technique (2 couches)
- **Frontend React + Meta Astryx** (aucun secret DB)
- ↓ Cookie JWT `httpOnly` + en-tête CSRF `X-CSRF-Token`
- **Couche 2 (Express) :** Helmet, sanitisation NoSQL, `authenticateToken` (relecture DB), `authorizePermission`, `checkOwnership`
- ↓ Mapping serveur Rôle applicatif → Pool MongoDB dédié
- **Couche 1 (MongoDB 7 `--auth`) :** SCRAM-SHA-256 + 11 rôles personnalisés + `lf_audit_writer` (insert seul)

---

## Slide 7 — Modélisation MongoDB (`lunflow_securedata`)
- **19 collections** regroupées en 5 domaines + **1 vue** (`employees_directory`)
- **Validation `$jsonSchema` stricte** (`additionalProperties: false`, `validationAction: "error"`)
- **35 index** dont un index **TTL (365 jours)** sur `security_events`
- Identifiants métiers lisibles (`EMP001`, `INV001`, `STK001`, `PROD001`)

---

## Slide 8 — Principe du RBAC (2 niveaux complémentaires)
- **Pourquoi MongoDB RBAC natif ne suffit pas seul ?**
  - MongoDB RBAC agit au niveau **collection / action** (`find`, `insert`, `update`, `remove`).
  - Il ne gère pas la propriété par document (`EMP014` ne voit que `EMP014`).
- **Pourquoi le RBAC applicatif ne suffit pas seul ?**
  - En cas de bug ou d'accès direct DB, un compte unique `readWrite` expose toute la base.
- **Solution :** combiner les deux couches !

---

## Slide 9 — Matrice des permissions (synthèse)
- `HR_MANAGER` : RH complet (avec salaires & paie) · Aucun accès Finance/Logistique/Prod
- `HR_AGENT` : Employés (sans salaires), Présences, Contrats (R) · **Pas de paie**
- `FINANCE_MANAGER` : Finance complète + approbation/suppression brouillons
- `ACCOUNTANT` : Factures (C/R/U limité), Dépenses (C/R), Transactions (R) · **Pas de budgets**
- `LOGISTICS_MANAGER` / `PRODUCTION_MANAGER` : cloisonnement strict par département
- `AUDITOR` : Lecture seule (vue annuaire sans salaire + audit) · **Aucune écriture**
- `SUPER_ADMIN` : Comptes, rôles, supervision, inspection DB · **Aucune donnée métier**

---

## Slide 10 — Création des rôles MongoDB (`db.createRole`)
- 11 rôles personnalisés dans `lunflow_securedata` + `lunflowDbaRole` dans `admin`
- Exemple `auditWriterRole` : `{ collection: "security_events", actions: ["insert"] }` → **append-only**
- Exemple `auditorRole` : `find` sur `employees_directory` (vue), **refusé** sur `employees`
- Aucun compte applicatif n'utilise `root` ni `readWrite`

---

## Slide 11 — Scénarios de sécurité couverts (S1 → S7)
- **S1 :** Agent RH vs Finance sur la paie → HTTP 403 + MongoDB code 13
- **S2 :** Comptable crée facture, refusé sur approbation & budgets ; Logistique refusé sur transactions
- **S3 & S4 :** Cloisonnement bidirectionnel Logistique ↔ Production ↔ Finance
- **S5 :** Connexion directe `lf_intruder` / anonyme / mauvais mot de passe → rejet MongoDB natif
- **S6 :** Employé `EMP014` tente de lire `EMP015` → HTTP 403 `OWNERSHIP_VIOLATION`
- **S7 :** Auditeur tente `DELETE INV001` → HTTP 403 + MongoDB code 13

---

## Slide 12 — Démonstration pratique (Live)
1. Login **HR Agent** → liste employés (salaire masqué) → tentative Finance → **Access Denied**
2. Login **Accountant** → création facture → tentative Paie → **Access Denied**
3. Login **Auditor** → lecture autorisée → tentative suppression → **Access Denied**
4. Login **Employee (`EMP014`)** → propres fiches OK → tentative `EMP015` → **Access Denied**
5. Login **Super Admin** → tableau de bord Sécurité (Recharts) + vue live MongoDB RBAC
6. Terminal `mongosh` en tant que `lf_dba` → exécution en direct des 54 tests natifs

---

## Slide 13 — Résultats des tests (vérifiés)
- **Tests MongoDB natifs (`mongosh`) :** **54 / 54 PASS** (0 échec)
- **Tests API & Sécurité (Jest + Supertest) :** **28 / 28 PASS** (4 suites, 5,3 s)
  - Authentification, JWT expiré/révoqué, CSRF, injection NoSQL : **9 / 9 PASS**
  - Autorisation & Scénarios S1–S7 : **12 / 12 PASS**
  - Driver MongoDB direct : **5 / 5 PASS**
  - Audit & Dashboard : **2 / 2 PASS**

---

## Slide 14 — Limites et perspectives
- **Limites assumées :**
  - Isolation par document (S6) assurée par l'API (limite native de MongoDB RBAC)
  - TLS / chiffrement au repos non activés en démo locale
- **Perspectives :**
  - MongoDB *Queryable Encryption* / CSFLE pour les salaires
  - mTLS + coffre-fort de secrets (HashiCorp Vault)
  - Export SIEM temps réel des événements `security_events`

---

## Slide 15 — Conclusion
- **Lunflow SecureData** prouve qu'une architecture **Zero-Trust / Least-Privilege** avec MongoDB RBAC est concrètement réalisable et vérifiable.
- Chaque refus est **réel** (API + moteur MongoDB) et **tracé** de manière immuable.
- Merci pour votre attention — Questions & Démonstration en direct.
