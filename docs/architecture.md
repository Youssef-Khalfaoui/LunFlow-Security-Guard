# Architecture — Lunflow SecureData

> Projet académique — *Sécurité et contrôle d'accès au Big Data*.
> **Lunflow** (`lunflow.com`) est une plateforme tunisienne **No-Code / Low-Code BPM & workflows** développée par **Lunar TC** (Sfax, Tunisie — fondée par Mahdi Ghribi), couvrant les processus **GRH, Finance, Logistique, Production et Qualité/Sécurité (HSE)** (écosystème **BIGTECH Africa 2025**, Tunis). Dans ce projet, **Lunflow SecureData** constitue une **simulation académique** inspirée de ces domaines métiers (étendue aux contrats et à la paie pour illustrer la confidentialité salariale). Aucune donnée ou infrastructure réelle de Lunar TC / Lunflow n'est utilisée : toutes les données sont synthétiques.

## 1. Analyse du besoin

### 1.1 Problème métier
Dans une plateforme collaborative de gestion de processus telle que Lunflow, les données de plusieurs départements (GRH, Finance, Logistique, Production, Qualité/Audit) cohabitent au sein d'une base de données partagée. Sans contrôle d'accès strict, chaque employé connecté pourrait lire ou modifier n'importe quelle donnée : salaires, transactions financières, contrats, ordres de fabrication, etc.

Les sept situations de risque identifiées dans le cahier des charges :

| # | Situation | Contrôle attendu |
|---|---|---|
| R1 | Un employé RH tente de lire les transactions financières | Refus (app + MongoDB) |
| R2 | Un employé logistique tente de lire les salaires | Refus (app + MongoDB) |
| R3 | Un superviseur de production tente de modifier un contrat | Refus (app + MongoDB) |
| R4 | Un comptable tente de modifier un ordre de production | Refus (app + MongoDB) |
| R5 | Un employé non autorisé tente de supprimer des enregistrements | Refus : action `remove` non accordée |
| R6 | Accès à un endpoint d'administration sans privilège | HTTP 403 + journalisation |
| R7 | Un employé tente de lire/modifier la fiche d'un autre employé | Refus par contrôle de propriété (backend) |

### 1.2 Exigences fonctionnelles
- Authentification par e-mail / mot de passe ; session limitée dans le temps ; déconnexion.
- Modules métiers RH, Finance, Logistique, Production : consultation, création, mise à jour selon le rôle.
- Espace personnel (self-service) d'un employé : consultation de **sa** fiche, **ses** présences, **ses** bulletins.
- Administration : comptes applicatifs, affectation des rôles, activation/désactivation, état de la sécurité MongoDB.
- Audit : journal des événements de sécurité, tableau de bord de supervision avec filtres.

### 1.3 Exigences de sécurité
| Principe | Mise en œuvre |
|---|---|
| Confidentialité | RBAC MongoDB natif par collection + filtrage des champs sensibles côté API + vue `employees_directory` sans salaire |
| Intégrité | Validation `$jsonSchema` côté MongoDB, validation Zod côté API (schémas stricts), aucune action `remove` hors cas justifiés |
| Disponibilité | Pools de connexions séparés, limitation de débit, gestion d'erreurs, TTL et sauvegarde des journaux |
| Authentification | MongoDB SCRAM-SHA-256 pour chaque identité technique ; bcrypt + JWT (cookie httpOnly) pour les employés |
| Autorisation | Deux couches : RBAC applicatif (middleware) **et** RBAC natif MongoDB (identité par rôle) |
| Moindre privilège | Une identité MongoDB par rôle métier, uniquement les actions nécessaires (`find`, `insert`, `update`, rarement `remove`) |
| Séparation des tâches | Le DBA gère MongoDB mais n'a pas de compte métier ; l'administrateur applicatif ne peut pas modifier les rôles MongoDB ; l'identité d'audit ne peut qu'insérer |
| Traçabilité | Collection `security_events` en *append-only* (identité `lf_audit_writer` : `insert` uniquement) |

## 2. Architecture générale

```mermaid
flowchart TD
    U["Navigateur — React + Vite + Astryx"] -->|"HTTPS/JSON, cookie httpOnly + en-tête CSRF"| API["API REST Express"]
    API --> SEC["helmet · CORS · rate-limit · sanitisation NoSQL"]
    SEC --> AUTH["authenticateToken (JWT + vérification du compte en base)"]
    AUTH --> RBAC["authorizeRole / authorizePermission"]
    RBAC --> OWN["checkOwnership (filtres serveur)"]
    OWN --> CTRL["Contrôleurs métiers"]
    CTRL --> MAP["Mapping serveur rôle applicatif → identité MongoDB"]
    MAP --> P1["Pool lf_hr_manager"]
    MAP --> P2["Pool lf_finance_manager"]
    MAP --> P3["Pool lf_logistics"]
    MAP --> P4["Pool ... (1 par identité)"]
    P1 & P2 & P3 & P4 --> DB[("MongoDB 7 — authentification SCRAM + rôles personnalisés")]
    CTRL -. "auditAction" .-> AW["Pool lf_audit_writer (insert uniquement)"]
    AW --> DB
```

### 2.1 Les deux couches de sécurité

