# Conception et implémentation d'un système de gestion sécurisée des données avec MongoDB RBAC : Cas de l'entreprise Lunflow

**Module :** Sécurité et contrôle d'accès au Big Data  
**Projet :** Lunflow SecureData  
**Stack technique :** MongoDB 7.0 (RBAC natif & SCRAM-SHA-256), Node.js / Express, React 19 / Vite / Tailwind CSS / Meta Astryx  

---

## 1. Introduction générale
La centralisation des données d'entreprise au sein de plateformes ERP modernes facilite le pilotage opérationnel, mais concentre également des risques majeurs de confidentialité, d'intégrité et de traçabilité. Dans les architectures NoSQL telles que MongoDB, une erreur fréquente consiste à connecter toute l'application avec un compte administrateur unique (`root` ou `readWriteAnyDatabase`) en déléguant la sécurité uniquement au code applicatif — voire à l'interface utilisateur.

Le présent projet, **Lunflow SecureData**, démontre comment concevoir et déployer une **défense en profondeur** associant :
- **Couche 1 :** le contrôle d'accès basé sur les rôles (**RBAC**) natif de MongoDB (authentification SCRAM-SHA-256, rôles personnalisés par collection, identités distinctes par rôle métier) ;
- **Couche 2 :** l'autorisation applicative côté serveur (JWT en cookie `httpOnly`, protection CSRF, middlewares centralisés, masquage de champs, contrôle de propriété par document et journalisation immuable).

## 2. Présentation de l'entreprise et de la plateforme Lunflow
Le cas d'étude s'appuie sur **Lunflow** (`lunflow.com`), une plateforme tunisienne **No-Code / Low-Code** propulsée par l'intelligence artificielle (incluant notamment l'assistant *Dreyba AI*), dédiée à la **gestion des processus métier (BPM)**, à l'automatisation des flux de travail (*workflows*) et à la centralisation de bases de données collaboratives.

