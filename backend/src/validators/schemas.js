'use strict';
/**
 * Strict Zod input validators (mass-assignment protection: .strict() rejects
 * unexpected fields such as role, isActive, salary when unauthorized, etc.).
 */
const { z } = require('zod');
const { ROLE_NAMES } = require('../security/permissions');

const DEPARTMENTS = ['HR', 'FINANCE', 'LOGISTICS', 'PRODUCTION', 'ADMINISTRATION', 'AUDIT'];
const CURRENCIES = ['TND', 'EUR', 'USD'];

// Password policy: >= 12 chars, upper, lower, digit, special
const passwordSchema = z
  .string()
  .min(12, 'Password must be at least 12 characters long.')
  .max(128)
  .regex(/[A-Z]/, 'Password must include at least one uppercase letter.')
  .regex(/[a-z]/, 'Password must include at least one lowercase letter.')
  .regex(/[0-9]/, 'Password must include at least one digit.')
  .regex(/[^A-Za-z0-9]/, 'Password must include at least one special character.');

const loginSchema = z.object({
  email: z.string().trim().email().max(254),
  password: z.string().min(1).max(128),
}).strict();

// ---- HR ---------------------------------------------------------------------
const createEmployeeSchema = z.object({
  _id: z.string().regex(/^EMP[0-9]{3,6}$/).optional(),
  firstName: z.string().trim().min(1).max(120),
  lastName: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(254),
  phone: z.string().regex(/^\+?[0-9 ]{8,20}$/).optional(),
  birthDate: z.coerce.date().optional(),
  address: z.string().trim().max(200).optional(),
  department: z.enum(DEPARTMENTS),
  position: z.string().trim().min(1).max(120),
  managerId: z.string().regex(/^EMP[0-9]{3,6}$/).nullable().optional(),
  salary: z.number().min(0).max(100000).optional(),
  status: z.enum(['active', 'on_leave', 'terminated']).optional(),
  hireDate: z.coerce.date().optional(),
}).strict();

const updateEmployeeBasicSchema = z.object({
  firstName: z.string().trim().min(1).max(120).optional(),
  lastName: z.string().trim().min(1).max(120).optional(),
  phone: z.string().regex(/^\+?[0-9 ]{8,20}$/).optional(),
  address: z.string().trim().max(200).optional(),
  department: z.enum(DEPARTMENTS).optional(),
  managerId: z.string().regex(/^EMP[0-9]{3,6}$/).nullable().optional(),
}).strict();

const updateEmployeeFullSchema = updateEmployeeBasicSchema.extend({
  email: z.string().trim().email().max(254).optional(),
  position: z.string().trim().min(1).max(120).optional(),
  salary: z.number().min(0).max(100000).optional(),
  status: z.enum(['active', 'on_leave', 'terminated']).optional(),
}).strict();

const createContractSchema = z.object({
  _id: z.string().regex(/^CTR[A-Z0-9-]{2,40}$/).optional(),
  employeeId: z.string().regex(/^EMP[0-9]{3,6}$/),
  type: z.enum(['CDI', 'CDD', 'STAGE', 'FREELANCE']),
  startDate: z.coerce.date(),
  endDate: z.coerce.date().nullable().optional(),
  baseSalary: z.number().min(0),
  weeklyHours: z.number().min(1).max(60).default(40),
  status: z.enum(['active', 'expired', 'terminated']).default('active'),
  notes: z.string().max(500).optional(),
}).strict();

const updateContractSchema = z.object({
  type: z.enum(['CDI', 'CDD', 'STAGE', 'FREELANCE']).optional(),
  endDate: z.coerce.date().nullable().optional(),
  baseSalary: z.number().min(0).optional(),
  weeklyHours: z.number().min(1).max(60).optional(),
  status: z.enum(['active', 'expired', 'terminated']).optional(),
  notes: z.string().max(500).optional(),
}).strict();

const createAttendanceSchema = z.object({
  employeeId: z.string().regex(/^EMP[0-9]{3,6}$/),
  date: z.coerce.date(),
  checkIn: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/).nullable().optional(),
  checkOut: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/).nullable().optional(),
  status: z.enum(['present', 'absent', 'late', 'remote', 'leave']),
  hoursWorked: z.number().min(0).max(24).optional(),
}).strict();

const updateAttendanceSchema = z.object({
  checkIn: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/).nullable().optional(),
  checkOut: z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/).nullable().optional(),
  status: z.enum(['present', 'absent', 'late', 'remote', 'leave']).optional(),
  hoursWorked: z.number().min(0).max(24).optional(),
}).strict();

const createPayrollSchema = z.object({
  employeeId: z.string().regex(/^EMP[0-9]{3,6}$/),
  period: z.string().regex(/^20[0-9]{2}-(0[1-9]|1[0-2])$/),
  grossSalary: z.number().min(0),
  bonuses: z.number().min(0).default(0),
  deductions: z.number().min(0),
  status: z.enum(['draft', 'validated', 'paid']).default('draft'),
}).strict();