**Couche 1 — RBAC natif MongoDB.** MongoDB est démarré avec `--auth`. Chaque rôle métier correspond à une identité MongoDB distincte (`db.createUser`) possédant un rôle personnalisé (`db.createRole`) avec des privilèges explicites `{resource:{db, collection}, actions:[...]}`. Même si la couche applicative était contournée (bug, injection, route oubliée), une requête exécutée avec l'identité RH sur `transactions` est refusée par MongoDB (`code 13 — Unauthorized`).

**Couche 2 — RBAC applicatif.** L'employé s'authentifie auprès de l'API. Son rôle est lu **en base** (jamais depuis le client). Les middlewares vérifient la route, l'opération (permission), les champs autorisés et la propriété des documents. MongoDB ne sait pas exprimer « l'employé EMP014 ne voit que les documents où `employeeId = EMP014` » avec le RBAC standard par collection : cette règle est donc appliquée côté serveur par `checkOwnership` et des filtres de requête imposés.

> [!IMPORTANT]
> Le RBAC standard de MongoDB agit au niveau **base / collection / action**. Il n'impose pas de permissions arbitraires par document. Les restrictions par document (propriété) et par champ (salaire) sont assurées par l'API ; une **vue** MongoDB (`employees_directory`) complète le dispositif pour l'auditeur en excluant physiquement les champs sensibles.

### 2.2 Mapping rôle applicatif → identité MongoDB (côté serveur uniquement)

| Rôle applicatif | Identité MongoDB | Rôle MongoDB personnalisé |
|---|---|---|
| `SUPER_ADMIN` | `lf_app_admin` | `appAdminRole` |
| `HR_MANAGER` | `lf_hr_manager` | `hrManagerRole` |
| `HR_AGENT` | `lf_hr_agent` | `hrAgentRole` |
| `FINANCE_MANAGER` | `lf_finance_manager` | `financeManagerRole` |
| `ACCOUNTANT` | `lf_accountant` | `accountantRole` |
| `LOGISTICS_MANAGER` | `lf_logistics` | `logisticsRole` |
| `PRODUCTION_MANAGER` | `lf_production` | `productionRole` |
| `AUDITOR` | `lf_auditor` | `auditorRole` |
| `EMPLOYEE` (self-service) | `lf_self_service` | `employeeSelfServiceRole` |
| — (authentification) | `lf_auth_service` | `authServiceRole` |
| — (journalisation) | `lf_audit_writer` | `auditWriterRole` |
| — (humain, mongosh) | `lf_dba` (base `admin`) | `lunflowDbaRole` |
| — (test négatif) | `lf_intruder` | aucun privilège |

Le client ne transmet jamais de nom d'identité, de mot de passe MongoDB ou de chaîne de connexion. Les secrets sont dans `.env` (non versionné), lus uniquement par Docker et le backend.

## 3. Flux d'une requête protégée

```mermaid
sequenceDiagram
    participant B as Navigateur
    participant A as API Express
    participant M as MongoDB
    B->>A: GET /api/finance/invoices (cookie JWT)
    A->>A: authenticateToken — vérifie signature, expiration
    A->>M: (lf_auth_service) find app_users {_id}
    M-->>A: compte actif, rôle = ACCOUNTANT
    A->>A: authorizePermission("INVOICES_READ") ✔
    A->>M: (lf_accountant) find invoices
    M-->>A: documents
    A->>M: (lf_audit_writer) insert security_events
    A-->>B: 200 + données filtrées
```

En cas de refus applicatif : réponse `403` structurée `{ error:"ACCESS_DENIED", requiredPermission, currentRole }` + événement `DENIED`. En cas de refus MongoDB (défense en profondeur) : réponse `403` `DATABASE_RBAC_DENIED`, sans détail interne.

## 4. Authentification et session
- Mots de passe : bcrypt (coût 12), politique : ≥ 12 caractères, majuscule, minuscule, chiffre, symbole.
- JWT HS256, durée 1 h, transporté dans un cookie `httpOnly`, `SameSite=Strict`, `Secure` en production.
- Protection CSRF : *double-submit cookie* (`lf_csrf` lisible + en-tête `X-CSRF-Token` obligatoire pour les méthodes non sûres).
- À chaque requête, le compte est relu en base : désactivation, changement de rôle et déconnexion (`tokenVersion`) prennent effet immédiatement.
- Verrouillage après 5 échecs consécutifs (15 minutes).

## 5. Structure du dépôt

```
lunflow-securedata/
├── docker-compose.yml        MongoDB 7 avec --auth, scripts d'init montés
├── .env.example              Toutes les variables (secrets factices)
├── database/
│   ├── init/                 Orchestrateur exécuté au 1er démarrage du conteneur
│   ├── validators/           $jsonSchema des collections
│   ├── indexes/              Index
│   ├── roles/                db.createRole + exemples de gestion (update/revoke)
│   ├── users/                db.createUser
│   ├── seed/                 Données synthétiques
│   └── tests/                Tests RBAC natifs (mongosh) + inspection
├── backend/                  Express, JWT, middlewares, pools par identité
├── frontend/                 React 19, Vite, Tailwind 4, Astryx (Meta)
├── tests/                    Tests Jest + Supertest (auth, autorisation, RBAC MongoDB, intégration)
└── docs/                     Documentation, rapport, présentation
```
