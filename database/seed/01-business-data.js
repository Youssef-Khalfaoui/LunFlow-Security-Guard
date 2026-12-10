const DB_NAME = process.env.MONGO_DB || 'lunflow_securedata';
const t = db.getSiblingDB(DB_NAME);
const nodeCrypto = require('crypto');

const rawDek = (process.env.DATA_ENCRYPTION_KEY || '').trim();
const DEK = /^[0-9a-fA-F]{64}$/.test(rawDek) ? Buffer.from(rawDek, 'hex') : Buffer.from(rawDek, 'base64');
if (DEK.length !== 32) {
  throw new Error('DATA_ENCRYPTION_KEY must be a 32-byte key (64 hex chars or base64) for seeding.');
}

function encryptField(value, aad) {
  const iv = nodeCrypto.randomBytes(12);
  const cipher = nodeCrypto.createCipheriv('aes-256-gcm', DEK, iv);
  if (aad) cipher.setAAD(Buffer.from(aad, 'utf8'));
  const ct = Buffer.concat([cipher.update(Buffer.from(JSON.stringify(value), 'utf8')), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString('base64')}:${tag.toString('base64')}:${ct.toString('base64')}`;
}

let seed = 20251126;
const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
const between = (a, b) => Math.round(a + rnd() * (b - a));
const REF = new Date('2026-11-20T09:00:00Z');
const daysAgo = (n) => new Date(REF.getTime() - n * 86400000);
const daysAhead = (n) => new Date(REF.getTime() + n * 86400000);
const pad = (n, w = 3) => String(n).padStart(w, '0');
const SYSTEM = 'SEED';

function reset(coll, docs) {
  t.getCollection(coll).deleteMany({});
  if (docs.length) t.getCollection(coll).insertMany(docs);
  print(`  + ${coll}: ${docs.length}`);
}

const people = [
  ['Youssef', 'Mansouri', 'ADMINISTRATION', 'IT Security Administrator', 4200, null],
  ['Salma', 'Trabelsi', 'HR', 'HR Manager', 3900, null],
  ['Ahmed', 'Ben Ali', 'HR', 'HR Agent', 2500, 'EMP002'],
  ['Karim', 'Jaziri', 'FINANCE', 'Finance Manager', 4100, null],
  ['Ines', 'Gharbi', 'FINANCE', 'Accountant', 2800, 'EMP004'],
  ['Mehdi', 'Bouazizi', 'LOGISTICS', 'Logistics Manager', 3700, null],
  ['Nour', 'Hammami', 'PRODUCTION', 'Production Manager', 3800, null],
  ['Rania', 'Chebbi', 'AUDIT', 'Internal Auditor', 3400, null],
  ['Sami', 'Khelifi', 'PRODUCTION', 'Line Supervisor', 2700, 'EMP007'],
  ['Amira', 'Saidi', 'PRODUCTION', 'Production Supervisor', 2750, 'EMP007'],
  ['Walid', 'Ayari', 'LOGISTICS', 'Warehouse Operator', 1900, 'EMP006'],
  ['Leila', 'Mejri', 'FINANCE', 'Treasury Analyst', 2900, 'EMP004'],
  ['Omar', 'Dridi', 'LOGISTICS', 'Procurement Officer', 2400, 'EMP006'],
  ['Hana', 'Belhadj', 'PRODUCTION', 'Quality Technician', 2100, 'EMP007'],
  ['Fares', 'Zouari', 'PRODUCTION', 'Machine Operator', 1850, 'EMP009'],
  ['Mariem', 'Jlassi', 'HR', 'HR Assistant', 1950, 'EMP002'],
  ['Bilel', 'Ferchichi', 'PRODUCTION', 'Maintenance Technician', 2050, 'EMP007'],
  ['Asma', 'Toumi', 'FINANCE', 'Accounts Payable Clerk', 2200, 'EMP004'],
  ['Hatem', 'Riahi', 'LOGISTICS', 'Fleet Coordinator', 2300, 'EMP006'],
  ['Sarra', 'Nasri', 'HR', 'Recruitment Officer', 2350, 'EMP002'],
  ['Anis', 'Baccouche', 'PRODUCTION', 'Machine Operator', 1800, 'EMP010'],
  ['Yasmine', 'Hamdi', 'LOGISTICS', 'Inventory Controller', 2150, 'EMP006'],
  ['Zied', 'Karray', 'PRODUCTION', 'Process Engineer', 3100, 'EMP007'],
  ['Emna', 'Sfaxi', 'FINANCE', 'Financial Controller', 3300, 'EMP004'],
];
const employees = people.map(([firstName, lastName, department, position, salary, managerId], i) => {
  const _id = `EMP${pad(i + 1)}`;
  return {
    _id, firstName, lastName, department, position,
    salary: encryptField(salary, `employees:${_id}:salary`),
    _plainSalary: salary,
    managerId,
    email: `${firstName}.${lastName}`.toLowerCase().replace(/\s+/g, '') + '@lunflow.test',
    phone: `+216 7${between(0, 9)} ${between(100, 999)} ${between(100, 999)}`,
    birthDate: new Date(Date.UTC(between(1970, 2000), between(0, 11), between(1, 28))),
    address: `${between(1, 120)} Rue Synthétique, Zone Démo ${between(1, 9)}`,
    status: i === 20 ? 'on_leave' : 'active',
    hireDate: daysAgo(between(200, 3000)),
    createdAt: daysAgo(between(150, 199)), updatedAt: daysAgo(between(1, 149)),
    createdBy: SYSTEM, updatedBy: SYSTEM,
  };
});
reset('employees', employees.map(({ _plainSalary, ...doc }) => doc));

reset('contracts', employees.map((e, i) => {
  const _id = `CTR${pad(i + 1)}`;
  return {
    _id, employeeId: e._id,
    type: i % 7 === 6 ? 'CDD' : (i === 22 ? 'STAGE' : 'CDI'),
    startDate: e.hireDate, endDate: i % 7 === 6 ? daysAhead(between(60, 300)) : null,
    baseSalary: encryptField(e._plainSalary, `contracts:${_id}:baseSalary`),
    weeklyHours: 40, status: 'active',
    notes: 'Synthetic contract — academic demonstration',
    createdAt: e.createdAt, updatedAt: e.updatedAt, createdBy: SYSTEM, updatedBy: SYSTEM,
  };
}));

const attendance = [];
for (const e of employees) {
  for (let d = 1, n = 0; n < 10; d++) {
    const day = daysAgo(d);
    if ([0, 6].includes(day.getUTCDay())) continue;
    n++;
    const status = pick(['present', 'present', 'present', 'present', 'late', 'remote', 'absent']);
    const checkIn = status === 'absent' ? null : (status === 'late' ? `09:${pad(between(10, 50), 2)}` : `08:${pad(between(0, 15), 2)}`);
    const checkOut = status === 'absent' ? null : `17:${pad(between(0, 45), 2)}`;
    const ymd = day.toISOString().slice(0, 10).replace(/-/g, '');
    attendance.push({
      _id: `ATT-${e._id}-${ymd}`, employeeId: e._id,
      date: new Date(day.toISOString().slice(0, 10) + 'T00:00:00Z'),
      checkIn, checkOut, status, hoursWorked: status === 'absent' ? 0 : between(7, 9),
      createdAt: day, updatedAt: day, createdBy: SYSTEM, updatedBy: SYSTEM,
    });
  }
}
reset('attendance', attendance);

const payroll = [];
for (const period of ['2026-08', '2026-09', '2026-10']) {
  for (const e of employees) {
    const bonuses = between(0, 4) * 50;
    const gross = e._plainSalary + bonuses;
    const deductions = Math.round(gross * 0.2);
    const net = gross - deductions;
    const _id = `PAY-${period.replace('-', '')}-${e._id}`;
    payroll.push({
      _id, employeeId: e._id, period,
      grossSalary: encryptField(gross, `payroll:${_id}:grossSalary`),
      bonuses: encryptField(bonuses, `payroll:${_id}:bonuses`),
      deductions: encryptField(deductions, `payroll:${_id}:deductions`),
      netSalary: encryptField(net, `payroll:${_id}:netSalary`),
      status: 'paid', paidAt: new Date(`${period}-28T10:00:00Z`),
      createdAt: new Date(`${period}-25T10:00:00Z`), updatedAt: new Date(`${period}-28T10:00:00Z`),
      createdBy: SYSTEM, updatedBy: SYSTEM,
    });
  }
}
reset('payroll', payroll);

const supplierDefs = [
  ['Atlas Raw Materials', 'Raw materials', 'Tunisia', 'Sfax'],
  ['Medina Components', 'Electronic components', 'Tunisia', 'Sousse'],
  ['Carthage Packaging', 'Packaging', 'Tunisia', 'Tunis'],
  ['Nordic Steel Demo', 'Metals', 'Sweden', 'Gothenburg'],
  ['Sahel Chemicals', 'Chemicals', 'Tunisia', 'Monastir'],
  ['Euro Bearings Test', 'Mechanical parts', 'Italy', 'Turin'],
  ['Blue Coast Logistics', 'Transport', 'Tunisia', 'Bizerte'],
  ['Olive Tech Supplies', 'IT equipment', 'France', 'Lyon'],
  ['Desert Plastics', 'Polymers', 'Tunisia', 'Gabès'],
  ['Mediterranean Tools', 'Tooling', 'Spain', 'Valencia'],
];
const suppliers = supplierDefs.map(([name, category, country, city], i) => ({
  _id: `SUP${pad(i + 1)}`, name, category, country, city,
  contactEmail: `contact${i + 1}@supplier${i + 1}.test`,
  phone: `+216 7${between(0, 9)} ${between(100, 999)} ${between(100, 999)}`,
  rating: between(2, 5), status: i === 8 ? 'suspended' : 'active',
  createdAt: daysAgo(between(300, 700)), updatedAt: daysAgo(between(1, 100)), createdBy: SYSTEM, updatedBy: SYSTEM,
}));
reset('suppliers', suppliers);

const itemDefs = [
  ['Raw Material A', 'raw_material', 'kg'], ['Raw Material B', 'raw_material', 'kg'],
  ['Steel Sheet 2mm', 'raw_material', 'm'], ['Polymer Granules', 'raw_material', 'kg'],
  ['Control Board v2', 'component', 'pcs'], ['Bearing 6204', 'component', 'pcs'],
  ['Electric Motor 1kW', 'component', 'pcs'], ['Sensor Kit', 'component', 'pcs'],
  ['Product A', 'finished_good', 'pcs'], ['Product B', 'finished_good', 'pcs'],
  ['Product C', 'finished_good', 'pcs'], ['Lubricant Oil', 'consumable', 'l'],
  ['Cardboard Boxes', 'consumable', 'box'], ['Safety Gloves', 'consumable', 'box'],
  ['Industrial Solvent', 'consumable', 'l'],
];
const inventory = itemDefs.map(([productName, category, unit], i) => {
  const minimumQuantity = between(20, 150);
  return {
    _id: `STK${pad(i + 1)}`, productName, category, unit,
    sku: `LF-${category.slice(0, 3).toUpperCase()}-${pad(i + 1)}`,
    quantity: i % 5 === 3 ? Math.round(minimumQuantity * 0.6) : between(minimumQuantity + 20, 900),
    minimumQuantity, warehouse: pick(['Warehouse A', 'Warehouse B', 'Warehouse C']),
    unitCost: between(2, 400), supplierId: suppliers[i % suppliers.length]._id,
    createdAt: daysAgo(between(200, 400)), updatedAt: daysAgo(between(0, 30)), createdBy: SYSTEM, updatedBy: SYSTEM,
  };
});
reset('inventory', inventory);

reset('stock_movements', Array.from({ length: 30 }, (_, i) => {
  const type = pick(['in', 'in', 'out', 'out', 'adjustment', 'transfer']);
  return {
    _id: `MOV${pad(i + 1, 4)}`, itemId: pick(inventory)._id, type,
    quantity: type === 'adjustment' ? between(-10, 10) : between(5, 120),
    reason: { in: 'Supplier reception', out: 'Production consumption', adjustment: 'Inventory count', transfer: 'Warehouse transfer' }[type],
    reference: type === 'in' ? `PO${pad(between(1, 12))}` : null, date: daysAgo(30 - i),
    createdAt: daysAgo(30 - i), updatedAt: daysAgo(30 - i), createdBy: 'EMP011', updatedBy: 'EMP011',
  };
}));

const purchaseOrders = Array.from({ length: 12 }, (_, i) => {
  const items = Array.from({ length: between(1, 3) }, () => ({ itemId: pick(inventory)._id, quantity: between(10, 200), unitPrice: between(3, 120) }));
  return {
    _id: `PO${pad(i + 1)}`, supplierId: suppliers[i % 8]._id, items,
    totalAmount: items.reduce((s, it) => s + it.quantity * it.unitPrice, 0), currency: 'TND',
    status: ['draft', 'sent', 'confirmed', 'received', 'received', 'cancelled'][i % 6],
    expectedDate: daysAhead(between(-20, 30)),
    createdAt: daysAgo(between(10, 60)), updatedAt: daysAgo(between(0, 9)), createdBy: 'EMP013', updatedBy: 'EMP013',
  };
});
reset('purchase_orders', purchaseOrders);

reset('deliveries', purchaseOrders.filter((p) => ['sent', 'confirmed', 'received'].includes(p.status)).map((p, i) => ({
  _id: `DLV${pad(i + 1)}`, purchaseOrderId: p._id, supplierId: p.supplierId,
  status: p.status === 'received' ? 'delivered' : pick(['scheduled', 'in_transit', 'delayed']),
  scheduledDate: p.expectedDate, deliveredDate: p.status === 'received' ? daysAgo(between(1, 10)) : null,
  carrier: pick(['Blue Coast Logistics', 'Rapid Freight Demo', 'Sahara Express Test']),
  trackingNumber: `TRK-${between(100000, 999999)}`,
  createdAt: p.createdAt, updatedAt: p.updatedAt, createdBy: 'EMP006', updatedBy: 'EMP006',
})));

const invoices = Array.from({ length: 20 }, (_, i) => ({
  _id: `INV${pad(i + 1)}`, supplierId: suppliers[i % suppliers.length]._id,
  description: pick(['Raw material batch', 'Maintenance services', 'Packaging supply', 'IT equipment', 'Transport services']),
  amount: between(800, 25000), currency: 'TND',
  issueDate: daysAgo(between(5, 90)), dueDate: daysAhead(between(-15, 45)),
  status: ['draft', 'pending', 'pending', 'approved', 'paid', 'paid', 'cancelled'][i % 7],
  approvedBy: [3, 4, 5].includes(i % 7) ? 'EMP004' : null,
  createdAt: daysAgo(between(5, 90)), updatedAt: daysAgo(between(0, 4)), createdBy: 'EMP005', updatedBy: 'EMP005',
}));
invoices[0].amount = 8500;
reset('invoices', invoices);

reset('transactions', Array.from({ length: 30 }, (_, i) => {
  const paid = invoices.filter((x) => x.status === 'paid');
  const type = i % 3 === 0 ? 'credit' : 'debit';
  const ref = type === 'debit' && i < paid.length * 3 ? paid[i % paid.length] : null;
  return {
    _id: `TRX${pad(i + 1, 4)}`, type, amount: ref ? ref.amount : between(1000, 40000), currency: 'TND',
    accountCode: type === 'credit' ? '411000' : '401000',
    reference: ref ? ref._id : `SALE-${pad(between(1, 400), 4)}`,
    description: type === 'credit' ? 'Customer payment (synthetic)' : 'Supplier payment (synthetic)',
    date: daysAgo(60 - i * 2), createdAt: daysAgo(60 - i * 2),
  };
}));

reset('budgets', ['HR', 'FINANCE', 'LOGISTICS', 'PRODUCTION', 'ADMINISTRATION'].flatMap((d, i) => [2025, 2026].map((y) => ({
  _id: `BUD-${y}-${d}`, department: d, fiscalYear: y,
  allocated: [180000, 120000, 350000, 520000, 90000][i],
  spent: y === 2025 ? [171000, 112500, 339000, 498000, 84000][i] : [139000, 97000, 288000, 401000, 71000][i],
  currency: 'TND', status: y === 2025 ? 'closed' : 'approved',
  createdAt: new Date(`${y - 1}-12-15T10:00:00Z`), updatedAt: daysAgo(between(1, 30)), createdBy: 'EMP004', updatedBy: 'EMP004',
}))));

reset('expenses', Array.from({ length: 20 }, (_, i) => ({
  _id: `EXP${pad(i + 1)}`, department: pick(['HR', 'FINANCE', 'LOGISTICS', 'PRODUCTION', 'ADMINISTRATION']),
  category: pick(['travel', 'equipment', 'software', 'training', 'maintenance', 'office']),
  amount: between(50, 6000), currency: 'TND', date: daysAgo(between(1, 80)),
  description: 'Synthetic expense line', status: pick(['submitted', 'approved', 'approved', 'reimbursed', 'rejected']),
  createdAt: daysAgo(between(1, 80)), updatedAt: daysAgo(0), createdBy: 'EMP005', updatedBy: 'EMP004',
})));

const machines = [
  ['CNC Mill 01', 'CNC milling', 'Line 1'], ['CNC Lathe 02', 'CNC turning', 'Line 1'],
  ['Injection Press 03', 'Injection molding', 'Line 2'], ['Injection Press 04', 'Injection molding', 'Line 2'],
  ['Assembly Robot 05', 'Robotic assembly', 'Line 3'], ['Packaging Unit 06', 'Packaging', 'Line 3'],
  ['Laser Cutter 07', 'Laser cutting', 'Line 1'], ['Paint Booth 08', 'Surface treatment', 'Line 4'],
].map(([name, type, line], i) => ({
  _id: `MCH${pad(i + 1)}`, name, type, line,
  status: i === 3 ? 'maintenance' : (i === 7 ? 'down' : 'operational'),
  capacityPerHour: between(20, 200), lastMaintenance: daysAgo(between(10, 90)), nextMaintenance: daysAhead(between(5, 90)),
  createdAt: daysAgo(900), updatedAt: daysAgo(between(0, 10)),
}));
reset('machines', machines);

const productionOrders = Array.from({ length: 15 }, (_, i) => ({
  _id: `PROD${pad(i + 1)}`, productName: pick(['Product A', 'Product B', 'Product C']),
  quantity: between(50, 1000), unit: 'pcs',
  status: ['planned', 'in_progress', 'in_progress', 'completed', 'completed', 'on_hold'][i % 6],
  priority: pick(['low', 'normal', 'normal', 'high']),
  supervisorId: pick(['EMP009', 'EMP010']), machineId: machines[i % machines.length]._id,
  startDate: daysAgo(between(0, 30)), dueDate: daysAhead(between(1, 40)),
  createdAt: daysAgo(between(30, 60)), updatedAt: daysAgo(between(0, 5)), createdBy: 'EMP007', updatedBy: 'EMP007',
}));
productionOrders[0].quantity = 100; productionOrders[0].supervisorId = 'EMP010'; productionOrders[0].productName = 'Product A';
reset('production_orders', productionOrders);

reset('production_reports', Array.from({ length: 30 }, (_, i) => {
  const o = productionOrders[i % productionOrders.length];
  const produced = between(20, 180);
  return {
    _id: `RPT${pad(i + 1, 4)}`, productionOrderId: o._id, machineId: o.machineId, date: daysAgo(30 - i),
    producedQuantity: produced, defectiveQuantity: Math.round(produced * rnd() * 0.06),
    downtimeMinutes: between(0, 90), notes: 'Shift report (synthetic)', createdAt: daysAgo(30 - i), createdBy: o.supervisorId,
  };
}));
print('Synthetic business data seeded.');