const updatePayrollSchema = z.object({
  grossSalary: z.number().min(0).optional(),
  bonuses: z.number().min(0).optional(),
  deductions: z.number().min(0).optional(),
  status: z.enum(['draft', 'validated', 'paid']).optional(),
}).strict();

// ---- FINANCE ----------------------------------------------------------------
const createInvoiceSchema = z.object({
  _id: z.string().regex(/^INV[A-Z0-9-]{2,40}$/).optional(),
  supplierId: z.string().regex(/^SUP[0-9]{3,6}$/),
  description: z.string().trim().max(300).optional(),
  amount: z.number().min(0),
  currency: z.enum(CURRENCIES).default('TND'),
  issueDate: z.coerce.date().optional(),
  dueDate: z.coerce.date().nullable().optional(),
  status: z.enum(['draft', 'pending']).default('draft'),
}).strict();

const updateInvoiceManagerSchema = z.object({
  description: z.string().trim().max(300).optional(),
  amount: z.number().min(0).optional(),
  currency: z.enum(CURRENCIES).optional(),
  dueDate: z.coerce.date().nullable().optional(),
  status: z.enum(['draft', 'pending', 'approved', 'paid', 'cancelled']).optional(),
}).strict();

const updateInvoiceAccountantSchema = z.object({
  status: z.enum(['pending', 'paid']),
}).strict();

const createBudgetSchema = z.object({
  department: z.enum(DEPARTMENTS),
  fiscalYear: z.number().int().min(2020).max(2100),
  allocated: z.number().min(0),
  spent: z.number().min(0).default(0),
  currency: z.enum(CURRENCIES).default('TND'),
  status: z.enum(['draft', 'approved', 'closed']).default('draft'),
}).strict();

const updateBudgetSchema = z.object({
  allocated: z.number().min(0).optional(),
  spent: z.number().min(0).optional(),
  status: z.enum(['draft', 'approved', 'closed']).optional(),
}).strict();

const createExpenseSchema = z.object({
  department: z.enum(DEPARTMENTS),
  category: z.enum(['travel', 'equipment', 'software', 'training', 'maintenance', 'office', 'other']),
  amount: z.number().min(0),
  currency: z.enum(CURRENCIES).default('TND'),
  date: z.coerce.date().optional(),
  description: z.string().trim().max(300).optional(),
}).strict();

const updateExpenseSchema = z.object({
  category: z.enum(['travel', 'equipment', 'software', 'training', 'maintenance', 'office', 'other']).optional(),
  amount: z.number().min(0).optional(),
  description: z.string().trim().max(300).optional(),
  status: z.enum(['submitted', 'approved', 'rejected', 'reimbursed']).optional(),
}).strict();

// ---- LOGISTICS --------------------------------------------------------------
const createSupplierSchema = z.object({
  _id: z.string().regex(/^SUP[0-9]{3,6}$/).optional(),
  name: z.string().trim().min(1).max(120),
  category: z.string().trim().min(1).max(120),
  contactEmail: z.string().trim().email().max(254),
  phone: z.string().regex(/^\+?[0-9 ]{8,20}$/).optional(),
  country: z.string().trim().min(1).max(120),
  city: z.string().trim().min(1).max(120).optional(),
  rating: z.number().min(1).max(5).default(4),
  status: z.enum(['active', 'suspended']).default('active'),
}).strict();

const updateSupplierSchema = createSupplierSchema.omit({ _id: true }).partial().strict();

const createInventorySchema = z.object({
  _id: z.string().regex(/^STK[A-Z0-9-]{2,40}$/).optional(),
  productName: z.string().trim().min(1).max(120),
  sku: z.string().regex(/^[A-Z0-9-]{3,30}$/),
  category: z.enum(['raw_material', 'component', 'finished_good', 'consumable']),
  quantity: z.number().min(0),
  unit: z.enum(['kg', 'pcs', 'l', 'm', 'box']),
  minimumQuantity: z.number().min(0),
  warehouse: z.string().trim().min(1).max(120),
  unitCost: z.number().min(0).optional(),
  supplierId: z.string().regex(/^SUP[0-9]{3,6}$/).nullable().optional(),
}).strict();

const updateInventorySchema = createInventorySchema.omit({ _id: true }).partial().strict();

const createStockMovementSchema = z.object({
  itemId: z.string().regex(/^STK[A-Z0-9-]{2,40}$/),
  type: z.enum(['in', 'out', 'adjustment', 'transfer']),
  quantity: z.number(),
  reason: z.string().trim().max(300).optional(),
  reference: z.string().trim().max(60).nullable().optional(),
  date: z.coerce.date().optional(),
}).strict();

const createPurchaseOrderSchema = z.object({
  supplierId: z.string().regex(/^SUP[0-9]{3,6}$/),
  items: z.array(z.object({
    itemId: z.string().regex(/^STK[A-Z0-9-]{2,40}$/),
    quantity: z.number().positive(),
    unitPrice: z.number().min(0),
  }).strict()).min(1),
  currency: z.enum(CURRENCIES).default('TND'),
  expectedDate: z.coerce.date().nullable().optional(),
  status: z.enum(['draft', 'sent', 'confirmed', 'received', 'cancelled']).default('draft'),
}).strict();

