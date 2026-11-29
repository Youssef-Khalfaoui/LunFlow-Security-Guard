import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Activity,
  Lock,
  Database,
  RefreshCw,
  UserPlus,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from 'recharts';
import { Card } from '@astryxdesign/core/Card';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Dialog } from '@astryxdesign/core/Dialog';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Banner } from '@astryxdesign/core/Banner';
import api, { extractError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/PageHeader';
import StatCard from '../../components/StatCard';
import DataTable from '../../components/DataTable';
import AccessDeniedCard from '../../components/AccessDeniedCard';

// ---- 1. Security Monitoring Dashboard ---------------------------------------
export function SecurityMonitoringPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = () => {
    setLoading(true);
    api.get('/admin/security-stats')
      .then(({ data }) => setStats(data))
      .catch((e) => setError(extractError(e)))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  if (error?.status === 403) return <AccessDeniedCard requiredPermission="AUDIT_READ" currentRole={error.currentRole} />;

  const sum = stats?.summary || { total: 0, success: 0, denied: 0, failure: 0, failedLogins: 0 };
  const deptData = (stats?.byDepartment || []).map((d) => ({
    department: d._id,
    Total: d.total,
    Denied: d.denied,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Security Monitoring Dashboard"
        subtitle="Real-time telemetry from the append-only security_events collection (written via lf_audit_writer)."
        badge={{ label: 'Live Audit', variant: 'blue' }}
        actions={<Button label="Refresh" variant="secondary" size="sm" icon={<RefreshCw className="h-4 w-4" />} onClick={load} />}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Security Events" value={sum.total} icon={Activity} tone="blue" />
        <StatCard label="Authorized Operations" value={sum.success} icon={ShieldCheck} tone="green" />
        <StatCard label="Denied Operations (403)" value={sum.denied} icon={ShieldAlert} tone="red" />
        <StatCard label="Failed Logins" value={sum.failedLogins} icon={Lock} tone="warning" />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <Card padding={5} elevation="none">
            <h2 className="mb-4 text-sm font-semibold text-primary">Events by Department (Total vs Denied)</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                  <XAxis dataKey="department" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="Total" fill="#2563eb" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Denied" fill="#dc2626" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-5">
          <Card padding={5} elevation="none">
            <h2 className="mb-3 text-sm font-semibold text-primary">Most Frequently Denied Operations</h2>
            <div className="space-y-2">
              {(stats?.topDenied || []).length === 0 ? (
                <p className="text-xs text-secondary">No denied operations recorded yet.</p>
              ) : (
                stats.topDenied.map((item) => (
                  <div key={item._id} className="flex items-center justify-between rounded-md border border-border bg-surface/50 px-3 py-2 text-xs">
                    <span className="font-mono font-medium text-primary truncate">{item._id}</span>
                    <Badge label={`${item.count}x`} variant="red" />
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      </div>

      <div>
        <h2 className="mb-3 text-sm font-semibold text-primary">Recent Suspicious &amp; Denied Activities</h2>
        <DataTable
          loading={loading}
          searchable={false}
          rows={stats?.recentSuspicious || []}
          rowKey={(r) => r._id}
          columns={[
            { key: 'timestamp', label: 'Time', render: (r) => new Date(r.timestamp).toLocaleString() },
            { key: 'username', label: 'User', render: (r) => <span className="font-mono text-xs">{r.username || 'anonymous'}</span> },
            { key: 'role', label: 'Role', render: (r) => r.role ? <Badge label={r.role} variant="blue" /> : '—' },
            { key: 'action', label: 'Action', render: (r) => <span className="font-mono text-xs">{r.action}</span> },
            { key: 'resource', label: 'Resource' },
            { key: 'status', label: 'Status', render: (r) => <Badge label={r.status} variant={r.status === 'DENIED' ? 'red' : 'warning'} /> },
            { key: 'reason', label: 'Reason', render: (r) => <span className="text-xs text-secondary">{r.reason}</span> },
          ]}
        />
      </div>
    </div>
  );
}

// ---- 2. Audit Logs with Filters ---------------------------------------------
export function AuditLogsPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [deptFilter, setDeptFilter] = useState('');

  const load = () => {
    setLoading(true);
    const params = { limit: 150 };
    if (statusFilter) params.status = statusFilter;
    if (deptFilter) params.department = deptFilter;
    api.get('/admin/audit-logs', { params })
      .then(({ data }) => setRows(data.items))
      .catch((e) => setError(extractError(e)))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, [statusFilter, deptFilter]);

  if (error?.status === 403) return <AccessDeniedCard requiredPermission="AUDIT_READ" currentRole={error.currentRole} />;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Security Audit Logs"
        subtitle="Immutable security_events trail. No application identity can update or delete past events."
        badge={{ label: 'Append-Only', variant: 'purple' }}
        actions={
          <div className="flex flex-wrap gap-2">
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-md border border-border bg-card px-2.5 py-1.5 text-xs text-primary">
              <option value="">All statuses</option>
              <option value="SUCCESS">SUCCESS</option>
              <option value="DENIED">DENIED</option>
              <option value="FAILURE">FAILURE</option>
            </select>
            <select value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="rounded-md border border-border bg-card px-2.5 py-1.5 text-xs text-primary">
              <option value="">All departments</option>
              {['HR', 'FINANCE', 'LOGISTICS', 'PRODUCTION', 'ADMINISTRATION', 'AUDIT'].map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <Button label="Refresh" size="sm" variant="secondary" icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={load} />
          </div>
        }
      />

      <DataTable
        loading={loading}
        rows={rows}
        rowKey={(r) => r._id}
        searchPlaceholder="Search by user, action, resource, IP..."
        columns={[
          { key: 'timestamp', label: 'Timestamp', render: (r) => new Date(r.timestamp).toLocaleString() },
          { key: 'username', label: 'User', render: (r) => <span className="font-mono text-xs">{r.username || 'anonymous'}</span> },
          { key: 'role', label: 'Role', render: (r) => r.role ? <Badge label={r.role} variant="blue" /> : '—' },
          { key: 'action', label: 'Action', render: (r) => <span className="font-mono text-xs">{r.action}</span> },
          { key: 'resource', label: 'Resource' },
          { key: 'status', label: 'Status', render: (r) => <Badge label={r.status} variant={r.status === 'SUCCESS' ? 'green' : r.status === 'DENIED' ? 'red' : 'warning'} /> },
          { key: 'mongoIdentity', label: 'DB Identity', render: (r) => <span className="font-mono text-xs text-secondary">{r.mongoIdentity || '—'}</span> },
          { key: 'ipAddress', label: 'IP', render: (r) => <span className="font-mono text-xs text-secondary">{r.ipAddress}</span> },
        ]}
      />
    </div>
  );
}

// ---- 3. Application Users Management ----------------------------------------
export function AppUsersPage() {
  const { hasPermission } = useAuth();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ email: '', password: '', displayName: '', role: 'HR_AGENT', department: 'HR' });
  const [formError, setFormError] = useState(null);
  const canManage = hasPermission('USERS_MANAGE');

  const load = () => {
    setLoading(true);
    api.get('/admin/users').then(({ data }) => setRows(data.items)).catch((e) => setError(extractError(e))).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const toggleActive = async (u) => {
    await api.put(`/admin/users/${u._id}`, { isActive: !u.isActive });
    load();
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setFormError(null);
    try {
      await api.post('/admin/users', form);
      setModalOpen(false);
      setForm({ email: '', password: '', displayName: '', role: 'HR_AGENT', department: 'HR' });
      load();
    } catch (err) {
      setFormError(extractError(err));
    }
  };

  if (error?.status === 403) return <AccessDeniedCard requiredPermission="USERS_READ" currentRole={error.currentRole} />;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Application Users"
        subtitle="Manage enterprise user accounts, activation state, and role assignments. Deactivating an account immediately revokes active JWT sessions."
        badge={{ label: 'Admin Only', variant: 'purple' }}
        actions={canManage && <Button label="New User" variant="primary" icon={<UserPlus className="h-4 w-4" />} onClick={() => setModalOpen(true)} />}
      />

      <DataTable
        loading={loading}
        rows={rows}
        columns={[
          { key: '_id', label: 'User ID', render: (r) => <span className="font-mono text-xs">{r._id}</span> },
          { key: 'displayName', label: 'Name', render: (r) => <span className="font-medium">{r.displayName}</span> },
          { key: 'email', label: 'Email', render: (r) => <span className="font-mono text-xs text-secondary">{r.email}</span> },
          { key: 'role', label: 'Role', render: (r) => <Badge label={r.role} variant="blue" /> },
          { key: 'department', label: 'Department' },
          { key: 'isActive', label: 'Status', render: (r) => <Badge label={r.isActive ? 'Active' : 'Disabled'} variant={r.isActive ? 'green' : 'red'} /> },
          ...(canManage ? [{
            key: 'actions',
            label: 'Actions',
            render: (r) => (
              <Button
                label={r.isActive ? 'Disable' : 'Activate'}
                size="sm"
                variant={r.isActive ? 'destructive' : 'secondary'}
                onClick={() => toggleActive(r)}
              />
            ),
          }] : []),
        ]}
      />

      <Dialog isOpen={modalOpen} onOpenChange={setModalOpen} width={460} padding={5}>
        <h3 className="text-base font-semibold text-primary">Create Application User</h3>
        {formError && <div className="mt-3"><Banner status="error" title={formError.error} description={formError.message} /></div>}
        <form onSubmit={handleCreate} className="mt-4 space-y-3">
          <TextInput label="Display Name" value={form.displayName} onChange={(v) => setForm({ ...form, displayName: v })} isRequired />
          <TextInput label="Email" type="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} isRequired />
          <TextInput label="Password (min 12 chars, upper/lower/digit/symbol)" type="password" value={form.password} onChange={(v) => setForm({ ...form, password: v })} isRequired />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-primary">Role</label>
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })} className="w-full rounded-md border border-border bg-card px-2.5 py-2 text-sm text-primary">
                {['HR_MANAGER', 'HR_AGENT', 'FINANCE_MANAGER', 'ACCOUNTANT', 'LOGISTICS_MANAGER', 'PRODUCTION_MANAGER', 'AUDITOR', 'EMPLOYEE', 'SUPER_ADMIN'].map((r) => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-primary">Department</label>
              <select value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })} className="w-full rounded-md border border-border bg-card px-2.5 py-2 text-sm text-primary">
                {['HR', 'FINANCE', 'LOGISTICS', 'PRODUCTION', 'ADMINISTRATION', 'AUDIT'].map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-3">
            <Button label="Cancel" variant="secondary" onClick={() => setModalOpen(false)} />
            <Button type="submit" label="Create Account" variant="primary" />
          </div>
        </form>
      </Dialog>
    </div>
  );
}

// ---- 4. Application RBAC Roles Reference ------------------------------------
export function AppRolesPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get('/admin/roles').then(({ data }) => setRows(data.items)).catch((e) => setError(extractError(e))).finally(() => setLoading(false));
  }, []);

  if (error?.status === 403) return <AccessDeniedCard requiredPermission="ROLES_READ" currentRole={error.currentRole} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Application RBAC Roles" subtitle="Server-side role definitions and their mapped least-privilege MongoDB identities." badge={{ label: 'Layer 2 RBAC', variant: 'blue' }} />
      <div className="grid gap-4 md:grid-cols-2">
        {loading ? <Card padding={5}>Loading roles...</Card> : rows.map((r) => (
          <Card key={r._id} padding={5} elevation="none">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-primary">{r.label}</h3>
                <span className="font-mono text-xs text-secondary">{r._id}</span>
              </div>
              <Badge label={`DB: ${r.mongoIdentity}`} variant="purple" />
            </div>
            <p className="mt-2 text-xs text-secondary">{r.description}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {(r.permissions || []).map((p) => <Badge key={p} label={p} variant="neutral" />)}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

// ---- 5. Live MongoDB RBAC Status (Layer 1 Inspection) -----------------------
export function DbSecurityPage() {
  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get('/admin/db-security').then(({ data }) => setInfo(data)).catch((e) => setError(extractError(e))).finally(() => setLoading(false));
  }, []);

  if (error?.status === 403) return <AccessDeniedCard requiredPermission="DB_SECURITY_READ" currentRole={error.currentRole} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="MongoDB Native RBAC Security Status"
        subtitle="Live inspection queried from MongoDB using lf_app_admin (viewRole, viewUser, listCollections — read-only)."
        badge={{ label: info ? `${info.database} · ${info.authMechanism}` : 'Layer 1 RBAC', variant: 'green' }}
      />

      {loading ? (
        <Card padding={5}>Inspecting live MongoDB roles and users...</Card>
      ) : info && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <StatCard label="Custom MongoDB Roles" value={info.roles.length} icon={Database} tone="blue" />
            <StatCard label="Database Users" value={info.users.length} icon={Lock} tone="green" />
            <StatCard label="Validated Collections" value={info.collections.filter((c) => c.hasValidator).length} hint={`of ${info.collections.length} objects`} icon={ShieldCheck} tone="blue" />
          </div>

          <div>
            <h2 className="mb-3 text-sm font-semibold text-primary">Live MongoDB Database Users (SCRAM-SHA-256)</h2>
            <DataTable
              searchable={false}
              rows={info.users}
              rowKey={(r) => r.user}
              columns={[
                { key: 'user', label: 'MongoDB User', render: (r) => <span className="font-mono text-xs font-semibold">{r.user}</span> },
                { key: 'db', label: 'Auth DB', render: (r) => <span className="font-mono text-xs">{r.db}</span> },
                { key: 'roles', label: 'Assigned Roles', render: (r) => r.roles.length ? r.roles.map((x) => <Badge key={x} label={x} variant="blue" />) : <Badge label="NO ROLE (Denied)" variant="red" /> },
                { key: 'mechanisms', label: 'Mechanism', render: (r) => <span className="font-mono text-xs text-secondary">{r.mechanisms.join(', ')}</span> },
              ]}
            />
          </div>

          <div>
            <h2 className="mb-3 text-sm font-semibold text-primary">Custom MongoDB Roles &amp; Collection Privileges</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {info.roles.map((role) => (
                <Card key={role.role} padding={4} elevation="none">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="font-mono text-sm font-semibold text-primary">{role.role}</span>
                    <Badge label={`${role.privileges.length} rules`} variant="neutral" />
                  </div>
                  <div className="space-y-1 text-xs">
                    {role.privileges.map((p, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-2 rounded bg-surface/60 px-2.5 py-1">
                        <span className="font-mono text-primary">{p.collection}</span>
                        <span className="font-mono text-[11px] text-secondary">{p.actions.join(', ')}</span>
                      </div>
                    ))}
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
