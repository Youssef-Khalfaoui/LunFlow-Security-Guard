import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  FileText,
  Clock,
  Wallet,
  Receipt,
  ArrowLeftRight,
  PieChart,
  CreditCard,
  Truck,
  Package,
  Boxes,
  ShoppingCart,
  Factory,
  Cpu,
  ClipboardList,
  ShieldCheck,
  UserCog,
  KeyRound,
  Activity,
  Database,
  LogOut,
  Menu,
  X,
  UserCircle,
} from 'lucide-react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { useAuth } from '../context/AuthContext';

const NAV_GROUPS = [
  {
    title: 'Overview',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/self-service', label: 'My Employee Space', icon: UserCircle, anyPerm: ['SELF_PROFILE_READ', 'EMPLOYEES_READ_SENSITIVE'] },
    ],
  },
  {
    title: 'Human Resources',
    items: [
      { to: '/hr/employees', label: 'Employees', icon: Users, anyPerm: ['EMPLOYEES_READ', 'EMPLOYEES_DIRECTORY_READ'] },
      { to: '/hr/contracts', label: 'Contracts', icon: FileText, perm: 'CONTRACTS_READ' },
      { to: '/hr/attendance', label: 'Attendance', icon: Clock, perm: 'ATTENDANCE_READ' },
      { to: '/hr/payroll', label: 'Payroll', icon: Wallet, perm: 'PAYROLL_READ' },
    ],
  },
  {
    title: 'Finance',
    items: [
      { to: '/finance/invoices', label: 'Invoices', icon: Receipt, perm: 'INVOICES_READ' },
      { to: '/finance/transactions', label: 'Transactions', icon: ArrowLeftRight, perm: 'TRANSACTIONS_READ' },
      { to: '/finance/expenses', label: 'Expenses', icon: CreditCard, perm: 'EXPENSES_READ' },
      { to: '/finance/budgets', label: 'Budgets', icon: PieChart, perm: 'BUDGETS_READ' },
    ],
  },
  {
    title: 'Logistics',
    items: [
      { to: '/logistics/suppliers', label: 'Suppliers', icon: Truck, perm: 'SUPPLIERS_READ' },
      { to: '/logistics/inventory', label: 'Inventory', icon: Package, perm: 'INVENTORY_READ' },
      { to: '/logistics/movements', label: 'Stock Movements', icon: Boxes, perm: 'STOCK_MOVEMENTS_READ' },
      { to: '/logistics/purchase-orders', label: 'Purchase Orders', icon: ShoppingCart, perm: 'PURCHASE_ORDERS_READ' },
      { to: '/logistics/deliveries', label: 'Deliveries', icon: Truck, perm: 'DELIVERIES_READ' },
    ],
  },
  {
    title: 'Production',
    items: [
      { to: '/production/orders', label: 'Production Orders', icon: Factory, perm: 'PRODUCTION_ORDERS_READ' },
      { to: '/production/machines', label: 'Machines', icon: Cpu, perm: 'MACHINES_READ' },
      { to: '/production/reports', label: 'Production Reports', icon: ClipboardList, perm: 'PRODUCTION_REPORTS_READ' },
    ],
  },
  {
    title: 'Security & Admin',
    items: [
      { to: '/admin/monitoring', label: 'Security Monitoring', icon: Activity, perm: 'AUDIT_READ' },
      { to: '/admin/audit-logs', label: 'Audit Logs', icon: ShieldCheck, perm: 'AUDIT_READ' },
      { to: '/admin/users', label: 'Application Users', icon: UserCog, perm: 'USERS_READ' },
      { to: '/admin/roles', label: 'RBAC Roles', icon: KeyRound, perm: 'ROLES_READ' },
      { to: '/admin/db-security', label: 'MongoDB RBAC Status', icon: Database, perm: 'DB_SECURITY_READ' },
    ],
  },
];

export default function AppLayout() {
  const { user, logout, hasPermission, hasAnyPermission } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const visibleGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => {
      if (item.perm) return hasPermission(item.perm);
      if (item.anyPerm) return hasAnyPermission(...item.anyPerm);
      return true;
    }),
  })).filter((g) => g.items.length > 0);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0f172a] text-slate-100">
      <div className="flex items-center justify-between border-b border-slate-800 px-4 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-white p-1 shadow-sm">
            <img src="/lunflow/lunflow-icon.png" alt="Lunflow" className="h-full w-full object-contain" />
          </div>
          <div>
            <div className="text-sm font-semibold leading-tight tracking-tight text-white">Lunflow SecureData</div>
            <div className="text-[11px] text-slate-400">BPM &amp; MongoDB RBAC</div>
          </div>
        </div>
        <button
          type="button"
          className="rounded p-1 text-slate-400 hover:text-white lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {visibleGroups.map((group) => (
          <div key={group.title}>
            <div className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {group.title}
            </div>
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors ${
                        isActive
                          ? 'bg-blue-600 text-white'
                          : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-slate-800 p-3">
        <div className="rounded-md bg-slate-800/70 p-2.5 text-xs">
          <div className="font-medium text-white truncate">{user?.displayName}</div>
          <div className="mt-0.5 text-slate-400 truncate">{user?.email}</div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <span className="rounded bg-blue-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-blue-300">
              {user?.role}
            </span>
            <span className="rounded bg-slate-700 px-1.5 py-0.5 text-[10px] text-slate-300">
              {user?.department}
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-body text-primary">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-border lg:block">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-64 shadow-xl">{sidebarContent}</div>
          <div className="flex-1 bg-black/50" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-card px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              className="rounded-md p-1.5 text-secondary hover:bg-surface lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden items-center gap-2 sm:flex">
              <Badge label={user?.roleLabel || user?.role || ''} variant="blue" />
              <span className="text-xs text-secondary">
                Least-Privilege Session · {user?.permissions?.length || 0} permissions
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              label="Sign out"
              variant="secondary"
              size="sm"
              icon={<LogOut className="h-4 w-4" />}
              onClick={handleLogout}
            />
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