const updatePurchaseOrderSchema = z.object({
  status: z.enum(['draft', 'sent', 'confirmed', 'received', 'cancelled']).optional(),
  expectedDate: z.coerce.date().nullable().optional(),
}).strict();

const createDeliverySchema = z.object({
  purchaseOrderId: z.string().regex(/^PO[A-Z0-9-]{2,40}$/),
  supplierId: z.string().regex(/^SUP[0-9]{3,6}$/),
  status: z.enum(['scheduled', 'in_transit', 'delivered', 'delayed']).default('scheduled'),
  scheduledDate: z.coerce.date(),
  deliveredDate: z.coerce.date().nullable().optional(),
  carrier: z.string().trim().min(1).max(120),
  trackingNumber: z.string().trim().max(60).optional(),
}).strict();

const updateDeliverySchema = z.object({
  status: z.enum(['scheduled', 'in_transit', 'delivered', 'delayed']).optional(),
  scheduledDate: z.coerce.date().optional(),
  deliveredDate: z.coerce.date().nullable().optional(),
  carrier: z.string().trim().min(1).max(120).optional(),
  trackingNumber: z.string().trim().max(60).optional(),
}).strict();

// ---- PRODUCTION -------------------------------------------------------------
const createProductionOrderSchema = z.object({
  _id: z.string().regex(/^PROD[A-Z0-9-]{2,40}$/).optional(),
  productName: z.string().trim().min(1).max(120),
  quantity: z.number().min(1),
  unit: z.enum(['pcs', 'kg', 'l', 'box']).default('pcs'),
  status: z.enum(['planned', 'in_progress', 'completed', 'on_hold', 'cancelled']).default('planned'),
  priority: z.enum(['low', 'normal', 'high']).default('normal'),
  supervisorId: z.string().regex(/^EMP[0-9]{3,6}$/),
  machineId: z.string().regex(/^MCH[0-9A-Z-]{2,20}$/).nullable().optional(),
  startDate: z.coerce.date().nullable().optional(),
  dueDate: z.coerce.date().nullable().optional(),
}).strict();

const updateProductionOrderSchema = z.object({
  quantity: z.number().min(1).optional(),
  status: z.enum(['planned', 'in_progress', 'completed', 'on_hold', 'cancelled']).optional(),
  priority: z.enum(['low', 'normal', 'high']).optional(),
  supervisorId: z.string().regex(/^EMP[0-9]{3,6}$/).optional(),
  machineId: z.string().regex(/^MCH[0-9A-Z-]{2,20}$/).nullable().optional(),
  dueDate: z.coerce.date().nullable().optional(),
}).strict();

const createProductionReportSchema = z.object({
  productionOrderId: z.string().regex(/^PROD[A-Z0-9-]{2,40}$/),
  machineId: z.string().regex(/^MCH[0-9A-Z-]{2,20}$/).nullable().optional(),
  date: z.coerce.date().optional(),
  producedQuantity: z.number().min(0),
  defectiveQuantity: z.number().min(0).default(0),
  downtimeMinutes: z.number().min(0).default(0),
  notes: z.string().trim().max(500).optional(),
}).strict();

// ---- ADMIN ------------------------------------------------------------------
const createAppUserSchema = z.object({
  email: z.string().trim().email().max(254),
  password: passwordSchema,
  displayName: z.string().trim().min(1).max(120),
  role: z.enum(ROLE_NAMES),
  department: z.enum(DEPARTMENTS),
  employeeId: z.string().regex(/^EMP[0-9]{3,6}$/).nullable().optional(),
  isActive: z.boolean().default(true),
}).strict();

const updateAppUserSchema = z.object({
  displayName: z.string().trim().min(1).max(120).optional(),
  role: z.enum(ROLE_NAMES).optional(),
  department: z.enum(DEPARTMENTS).optional(),
  employeeId: z.string().regex(/^EMP[0-9]{3,6}$/).nullable().optional(),
  isActive: z.boolean().optional(),
  password: passwordSchema.optional(),
}).strict();

module.exports = {
  passwordSchema,
  loginSchema,
  createEmployeeSchema,
  updateEmployeeBasicSchema,
  updateEmployeeFullSchema,
  createContractSchema,
  updateContractSchema,
  createAttendanceSchema,
  updateAttendanceSchema,
  createPayrollSchema,
  updatePayrollSchema,
  createInvoiceSchema,
  updateInvoiceManagerSchema,
  updateInvoiceAccountantSchema,
  createBudgetSchema,
  updateBudgetSchema,
  createExpenseSchema,
  updateExpenseSchema,
  createSupplierSchema,
  updateSupplierSchema,
  createInventorySchema,
  updateInventorySchema,
  createStockMovementSchema,
  createPurchaseOrderSchema,
  updatePurchaseOrderSchema,
  createDeliverySchema,
  updateDeliverySchema,
  createProductionOrderSchema,
  updateProductionOrderSchema,
  createProductionReportSchema,
  createAppUserSchema,
  updateAppUserSchema,
};
