# Conception de la base de données — `lunflow_securedata`

Toutes les collections sont créées dans `lunflow_securedata` avec **validation `$jsonSchema` stricte** (`validationLevel: "strict"`, `validationAction: "error"`, `additionalProperties: false`) par [`database/validators/collections.js`](../database/validators/collections.js) et indexées par [`database/indexes/indexes.js`](../database/indexes/indexes.js). Toutes les données sont **100 % synthétiques**.

## 1. Vue d'ensemble des 19 collections + 1 vue

| Domaine | Collection / Vue | Sensibilité | Clé métier | Relations |
|---|---|---|---|---|
| **Auth & Admin** | `app_users` | Critique | `USR###` | `employeeId → employees._id`, `role → application_roles._id` |
| | `application_roles` | Élevée | Nom de rôle | Référencée par `app_users.role` |
| | `security_events` | Critique (append-only) | `ObjectId` | `userId → app_users._id` (TTL 365 j) |
| **RH** | `employees` | Critique (salaires) | `EMP###` | `managerId → employees._id` |
| | `employees_directory` *(vue)* | Modérée | `EMP###` | Vue sur `employees` excluant `salary`, `phone`, `birthDate`, `address` |
| | `contracts` | Critique | `CTR###` | `employeeId → employees._id` |
| | `attendance` | Interne | `ATT-EMP###-YYYYMMDD` | `employeeId → employees._id` |
| | `payroll` | Critique | `PAY-YYYYMM-EMP###` | `employeeId → employees._id` |
| **Finance** | `invoices` | Critique | `INV###` | `supplierId → suppliers._id` |
| | `transactions` | Critique (lecture seule) | `TRX####` | `reference → invoices._id` |
| | `budgets` | Élevée | `BUD-YYYY-DEPT` | Unicité `(department, fiscalYear)` |
| | `expenses` | Élevée | `EXP###` | Par département |
| **Logistique** | `suppliers` | Interne | `SUP###` | Référencée par `invoices`, `inventory`, `purchase_orders`, `deliveries` |
| | `inventory` | Interne | `STK###` | `supplierId → suppliers._id`, `sku` unique |
| | `stock_movements` | Interne | `MOV####` | `itemId → inventory._id` |
| | `purchase_orders` | Élevée | `PO###` | `supplierId → suppliers._id`, `items[].itemId → inventory._id` |
| | `deliveries` | Interne | `DLV###` | `purchaseOrderId → purchase_orders._id`, `supplierId → suppliers._id` |
| **Production** | `production_orders` | Interne | `PROD###` | `supervisorId → employees._id`, `machineId → machines._id` |
| | `machines` | Interne | `MCH###` | Référencée par `production_orders`, `production_reports` |
| | `production_reports` | Interne | `RPT####` | `productionOrderId → production_orders._id`, `machineId → machines._id` |

## 2. Diagramme entité-relations (Mermaid)

```mermaid
erDiagram
    app_users }o--|| application_roles : "has role"
    app_users |o--o| employees : "linked to"
    employees ||--o{ contracts : "signs"
    employees ||--o{ attendance : "logs"
    employees ||--o{ payroll : "receives"
    suppliers ||--o{ invoices : "issues"
    suppliers ||--o{ purchase_orders : "receives"
    suppliers ||--o{ inventory : "supplies"
    inventory ||--o{ stock_movements : "tracks"
    purchase_orders ||--o{ deliveries : "shipped via"
    machines ||--o{ production_orders : "assigned to"
    production_orders ||--o{ production_reports : "reported in"
    app_users ||--o{ security_events : "generates"
```

## 3. Rétention et sauvegarde des journaux d'audit
- Un index TTL (`expireAfterSeconds: 365 * 86400`, configurable via `AUDIT_RETENTION_DAYS`) purge automatiquement les anciens événements sans qu'aucune identité applicative n'ait besoin du privilège `remove`.
- Pour l'archivage réglementaire, le DBA (`lf_dba`) peut exécuter `mongodump` en lecture seule sur `security_events` vers un stockage externe immuable.
