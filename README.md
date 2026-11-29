<div align="center">

<img src="./docs/assets/lunflow-official/lunflow-logo.png" alt="Lunflow" width="180" />

# Lunflow SecureData

**Enterprise Data Access Control with MongoDB Native RBAC, TLS & Express**

*Academic Project — Sécurité et contrôle d'accès au Big Data · Youssef Khalfaoui (3BD1)*

![MongoDB 7.0](https://img.shields.io/badge/MongoDB-7.0%20RBAC%20%2B%20TLS-15803d?style=flat-square)
![Node.js](https://img.shields.io/badge/Backend-Express%20%2B%20JWT-2563eb?style=flat-square)
![React 19](https://img.shields.io/badge/Frontend-React%2019%20%2B%20Meta%20Astryx-0f172a?style=flat-square)
![Tests](https://img.shields.io/badge/Security%20Tests-82%2F82%20PASS-16a34a?style=flat-square)

</div>

---

## Overview

**Lunflow SecureData** is an academic simulation inspired by **Lunflow** (`lunflow.com`, developed by **Lunar TC** in Sfax for **GRH, Finance, Logistics, Production & Quality/Security**). It demonstrates **defense-in-depth** database security using:

- **Layer 1 — MongoDB Native RBAC + TLS:** `mongod --auth --tlsMode requireTLS` (`SCRAM-SHA-256`, RSA-2048 X.509 certs, AES-256-GCM in transit), **11 custom roles**, **12 least-privilege DB users**, **19 `$jsonSchema`-validated collections**, a salary-free view (`employees_directory`), and an **append-only** audit logger (`lf_audit_writer`).
- **Layer 2 — Express API RBAC:** `bcrypt` (cost 12), `JWT HS256` (`httpOnly` cookie + `tokenVersion` revocation), double-submit CSRF, NoSQL injection & Zod `.strict()` protection, per-role MongoDB connection pools, and per-document ownership checks (`checkOwnership`).

> All data in this repository is **100% synthetic**.

---

## Interface & Architecture Previews

<p align="center">
  <img src="./docs/evidence/screenshots/01-login-page.png" alt="Lunflow SecureData Login" width="49%" />
  <img src="./docs/evidence/screenshots/13-admin-security-monitoring.png" alt="Security Monitoring Dashboard" width="49%" />
</p>

<p align="center">
  <img src="./docs/assets/rbac-layers.jpg" alt="Two-Layer RBAC Architecture" width="70%" />
</p>

---

## Quick Start

### 1. Install dependencies
```bash
(cd backend && npm install)
(cd frontend && npm install)
```

### 2. Generate secrets, TLS certificates & start MongoDB
```bash
./scripts/generate-env.sh
./scripts/db-reset.sh
```

### 3. Run Backend & Frontend
```bash
# Terminal 1 — API (http://127.0.0.1:4001)
cd backend && npm start

# Terminal 2 — UI (http://127.0.0.1:5174)
cd frontend && npm run dev
```

---

## Demo Accounts (Password: `Lunflow@2026!`)

| Email | Role | MongoDB Identity | Scope |
|---|---|---|---|
| `dba.admin@lunflow.test` | `SUPER_ADMIN` | `lf_app_admin` | Users, Audit, Live DB Security (no business data) |
| `hr.manager@lunflow.test` | `HR_MANAGER` | `lf_hr_manager` | Full HR (salaries, add/edit/remove employees, payroll) |
| `hr.agent@lunflow.test` | `HR_AGENT` | `lf_hr_agent` | Employees (salaries masked), attendance, contracts (R) |
| `finance.manager@lunflow.test` | `FINANCE_MANAGER` | `lf_finance_manager` | Invoices (approve/delete drafts), budgets, expenses |
| `accountant@lunflow.test` | `ACCOUNTANT` | `lf_accountant` | Invoices (no approval), expenses, transactions |
| `logistics.manager@lunflow.test` | `LOGISTICS_MANAGER` | `lf_logistics` | Suppliers, inventory, stock movements, POs, deliveries |
| `production.manager@lunflow.test` | `PRODUCTION_MANAGER` | `lf_production` | Production orders, machines, shift reports |
| `auditor@lunflow.test` | `AUDITOR` | `lf_auditor` | Read-only business + `employees_directory` + audit |
| `employee@lunflow.test` | `EMPLOYEE` (`EMP014`) | `lf_self_service` | Own profile, attendance & payslips only (anti-IDOR) |

---

## Run Security Tests

```bash
# 54 Native MongoDB RBAC tests (over TLS)
docker exec lunflow-securedata-mongo mongosh --quiet \
  --tls --tlsCAFile /etc/mongo-certs/ca.crt \
  --file /lunflow-db/tests/rbac-native-tests.js

# 28 Backend API, Auth, CSRF, NoSQL & RBAC tests (Jest + Supertest)
cd backend && npm test
```

---

## Academic Deliverables

- **Student Report (PDF):** [`docs/Rapport-Lunflow-SecureData-Youssef-Khalfaoui-3BD1.pdf`](./docs/Rapport-Lunflow-SecureData-Youssef-Khalfaoui-3BD1.pdf)
- **Student Report (Word):** [`docs/Rapport-Lunflow-SecureData-Youssef-Khalfaoui-3BD1.docx`](./docs/Rapport-Lunflow-SecureData-Youssef-Khalfaoui-3BD1.docx)
- **Interactive Presentation:** [`docs/presentation-lunflow-securedata.html`](./docs/presentation-lunflow-securedata.html)
- **RBAC Matrix & Scenarios:** [`docs/rbac-matrix.md`](./docs/rbac-matrix.md) · [`docs/security-scenarios.md`](./docs/security-scenarios.md)
