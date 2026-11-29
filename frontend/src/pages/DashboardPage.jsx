import React, { useEffect, useState } from 'react';
import {
  Users,
  Receipt,
  Package,
  Factory,
  ShieldAlert,
  ShieldCheck,
  Database,
  Lock,
  CheckCircle2,
} from 'lucide-react';
import { Card } from '@astryxdesign/core/Card';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import api, { extractError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import StatCard from '../components/StatCard';
import AccessDeniedCard from '../components/AccessDeniedCard';

const PROBE_ENDPOINTS = [
  { label: 'HR Payroll', method: 'GET', url: '/hr/payroll', desc: 'Confidential salaries & payslips' },
  { label: 'Finance Invoices', method: 'GET', url: '/finance/invoices', desc: 'Supplier invoices' },
  { label: 'Finance Transactions', method: 'GET', url: '/finance/transactions', desc: 'Bank ledger' },
  { label: 'Logistics Inventory', method: 'GET', url: '/logistics/inventory', desc: 'Warehouse stocks' },
  { label: 'Production Orders', method: 'GET', url: '/production/orders', desc: 'Factory orders' },
  { label: 'Audit Logs', method: 'GET', url: '/admin/audit-logs?limit=5', desc: 'Security events' },
  { label: 'Delete Invoice (INV001)', method: 'DELETE', url: '/finance/invoices/INV001', desc: 'Destructive finance action' },
];

export default function DashboardPage() {
  const { user } = useAuth();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [probeResult, setProbeResult] = useState(null);
  const [probing, setProbing] = useState(null);

  useEffect(() => {
    let active = true;
    api.get('/dashboard/overview')
      .then(({ data }) => active && setOverview(data))
      .catch(() => {})
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  const runProbe = async (probe) => {
    setProbing(probe.url);
    setProbeResult(null);
    try {
      const res = await api.request({ method: probe.method, url: probe.url });
      setProbeResult({ ok: true, probe, status: res.status, count: res.data?.items?.length ?? res.data?.total ?? null });
    } catch (err) {
      setProbeResult({ ok: false, probe, err: extractError(err) });
    } finally {
      setProbing(null);
    }
  };

  const s = overview?.stats || {};
  const DEPT_IMAGE = {
    HR: '/lunflow/domains/rh.jpg',
    FINANCE: '/lunflow/domains/finance.jpg',
    LOGISTICS: '/lunflow/domains/logistique.jpg',
    PRODUCTION: '/lunflow/domains/production.jpg',
    AUDIT: '/lunflow/domains/qualite.jpg',
    ADMINISTRATION: '/lunflow/domains/qualite.jpg',
  };
  const deptImg = DEPT_IMAGE[user?.department] || '/lunflow/domains/qualite.jpg';

  return (
    <div className="space-y-6">
      <div className="relative overflow-hidden rounded-lg border border-border bg-[#0f172a] text-white">
        <img
          src={deptImg}
          alt={user?.department || 'Lunflow'}
          className="absolute inset-0 h-full w-full object-cover opacity-25"
        />
        <div className="relative flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-white p-1.5 shadow-sm">
              <img src="/lunflow/lunflow-icon.png" alt="Lunflow" className="h-full w-full object-contain" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-semibold tracking-tight text-white">Welcome, {user?.displayName}</h1>
                <Badge label={user?.role || ''} variant="blue" />
              </div>
              <p className="mt-0.5 text-xs text-slate-300">
                Department: <strong className="text-white">{user?.department}</strong> · Metrics below are fetched exclusively via your role&apos;s least-privilege MongoDB identity.
              </p>
            </div>
          </div>
          <img src="/lunflow/lunflow-logo.png" alt="Lunflow" className="hidden h-7 rounded bg-white/95 px-2.5 py-1 object-contain sm:block" />
        </div>
      </div>

      {/* KPI Grid (only shows cards returned by the user's authorized collections) */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} padding={4}><div className="h-16 animate-pulse rounded bg-surface" /></Card>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {s.employees !== undefined && <StatCard label="Employees" value={s.employees} hint="Authorized HR view" icon={Users} tone="blue" />}
          {s.payrollRecords !== undefined && <StatCard label="Payroll Slips" value={s.payrollRecords} hint="Confidential HR" icon={Lock} tone="blue" />}
          {s.invoices !== undefined && <StatCard label="Invoices" value={s.invoices} hint={`${s.pendingInvoices ?? 0} pending`} icon={Receipt} tone="green" />}
          {s.transactions !== undefined && <StatCard label="Transactions" value={s.transactions} hint="Financial ledger" icon={Receipt} tone="neutral" />}
          {s.budgets !== undefined && <StatCard label="Budgets" value={s.budgets} hint="Department allocations" icon={Receipt} tone="blue" />}
          {s.inventoryItems !== undefined && <StatCard label="Inventory SKUs" value={s.inventoryItems} hint={`${s.suppliers ?? 0} suppliers`} icon={Package} tone="warning" />}
          {s.purchaseOrders !== undefined && <StatCard label="Purchase Orders" value={s.purchaseOrders} hint={`${s.deliveries ?? 0} deliveries`} icon={Package} tone="neutral" />}
          {s.productionOrders !== undefined && <StatCard label="Production Orders" value={s.productionOrders} hint={`${s.activeProductionOrders ?? 0} in progress`} icon={Factory} tone="blue" />}
          {s.machines !== undefined && <StatCard label="Machines" value={s.machines} hint="Workshop assets" icon={Factory} tone="neutral" />}
          {s.appUsers !== undefined && <StatCard label="App Accounts" value={s.appUsers} hint="Managed identities" icon={Users} tone="blue" />}
          {s.securityEvents !== undefined && <StatCard label="Security Events" value={s.securityEvents} hint="Immutable audit trail" icon={ShieldCheck} tone="green" />}
          {s.deniedEvents !== undefined && <StatCard label="Denied Attempts" value={s.deniedEvents} hint="Blocked by RBAC" icon={ShieldAlert} tone="red" />}
          {s.myAttendance !== undefined && <StatCard label="My Attendance" value={s.myAttendance} hint="Personal records" icon={Users} tone="blue" />}
          {s.myPayslips !== undefined && <StatCard label="My Payslips" value={s.myPayslips} hint="Personal payroll" icon={Lock} tone="green" />}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Live RBAC Verification Panel */}
        <div className="lg:col-span-7">
          <Card padding={5} elevation="none">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-primary">Live Backend RBAC Verification</h2>
                <p className="mt-0.5 text-xs text-secondary">
                  Test real API endpoints directly as <strong>{user?.role}</strong>. Unauthorized calls return HTTP 403 and are logged to <code className="font-mono">security_events</code>.
                </p>
              </div>
              <Database className="h-5 w-5 text-secondary" />
            </div>

            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {PROBE_ENDPOINTS.map((p) => (
                <div key={p.url} className="flex items-center justify-between gap-2 rounded-md border border-border bg-surface/50 px-3 py-2">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-primary truncate">{p.label}</div>
                    <div className="text-[11px] text-secondary truncate">{p.method} {p.url}</div>
                  </div>
                  <Button
                    label="Test"
                    size="sm"
                    variant="secondary"
                    isLoading={probing === p.url}
                    onClick={() => runProbe(p)}
                  />
                </div>
              ))}
            </div>

            {probeResult && (
              <div className="mt-4">
                {probeResult.ok ? (
                  <div className="flex items-center gap-2.5 rounded-md border border-success bg-success-muted px-3.5 py-2.5 text-sm text-success">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>
                      <strong>HTTP {probeResult.status} ALLOWED</strong> — {probeResult.probe.label}
                      {probeResult.count !== null ? ` (${probeResult.count} records returned)` : ''}
                    </span>
                  </div>
                ) : (
                  <AccessDeniedCard
                    compact
                    requiredPermission={probeResult.err.requiredPermission || 'AUTHORIZED_ACCESS'}
                    currentRole={probeResult.err.currentRole || user?.role}
                    message={`HTTP ${probeResult.err.status}: ${probeResult.err.message}`}
                  />
                )}
              </div>
            )}
          </Card>
        </div>

        {/* Active Permissions Summary */}
        <div className="lg:col-span-5">
          <Card padding={5} elevation="none">
            <h2 className="text-base font-semibold text-primary">Active Session Security Context</h2>
            <dl className="mt-3 space-y-2 text-xs">
              <div className="flex justify-between border-b border-border pb-1.5">
                <dt className="text-secondary">Account ID</dt>
                <dd className="font-mono text-primary">{user?.id}</dd>
              </div>
              <div className="flex justify-between border-b border-border pb-1.5">
                <dt className="text-secondary">Email</dt>
                <dd className="font-mono text-primary">{user?.email}</dd>
              </div>
              <div className="flex justify-between border-b border-border pb-1.5">
                <dt className="text-secondary">Department</dt>
                <dd className="font-medium text-primary">{user?.department}</dd>
              </div>
              <div className="flex justify-between border-b border-border pb-1.5">
                <dt className="text-secondary">Employee Link</dt>
                <dd className="font-mono text-primary">{user?.employeeId || 'None'}</dd>
              </div>
            </dl>

            <div className="mt-4">
              <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-secondary">
                Granted Permissions ({user?.permissions?.length || 0})
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(user?.permissions || []).map((perm) => (
                  <Badge key={perm} label={perm} variant="neutral" />
                ))}
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