- **Éditeur :** **Lunar TC**, entreprise technologique basée à **Sfax (Tunisie)** et fondée par **Mahdi Ghribi** (accompagnée dans l'écosystème tech tunisien, notamment par *Orange Fab Tunisie*).
- **Positionnement :** Contrairement à un ERP traditionnel rigide, Lunflow agit comme une couche agile permettant d'éliminer le papier, les e-mails dispersés et les fichiers Excel au profit de workflows digitaux structurés, de circuits de validation et de tableaux de bord temps réel (web et mobile).
- **Contexte BIGTECH Africa 2025 :** Présenté dans l'écosystème du salon **BIGTECH Africa 2025** (2e édition, 9–11 septembre 2025 au Parc des Expositions du Kram, Tunis), le périmètre fonctionnel de Lunflow couvre les départements clés suivants :
  - **Gestion des Ressources Humaines (GRH) :** recrutement, *onboarding*, formations/compétences, congés et absences ;
  - **Finance :** validation des factures fournisseurs, notes de frais, suivi du budget annuel, analyse revenus/dépenses ;
  - **Logistique :** commandes, livraisons, gestion des stocks et réapprovisionnements, suivi du transport ;
  - **Production :** planification, ordres de fabrication (OF), nouveaux produits, maintenance préventive ;
  - **Qualité, Santé & Sécurité (HSE) :** contrôles qualité, audits internes/externes, plans d'actions correctives et incidents de sécurité — avec gestion des équipes, rôles, permissions et traçabilité.

> *Avertissement académique :* **Lunflow SecureData** est une **simulation pédagogique** inspirée des domaines métiers publics de Lunflow. Pour répondre aux objectifs du cours *Sécurité et contrôle d'accès au Big Data* (notamment la protection de la confidentialité salariale), le modèle de données étend le périmètre GRH avec la gestion des contrats et de la paie (`contracts`, `payroll`). Aucune donnée, infrastructure interne, client ou employé réel de Lunar TC / Lunflow n'est utilisé : toutes les données du projet sont strictement synthétiques.

## 3. Contexte et problématique
Une base de données centralisée regroupe les informations des quatre départements. Sans cloisonnement strict, sept menaces internes critiques apparaissent :
1. Un employé RH consulte les transactions financières.
2. Un employé logistique accède aux salaires confidentiels.
3. Un superviseur de production modifie un contrat de travail.
4. Un comptable altère un ordre de fabrication.
5. Un utilisateur non autorisé supprime des enregistrements critiques.
6. Un utilisateur appelle une route d'administration sans privilège.
7. Un employé consulte ou modifie le dossier personnel d'un collègue (IDOR).

**Problématique :** Comment garantir que chaque collaborateur réalise ses tâches légitimes tout en empêchant techniquement — au niveau de l'API **et** au niveau du moteur MongoDB — tout accès non autorisé ?

## 4. Objectifs du projet
- Appliquer la triade **CIA** (Confidentialité, Intégrité, Disponibilité).
- Mettre en œuvre le **principe du moindre privilège** et la **séparation des tâches**.
- Exploiter réellement les mécanismes natifs de MongoDB (`--auth`, `db.createRole`, `db.createUser`, vues, validation `$jsonSchema`).
- Compléter les limites du RBAC par collection de MongoDB via des contrôles applicatifs serveur (propriété individuelle, transitions métier, filtrage de champs).
- Assurer une **traçabilité inaltérable** (`security_events` en *append-only*) et une supervision visuelle.

## 5. Analyse des besoins
### Besoins fonctionnels
- Authentification sécurisée (email / mot de passe, verrouillage après échecs, déconnexion avec révocation immédiate).
- Modules ERP complets : RH (employés, contrats, présences, paie), Finance (factures, transactions, dépenses, budgets), Logistique (fournisseurs, stock, mouvements, commandes, livraisons), Production (ordres, machines, rapports).
- Espace employé (*self-service*) limité aux données personnelles.
- Console d'administration : comptes applicatifs, rôles, état en direct du RBAC MongoDB, tableau de bord de supervision et journaux d'audit.

### Besoins non fonctionnels (sécurité)
- Aucune exposition d'identifiants MongoDB côté client.
- Rôle toujours résolu côté serveur depuis MongoDB (jamais depuis le client).
- Reproductibilité complète en local via Docker Compose.

## 6. Identification des données sensibles
| Catégorie | Collections | Niveau de criticité | Protection appliquée |
|---|---|---|---|
| Identifiants & sessions | `app_users` | Critique | Hachage bcrypt (coût 12), projection excluant `passwordHash` |
| Rémunérations & contrats | `employees`, `payroll`, `contracts` | Critique | Isolation MongoDB + masquage `salary` + vue `employees_directory` |
| Flux financiers | `invoices`, `transactions`, `budgets`, `expenses` | Critique | Rôles Finance dédiés, séparation saisie/approbation |
| Chaîne opérationnelle | `suppliers`, `inventory`, `purchase_orders`, `production_orders` | Élevée | Cloisonnement strict Logistique / Production |
| Preuves d'audit | `security_events` | Critique | Identité `lf_audit_writer` en insertion seule (`insert`) |

## 7. Analyse des risques
| Risque | Impact | Probabilité | Contre-mesure principale |
|---|---|---|---|
| Contournement d'API / accès direct DB | Critique | Moyenne | MongoDB `--auth` + SCRAM-SHA-256 + 12 identités moindre privilège |
| Élévation de privilèges (client forgeant son rôle) | Critique | Élevée | Relecture systématique du rôle en base via `lf_auth_service` |
| Injection NoSQL (`$ne`, `$gt`) | Élevée | Moyenne | Sanitisation des clés `$`/`.` + validation stricte Zod |
| Mass assignment (`salary`, `role`, `isActive`) | Élevée | Moyenne | Schémas Zod `.strict()` + vérification explicite des permissions sensibles |
| Vol de session / CSRF | Élevée | Moyenne | Cookie `httpOnly` + `SameSite=Strict` + double-submit CSRF + `tokenVersion` |
| Falsification des logs d'audit | Critique | Faible | Identité `lf_audit_writer` sans `find`/`update`/`remove` |

## 8. Architecture générale
L'architecture retenue repose sur **6 strates** :

```mermaid
flowchart TD
    FE["Frontend React 19 + Vite + Meta Astryx"] -->|Cookie httpOnly + X-CSRF-Token| API["API REST Express"]
    API --> MW1["Sécurité HTTP : Helmet · CORS · Rate-Limit · Sanitisation NoSQL"]
    MW1 --> MW2["authenticateToken : JWT + relecture app_users via lf_auth_service"]
    MW2 --> MW3["RBAC Applicatif : authorizePermission · authorizeRole · checkOwnership"]
    MW3 --> POOL["Pool MongoDB dédié au rôle (mapping serveur uniquement)"]
    POOL --> MONGO[("MongoDB 7.0 (--auth, SCRAM-SHA-256, rôles personnalisés)")]
    MW3 -.->|auditAction| AUDIT["Pool lf_audit_writer (insert uniquement)"]
    AUDIT --> MONGO
```

Contrairement à une application classique utilisant une seule connexion MongoDB, le serveur maintient un **pool de connexions distinct par identité MongoDB** (`backend/src/config/mongoPools.js`). Ainsi, chaque requête HTTP s'exécute dans MongoDB sous l'identité technique correspondant exactement au rôle de l'employé connecté.

## 9. Modélisation de la base MongoDB
La base `lunflow_securedata` comprend **19 collections** validées par `$jsonSchema` strict (`additionalProperties: false`, `validationAction: "error"`), **35 index** (dont un index TTL de 365 jours sur `security_events`), et **1 vue** (`employees_directory`) excluant physiquement les champs RH confidentiels (`salary`, `phone`, `birthDate`, `address`). Voir le détail complet dans [`database-design.md`](./database-design.md).

## 10. Présentation du modèle RBAC
Le modèle RBAC (*Role-Based Access Control*) associe des **utilisateurs** à des **rôles**, et des **rôles** à des **permissions** sur des **ressources**.
Dans Lunflow SecureData, la distinction entre les deux couches est explicite :
- **Couche 1 — MongoDB RBAC natif :** opère au niveau `(base, collection, action)` (`find`, `insert`, `update`, `remove`). Il garantit l'isolation inter-départements même en cas de faille applicative.
- **Couche 2 — RBAC applicatif :** opère au niveau des routes, des champs sensibles (ex. `salary`), des transitions métier (ex. un comptable ne peut pas approuver une facture) et de la **propriété par document** (`employeeId === req.user.employeeId`).

## 11. Matrice des rôles et permissions
Les **9 rôles applicatifs** (`SUPER_ADMIN`, `HR_MANAGER`, `HR_AGENT`, `FINANCE_MANAGER`, `ACCOUNTANT`, `LOGISTICS_MANAGER`, `PRODUCTION_MANAGER`, `AUDITOR`, `EMPLOYEE`) sont mappés côté serveur à **9 identités MongoDB métiers**, complétées par **3 identités techniques** (`lf_auth_service`, `lf_audit_writer`, `lf_intruder`) et l'identité humaine `lf_dba` (base `admin`).  
La matrice complète (CRUD applicatif + actions MongoDB natives) est détaillée dans [`rbac-matrix.md`](./rbac-matrix.md).

## 12. Création des utilisateurs et rôles MongoDB
Extrait réel de [`database/roles/create-roles.js`](../database/roles/create-roles.js) :
```javascript
db.getSiblingDB('lunflow_securedata').createRole({
  role: 'hrAgentRole',
  privileges: [
    { resource: { db: 'lunflow_securedata', collection: 'employees' }, actions: ['find', 'insert', 'update'] },
    { resource: { db: 'lunflow_securedata', collection: 'attendance' }, actions: ['find', 'insert', 'update'] },
    { resource: { db: 'lunflow_securedata', collection: 'contracts' }, actions: ['find'] },
  ],
  roles: [],
});
```
Extrait de l'identité d'audit en ajout seul :
```javascript
db.getSiblingDB('lunflow_securedata').createRole({
  role: 'auditWriterRole',
  privileges: [
    { resource: { db: 'lunflow_securedata', collection: 'security_events' }, actions: ['insert'] },
  ],
  roles: [],
});
```
Aucun utilisateur applicatif ne reçoit `root`, `dbOwner` ou `readWrite`. Le compte `root` n'est utilisé qu'au premier démarrage du conteneur Docker.

## 13. Configuration de l'authentification
- **Base de données :** `mongod --auth --setParameter authenticationMechanisms=SCRAM-SHA-256`. Les mots de passe techniques (≥ 32 caractères aléatoires) sont injectés via `.env` (permissions `600`, ignoré par Git).
- **Application :** Mots de passe hachés via `bcrypt` (coût 12) avec politique stricte (≥ 12 caractères, majuscule, minuscule, chiffre, symbole). Session par JWT HS256 (1 h) dans un cookie `httpOnly`, `SameSite=Strict`, accompagné d'un jeton CSRF en *double-submit*. Le champ `tokenVersion` permet l'invalidation instantanée lors d'une déconnexion, d'un changement de rôle ou d'une désactivation.

## 14. Développement de l'application
- **Backend (`backend/`) :** Express 5, middlewares centralisés (`authenticateToken`, `csrfProtection`, `authorizeRole`, `authorizePermission`, `checkOwnership`, `auditAction`), validation Zod stricte, gestion d'erreurs traduisant les codes MongoDB `13` (`Unauthorized`) et `121` (`DocumentValidationFailure`) sans fuite interne.
- **Frontend (`frontend/`) :** React 19, Vite 8, Tailwind CSS 4 et le système de design open-source **Meta Astryx** (`@astryxdesign/core` + `@astryxdesign/theme-neutral`). L'interface inclut une navigation filtrée par rôle, des écrans « Access Denied » explicites (affichant la permission requise et le rôle courant), un mode clair/sombre, un module *Live RBAC Verification* et un tableau de bord de supervision Recharts.

## 15. Scénarios de sécurité
Les 7 scénarios imposés (Confidentialité RH, Protection Finance, Protection Logistique, Sécurité Production, Accès direct MongoDB, Propriété employé, Auditeur lecture seule) ont été implémentés et vérifiés de bout en bout. Le détail complet (10 rubriques par scénario) figure dans [`security-scenarios.md`](./security-scenarios.md).

## 16. Implémentation et démonstration
Le scénario de soutenance suit un fil conducteur progressif documenté dans [`demonstration-guide.md`](./demonstration-guide.md) : connexion Agent RH → refus Finance → connexion Comptable → refus Paie & Approbation → connexion Auditeur → refus Suppression → connexion Employé → refus IDOR → connexion Super Admin / DBA → inspection live `mongosh` & tableau de bord d'audit.

## 17. Tests et résultats
Deux campagnes automatisées ont été exécutées sur l'environnement réel :
1. **Tests RBAC natifs MongoDB (`database/tests/rbac-native-tests.js`) :** **54 / 54 tests réussis** (dont vérification `code 13 Unauthorized`, `code 18 AuthenticationFailed`, vue `employees_directory` sans salaire, immutabilité `lf_audit_writer`, cycle de vie DBA `createRole`/`grant`/`revoke`/`dropRole`).
2. **Tests API & Intégration Jest + Supertest (`npm test`) :** **4 suites, 28 / 28 tests réussis** en 5,3 s (authentification, révocation JWT, CSRF, injection NoSQL, scénarios S1–S7, driver natif, journalisation audit).

## 18. Limites de la solution
Par honnêteté scientifique, plusieurs limites structurelles sont assumées et documentées :
1. **Granularité par document :** Le RBAC standard de MongoDB ne filtre pas par document. L'identité `lf_self_service` possède `find` sur `payroll` et `attendance` ; l'isolation par `employeeId` repose sur la couche API (`checkOwnership`). Une évolution en production consisterait à utiliser des vues dédiées ou le chiffrement côté client (*CSFLE / Queryable Encryption*).
2. **Chiffrement au repos et TLS :** En environnement local Docker de démonstration, TLS entre l'API locale et MongoDB (`127.0.0.1`) n'est pas activé ; en production, TLS mutuel (mTLS) et chiffrement du volume de données sont indispensables.
3. **Comptes techniques mutualisés par rôle :** Plusieurs agents RH partagent l'identité MongoDB `lf_hr_agent` ; l'imputabilité nominative est assurée par le journal `security_events` qui enregistre `userId`, `username`, `role` et `mongoIdentity`.

## 19. Conclusion générale
**Lunflow SecureData** démontre concrètement qu'une sécurité Big Data robuste ne peut pas reposer uniquement sur l'interface utilisateur ni sur un compte de base de données sur-privilégié. En combinant le **RBAC natif de MongoDB** (moindre privilège par collection et par rôle), des **contrôles applicatifs rigoureux** (propriété, masquage de champs, séparation des tâches) et une **journalisation append-only**, l'application protège efficacement les actifs sensibles de l'entreprise simulée Lunflow tout en restant fluide, vérifiable et reproductible.
