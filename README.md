# Lunflow SecureData

Enterprise data access control simulation with **MongoDB Native RBAC + TLS (`SCRAM-SHA-256`)**, **Express API**, and **React**.

## Prerequisites

- **Git**
- **Docker** & **Docker Compose** (ensure the Docker daemon is running before step 3)
- **Node.js >= 20** & **npm**
- **OpenSSL** (used by `scripts/generate-tls-certs.sh`)

---

## Step-by-Step Launch

### 1. Clone and Enter the Project Directory

```bash
git clone https://github.com/Youssef-Khalfaoui/LunFlow-Security-Guard.git
cd LunFlow-Security-Guard
```

> Make sure you are inside the `LunFlow-Security-Guard` root folder before running the commands below.

### 2. Install Dependencies

From the project root (`LunFlow-Security-Guard`):

```bash
(cd backend && npm install)
(cd frontend && npm install)
```

### 3. Generate Secrets, TLS Certificates & Start MongoDB

From the project root (`LunFlow-Security-Guard`):

```bash
chmod +x scripts/*.sh
./scripts/db-reset.sh
```

This script generates `.env` (from `.env.example`), creates the local CA and MongoDB TLS certificates in `database/certs/`, starts the `lunflow-securedata-mongo` container on `127.0.0.1:27018`, and bootstraps all 21 collections/views, 35 indexes, 11 custom MongoDB roles, 12 least-privilege DB users, and synthetic seed data. Wait until it prints `MongoDB ready.`

### 4. Start the Backend API

From the project root (`LunFlow-Security-Guard`), open **Terminal 1**:

```bash
cd backend
npm start
```

Wait until it prints `Lunflow SecureData API listening on http://127.0.0.1:4001 (development)`.

### 5. Start the Frontend UI

From the project root (`LunFlow-Security-Guard`), open **Terminal 2**:

```bash
cd frontend
npm run dev
```

Open **`http://127.0.0.1:5174`** in your browser (keep Terminal 1 running; Vite proxies `/api` requests to `http://127.0.0.1:4001`).

---

## Demo Accounts

All seeded accounts use the password **`Lunflow@2026!`**:

| Email | Role | Scope |
|---|---|---|
| `dba.admin@lunflow.test` | `SUPER_ADMIN` | Users, roles, audit logs, live DB security |
| `hr.manager@lunflow.test` | `HR_MANAGER` | Full HR (including salaries & payroll) |
| `hr.agent@lunflow.test` | `HR_AGENT` | Employees (salaries masked), attendance, contracts (read-only) |
| `finance.manager@lunflow.test` | `FINANCE_MANAGER` | Invoices (approve/delete drafts), budgets, expenses |
| `accountant@lunflow.test` | `ACCOUNTANT` | Invoices (no approval), expenses, transactions |
| `logistics.manager@lunflow.test` | `LOGISTICS_MANAGER` | Suppliers, inventory, stock movements, purchase orders, deliveries |
| `production.manager@lunflow.test` | `PRODUCTION_MANAGER` | Production orders, machines, shift reports |
| `auditor@lunflow.test` | `AUDITOR` | Read-only business data, `employees_directory`, audit logs |
| `employee@lunflow.test` | `EMPLOYEE` (`EMP014`) | Own profile, attendance, and payslips only |

---

## How to Fully Test

### 1. Verify Frontend Build

```bash
cd frontend && npm run build
```

### 2. Verify MongoDB Container & TLS Connection

```bash
docker ps --filter name=lunflow-securedata-mongo
docker exec lunflow-securedata-mongo mongosh --quiet --tls --tlsCAFile /etc/mongo-certs/ca.crt --eval "db.adminCommand('ping')"
```

### 3. Verify Backend Health & Vite Proxy

```bash
curl -s http://127.0.0.1:4001/api/health
curl -s http://127.0.0.1:5174/api/health
```

Both should return `{"status":"ok","service":"lunflow-securedata-api"}`.

### 4. Verify Auth, RBAC, Masking & Anti-IDOR

```bash
# Sign in as HR Agent (stores httpOnly JWT + CSRF cookie)
curl -s -c /tmp/lf.cookies -X POST http://127.0.0.1:4001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"hr.agent@lunflow.test","password":"Lunflow@2026!"}'

# Allowed: read employees (salaries are masked: sensitiveFieldsVisible: false)
curl -s -b /tmp/lf.cookies http://127.0.0.1:4001/api/hr/employees

# Denied (403): HR Agent cannot read payroll or finance
curl -i -s -b /tmp/lf.cookies http://127.0.0.1:4001/api/hr/payroll
curl -i -s -b /tmp/lf.cookies http://127.0.0.1:4001/api/finance/invoices

# Sign in as Employee (EMP014) and verify ownership (anti-IDOR)
curl -s -c /tmp/emp.cookies -X POST http://127.0.0.1:4001/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"employee@lunflow.test","password":"Lunflow@2026!"}'

# Allowed (200): own profile
curl -s -b /tmp/emp.cookies http://127.0.0.1:4001/api/self-service/me/profile

# Denied (403): another employee's profile
curl -i -s -b /tmp/emp.cookies http://127.0.0.1:4001/api/self-service/EMP015/profile
```
