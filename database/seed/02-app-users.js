const t = db.getSiblingDB(process.env.MONGO_DB || 'lunflow_securedata');
const now = new Date();
const accounts = [
  {
    "_id": "USR001",
    "email": "dba.admin@lunflow.test",
    "role": "SUPER_ADMIN",
    "employeeId": "EMP001",
    "displayName": "Youssef Mansouri",
    "department": "ADMINISTRATION",
    "isActive": true,
    "passwordHash": "$2b$12$EmI0Ut.bTixOfDd7qA.LAOkLyYlVHS082GwSzab8n2/S89ZJQA2d6"
  },
  {
    "_id": "USR002",
    "email": "hr.manager@lunflow.test",
    "role": "HR_MANAGER",
    "employeeId": "EMP002",
    "displayName": "Salma Trabelsi",
    "department": "HR",
    "isActive": true,
    "passwordHash": "$2b$12$c6rTSJaFdNvY9c9F5UAcX.E1vnSU55uiFCcpxnCQGlcbbeO9LVnHO"
  },
  {
    "_id": "USR003",
    "email": "hr.agent@lunflow.test",
    "role": "HR_AGENT",
    "employeeId": "EMP003",
    "displayName": "Ahmed Ben Ali",
    "department": "HR",
    "isActive": true,
    "passwordHash": "$2b$12$gHinW2HYjiUOJeRRg23b9u6g9oiqdOa/dzNlhnpYBdwzE58q2WThi"
  },
  {
    "_id": "USR004",
    "email": "finance.manager@lunflow.test",
    "role": "FINANCE_MANAGER",
    "employeeId": "EMP004",
    "displayName": "Karim Jaziri",
    "department": "FINANCE",
    "isActive": true,
    "passwordHash": "$2b$12$coXK/7xAbKLGO7fC88Z2S.sLpxazppPTSK19QviYCdSKV6hYrdaMW"
  },
  {
    "_id": "USR005",
    "email": "accountant@lunflow.test",
    "role": "ACCOUNTANT",
    "employeeId": "EMP005",
    "displayName": "Ines Gharbi",
    "department": "FINANCE",
    "isActive": true,
    "passwordHash": "$2b$12$SpmzmWdtISuoGZu1pOOwEOWHQNparvnlP67/.AJWtR/AxAon97QFW"
  },
  {
    "_id": "USR006",
    "email": "logistics.manager@lunflow.test",
    "role": "LOGISTICS_MANAGER",
    "employeeId": "EMP006",
    "displayName": "Mehdi Bouazizi",
    "department": "LOGISTICS",
    "isActive": true,
    "passwordHash": "$2b$12$qgjZ/YNGtchByEaa/8ec.eCBizYue53IYZnQCFZtIAZJGZMuqrhFS"
  },
  {
    "_id": "USR007",
    "email": "production.manager@lunflow.test",
    "role": "PRODUCTION_MANAGER",
    "employeeId": "EMP007",
    "displayName": "Nour Hammami",
    "department": "PRODUCTION",
    "isActive": true,
    "passwordHash": "$2b$12$qDSyzz.E1tx9A.KkGt9Ose7f9OHUkRLFxjNal9pZMQnWRMVj2NsF."
  },
  {
    "_id": "USR008",
    "email": "auditor@lunflow.test",
    "role": "AUDITOR",
    "employeeId": "EMP008",
    "displayName": "Rania Chebbi",
    "department": "AUDIT",
    "isActive": true,
    "passwordHash": "$2b$12$7ERQEXUQALxYqr34rmHI1uQvPq.g2wtYeR3nslIWJR01Wlfo7jKDa"
  },
  {
    "_id": "USR009",
    "email": "employee@lunflow.test",
    "role": "EMPLOYEE",
    "employeeId": "EMP014",
    "displayName": "Hana Belhadj",
    "department": "PRODUCTION",
    "isActive": true,
    "passwordHash": "$2b$12$cUTSreXpv9O5FIX1DsnEKuH3eYHj4VF3HKQNpIiQxnia4484IyfN6"
  },
  {
    "_id": "USR010",
    "email": "employee2@lunflow.test",
    "role": "EMPLOYEE",
    "employeeId": "EMP015",
    "displayName": "Fares Zouari",
    "department": "PRODUCTION",
    "isActive": true,
    "passwordHash": "$2b$12$Wkr0OeL5DF6f1uX8zzqb6OBLQB/R9EiZ1Mi/eUgtIy/ml5ar1fhtq"
  },
  {
    "_id": "USR011",
    "email": "disabled.agent@lunflow.test",
    "role": "HR_AGENT",
    "employeeId": "EMP016",
    "displayName": "Mariem Jlassi",
    "department": "HR",
    "isActive": false,
    "passwordHash": "$2b$12$InxUicEdLd3Bwke6dzQ/mO8Qs64sW7CTDYgWUw9plSSJXgegroHw6"
  }
];
t.app_users.deleteMany({});
t.app_users.insertMany(accounts.map((a) => ({
  ...a, failedLoginAttempts: 0, lockUntil: null, tokenVersion: 0, lastLoginAt: null,
  passwordChangedAt: now, createdAt: now, updatedAt: now, createdBy: 'SEED',
})));
print('  + app_users: ' + accounts.length);
