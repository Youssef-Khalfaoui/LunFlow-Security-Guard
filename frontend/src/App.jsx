import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link as RouterLink } from 'react-router-dom';
import { Theme } from '@astryxdesign/core/theme';
import { LinkProvider } from '@astryxdesign/core/Link';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';

import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './routes/ProtectedRoute';
import AppLayout from './layouts/AppLayout';
import AccessDeniedCard from './components/AccessDeniedCard';

import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import SelfServicePage from './pages/SelfServicePage';
import { EmployeesPage, ContractsPage, AttendancePage, PayrollPage } from './pages/hr/HrModulePages';
import { InvoicesPage, TransactionsPage, ExpensesPage, BudgetsPage } from './pages/finance/FinanceModulePages';
import { SuppliersPage, InventoryPage, StockMovementsPage, PurchaseOrdersPage, DeliveriesPage } from './pages/logistics/LogisticsModulePages';
import { ProductionOrdersPage, MachinesPage, ProductionReportsPage } from './pages/production/ProductionModulePages';
import { SecurityMonitoringPage, AuditLogsPage, AppUsersPage, AppRolesPage, DbSecurityPage } from './pages/admin/AdminModulePages';

export default function App() {
  return (
    <Theme theme={neutralTheme}>
      <BrowserRouter>
        <LinkProvider component={RouterLink}>
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/access-denied" element={<AccessDeniedCard />} />

              <Route
                element={
                  <ProtectedRoute>
                    <AppLayout />
                  </ProtectedRoute>
                }
              >
                <Route path="/" element={<DashboardPage />} />
                <Route path="/self-service" element={<SelfServicePage />} />

                {/* Human Resources */}
                <Route path="/hr/employees" element={<ProtectedRoute anyPermission={['EMPLOYEES_READ', 'EMPLOYEES_DIRECTORY_READ']}><EmployeesPage /></ProtectedRoute>} />
                <Route path="/hr/contracts" element={<ProtectedRoute permission="CONTRACTS_READ"><ContractsPage /></ProtectedRoute>} />
                <Route path="/hr/attendance" element={<ProtectedRoute permission="ATTENDANCE_READ"><AttendancePage /></ProtectedRoute>} />
                <Route path="/hr/payroll" element={<ProtectedRoute permission="PAYROLL_READ"><PayrollPage /></ProtectedRoute>} />

                {/* Finance */}
                <Route path="/finance/invoices" element={<ProtectedRoute permission="INVOICES_READ"><InvoicesPage /></ProtectedRoute>} />
                <Route path="/finance/transactions" element={<ProtectedRoute permission="TRANSACTIONS_READ"><TransactionsPage /></ProtectedRoute>} />
                <Route path="/finance/expenses" element={<ProtectedRoute permission="EXPENSES_READ"><ExpensesPage /></ProtectedRoute>} />
                <Route path="/finance/budgets" element={<ProtectedRoute permission="BUDGETS_READ"><BudgetsPage /></ProtectedRoute>} />

                {/* Logistics */}
                <Route path="/logistics/suppliers" element={<ProtectedRoute permission="SUPPLIERS_READ"><SuppliersPage /></ProtectedRoute>} />
                <Route path="/logistics/inventory" element={<ProtectedRoute permission="INVENTORY_READ"><InventoryPage /></ProtectedRoute>} />
                <Route path="/logistics/movements" element={<ProtectedRoute permission="STOCK_MOVEMENTS_READ"><StockMovementsPage /></ProtectedRoute>} />
                <Route path="/logistics/purchase-orders" element={<ProtectedRoute permission="PURCHASE_ORDERS_READ"><PurchaseOrdersPage /></ProtectedRoute>} />
                <Route path="/logistics/deliveries" element={<ProtectedRoute permission="DELIVERIES_READ"><DeliveriesPage /></ProtectedRoute>} />

                {/* Production */}
                <Route path="/production/orders" element={<ProtectedRoute permission="PRODUCTION_ORDERS_READ"><ProductionOrdersPage /></ProtectedRoute>} />
                <Route path="/production/machines" element={<ProtectedRoute permission="MACHINES_READ"><MachinesPage /></ProtectedRoute>} />
                <Route path="/production/reports" element={<ProtectedRoute permission="PRODUCTION_REPORTS_READ"><ProductionReportsPage /></ProtectedRoute>} />

                {/* Administration & Audit */}
                <Route path="/admin/monitoring" element={<ProtectedRoute permission="AUDIT_READ"><SecurityMonitoringPage /></ProtectedRoute>} />
                <Route path="/admin/audit-logs" element={<ProtectedRoute permission="AUDIT_READ"><AuditLogsPage /></ProtectedRoute>} />
                <Route path="/admin/users" element={<ProtectedRoute permission="USERS_READ"><AppUsersPage /></ProtectedRoute>} />
                <Route path="/admin/roles" element={<ProtectedRoute permission="ROLES_READ"><AppRolesPage /></ProtectedRoute>} />
                <Route path="/admin/db-security" element={<ProtectedRoute permission="DB_SECURITY_READ"><DbSecurityPage /></ProtectedRoute>} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AuthProvider>
        </LinkProvider>
      </BrowserRouter>
    </Theme>
  );
}
