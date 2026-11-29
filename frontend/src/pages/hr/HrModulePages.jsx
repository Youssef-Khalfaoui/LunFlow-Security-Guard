import React, { useEffect, useState } from 'react';
import { Plus, Edit3, Trash2, Lock } from 'lucide-react';
import { Button } from '@astryxdesign/core/Button';
import { Badge } from '@astryxdesign/core/Badge';
import { Dialog } from '@astryxdesign/core/Dialog';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Banner } from '@astryxdesign/core/Banner';
import api, { extractError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/PageHeader';
import DataTable from '../../components/DataTable';
import AccessDeniedCard from '../../components/AccessDeniedCard';

export function EmployeesPage() {
  const { hasPermission } = useAuth();
  const [rows, setRows] = useState([]);
  const [sensitiveVisible, setSensitiveVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [form, setForm] = useState({ firstName: '', lastName: '', email: '', department: 'HR', position: '', salary: '' });
  const [formError, setFormError] = useState(null);

  const canCreate = hasPermission('EMPLOYEES_CREATE');
  const canUpdate = hasPermission('EMPLOYEES_UPDATE');
  const canDelete = hasPermission('EMPLOYEES_DELETE');
  const canEditSensitive = hasPermission('EMPLOYEES_UPDATE_SENSITIVE');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get('/hr/employees');
      setRows(data.items);
      setSensitiveVisible(data.sensitiveFieldsVisible);
    } catch (err) {
      setError(extractError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const openAdd = () => {
    setEditing(null);
    setForm({ firstName: '', lastName: '', email: '', department: 'HR', position: '', salary: '' });
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (emp) => {
    setEditing(emp);
    setForm({
      firstName: emp.firstName || '',
      lastName: emp.lastName || '',
      email: emp.email || '',
      department: emp.department || 'HR',
      position: emp.position || '',
      salary: emp.salary !== undefined ? String(emp.salary) : '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError(null);
    try {
      if (editing) {
        const payload = { firstName: form.firstName, lastName: form.lastName, department: form.department };
        if (canEditSensitive) {
          payload.position = form.position;
          if (form.salary !== '') payload.salary = Number(form.salary);
        }
        await api.put(`/hr/employees/${editing._id}`, payload);
      } else {
        const payload = {
          firstName: form.firstName,
          lastName: form.lastName,
          email: form.email,
          department: form.department,
          position: form.position,
        };
        if (canEditSensitive && form.salary !== '') payload.salary = Number(form.salary);
        await api.post('/hr/employees', payload);
      }
      setModalOpen(false);
      load();
    } catch (err) {
      setFormError(extractError(err));
    }
  };

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setActionError(null);
    try {
      await api.delete(`/hr/employees/${confirmDelete._id}`);
      setConfirmDelete(null);
      load();
    } catch (err) {
      setConfirmDelete(null);
      setActionError(extractError(err));
    }
  };

  if (error?.status === 403) {
    return <AccessDeniedCard requiredPermission={error.requiredPermission || 'EMPLOYEES_READ'} currentRole={error.currentRole} message={error.message} />;
  }

  const columns = [
    { key: '_id', label: 'ID', render: (r) => <span className="font-mono text-xs">{r._id}</span> },
    { key: 'name', label: 'Employee', accessor: (r) => `${r.firstName} ${r.lastName}`, render: (r) => <span className="font-medium">{r.firstName} {r.lastName}</span> },
    { key: 'department', label: 'Department', render: (r) => <Badge label={r.department} variant="blue" /> },
    { key: 'position', label: 'Position' },
    { key: 'email', label: 'Email', render: (r) => <span className="font-mono text-xs text-secondary">{r.email}</span> },
    ...(sensitiveVisible ? [{ key: 'salary', label: 'Salary', render: (r) => <strong>{r.salary} TND</strong> }] : []),
    { key: 'status', label: 'Status', render: (r) => <Badge label={r.status} variant={r.status === 'active' ? 'green' : 'warning'} /> },
    ...((canUpdate || canDelete) ? [{
      key: 'actions',
      label: 'Actions',
      render: (r) => (
        <div className="flex items-center gap-1.5">
          {canUpdate && <Button label="Edit" size="sm" variant="ghost" icon={<Edit3 className="h-3.5 w-3.5" />} onClick={() => openEdit(r)} />}
          {canDelete && <Button label="Remove" size="sm" variant="destructive" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => setConfirmDelete(r)} />}
        </div>
      ),
    }] : []),
  ];

  return (
    <div className="space-y-4">
      <PageHeader
        title="Employees Directory"
        subtitle={sensitiveVisible ? 'Full HR view including confidential compensation fields.' : 'Restricted view — salaries and private details are filtered server-side.'}
        badge={{ label: sensitiveVisible ? 'Sensitive Fields Visible' : 'Salaries Masked', variant: sensitiveVisible ? 'green' : 'warning' }}
        actions={canCreate && <Button label="Add Employee" variant="primary" icon={<Plus className="h-4 w-4" />} onClick={openAdd} />}
      />

      {actionError && (
        actionError.status === 403 ? (
          <AccessDeniedCard compact requiredPermission={actionError.requiredPermission || 'EMPLOYEES_DELETE'} currentRole={actionError.currentRole} message={actionError.message} />
        ) : (
          <Banner status="error" title={actionError.error} description={actionError.message} isDismissable onDismiss={() => setActionError(null)} />
        )
      )}

      {!sensitiveVisible && (
        <Banner
          status="info"
          title="Field-Level Confidentiality Active"
          description="Your role does not hold EMPLOYEES_READ_SENSITIVE. Salary, birth date, and home address are stripped before leaving the server."
          icon={<Lock className="h-4 w-4" />}
        />
      )}

      <DataTable columns={columns} rows={rows} loading={loading} searchPlaceholder="Search employees by name, email, department..." />

      <Dialog isOpen={modalOpen} onOpenChange={setModalOpen} width={480} padding={5}>
        <h3 className="text-base font-semibold text-primary">{editing ? `Edit ${editing._id}` : 'Add Employee'}</h3>
        {formError && <div className="mt-3"><Banner status="error" title={formError.error} description={formError.message} /></div>}
        <form onSubmit={handleSave} className="mt-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <TextInput label="First Name" value={form.firstName} onChange={(v) => setForm({ ...form, firstName: v })} isRequired />
            <TextInput label="Last Name" value={form.lastName} onChange={(v) => setForm({ ...form, lastName: v })} isRequired />
          </div>
          {!editing && <TextInput label="Email" type="email" value={form.email} onChange={(v) => setForm({ ...form, email: v })} isRequired />}
          <div>
            <label className="mb-1 block text-xs font-medium text-primary">Department</label>
            <select
              value={form.department}
              onChange={(e) => setForm({ ...form, department: e.target.value })}
              className="w-full rounded-md border border-border bg-card px-3 py-2 text-sm text-primary"
            >
              {['HR', 'FINANCE', 'LOGISTICS', 'PRODUCTION', 'ADMINISTRATION', 'AUDIT'].map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          {(!editing || canEditSensitive) && (
            <TextInput label="Position" value={form.position} onChange={(v) => setForm({ ...form, position: v })} isRequired={!editing} />
          )}
          {canEditSensitive && (
            <TextInput label="Monthly Salary (TND)" value={form.salary} onChange={(v) => setForm({ ...form, salary: v })} placeholder="e.g. 2600" />
          )}
          <div className="flex justify-end gap-2 pt-3">
            <Button label="Cancel" variant="secondary" onClick={() => setModalOpen(false)} />
            <Button type="submit" label="Save" variant="primary" />
          </div>
        </form>
      </Dialog>

      <Dialog isOpen={Boolean(confirmDelete)} onOpenChange={(open) => !open && setConfirmDelete(null)} width={420} padding={5}>
        <h3 className="text-base font-semibold text-primary">Remove Employee</h3>
        <p className="mt-2 text-sm text-secondary">
          Are you sure you want to permanently remove <strong>{confirmDelete?.firstName} {confirmDelete?.lastName}</strong> (<span className="font-mono">{confirmDelete?._id}</span>)? This action is logged in the security audit trail.
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button label="Cancel" variant="secondary" onClick={() => setConfirmDelete(null)} />
          <Button label="Remove Employee" variant="destructive" icon={<Trash2 className="h-4 w-4" />} onClick={handleDelete} />
        </div>
      </Dialog>
    </div>
  );
}

export function ContractsPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get('/hr/contracts')
      .then(({ data }) => setRows(data.items))
      .catch((err) => setError(extractError(err)))
      .finally(() => setLoading(false));
  }, []);

  if (error?.status === 403) return <AccessDeniedCard requiredPermission={error.requiredPermission || 'CONTRACTS_READ'} currentRole={error.currentRole} />;

  const hasSalary = rows.some((r) => r.baseSalary !== undefined);
  return (
    <div className="space-y-4">
      <PageHeader title="Employment Contracts" subtitle="Protected HR contracts collection." badge={{ label: 'HR Module', variant: 'blue' }} />
      <DataTable
        loading={loading}
        rows={rows}
        columns={[
          { key: '_id', label: 'Contract ID', render: (r) => <span className="font-mono text-xs">{r._id}</span> },
          { key: 'employeeId', label: 'Employee', render: (r) => <span className="font-mono text-xs">{r.employeeId}</span> },
          { key: 'type', label: 'Type', render: (r) => <Badge label={r.type} variant="blue" /> },
          { key: 'weeklyHours', label: 'Weekly Hours' },
          ...(hasSalary ? [{ key: 'baseSalary', label: 'Base Salary', render: (r) => `${r.baseSalary} TND` }] : []),
          { key: 'startDate', label: 'Start Date', render: (r) => String(r.startDate).slice(0, 10) },
          { key: 'status', label: 'Status', render: (r) => <Badge label={r.status} variant="green" /> },
        ]}
      />
    </div>
  );
}

export function AttendancePage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get('/hr/attendance')
      .then(({ data }) => setRows(data.items))
      .catch((err) => setError(extractError(err)))
      .finally(() => setLoading(false));
  }, []);

  if (error?.status === 403) return <AccessDeniedCard requiredPermission={error.requiredPermission || 'ATTENDANCE_READ'} currentRole={error.currentRole} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Attendance Log" subtitle="Daily employee presence and hours worked." badge={{ label: 'HR Module', variant: 'blue' }} />
      <DataTable
        loading={loading}
        rows={rows}
        columns={[
          { key: 'employeeId', label: 'Employee', render: (r) => <span className="font-mono text-xs">{r.employeeId}</span> },
          { key: 'date', label: 'Date', render: (r) => String(r.date).slice(0, 10) },
          { key: 'status', label: 'Status', render: (r) => <Badge label={r.status} variant={r.status === 'present' ? 'green' : r.status === 'absent' ? 'red' : 'warning'} /> },
          { key: 'checkIn', label: 'Check In' },
          { key: 'checkOut', label: 'Check Out' },
          { key: 'hoursWorked', label: 'Hours' },
        ]}
      />
    </div>
  );
}

export function PayrollPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get('/hr/payroll')
      .then(({ data }) => setRows(data.items))
      .catch((err) => setError(extractError(err)))
      .finally(() => setLoading(false));
  }, []);

  if (error?.status === 403) return <AccessDeniedCard requiredPermission={error.requiredPermission || 'PAYROLL_READ'} currentRole={error.currentRole} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Payroll Management" subtitle="Confidential compensation records — restricted to HR Manager (both API and MongoDB RBAC)." badge={{ label: 'Confidential', variant: 'red' }} />
      <DataTable
        loading={loading}
        rows={rows}
        columns={[
          { key: '_id', label: 'Slip ID', render: (r) => <span className="font-mono text-xs">{r._id}</span> },
          { key: 'employeeId', label: 'Employee', render: (r) => <span className="font-mono text-xs">{r.employeeId}</span> },
          { key: 'period', label: 'Period' },
          { key: 'grossSalary', label: 'Gross', render: (r) => `${r.grossSalary} TND` },
          { key: 'deductions', label: 'Deductions', render: (r) => `${r.deductions} TND` },
          { key: 'netSalary', label: 'Net Pay', render: (r) => <strong>{r.netSalary} TND</strong> },
          { key: 'status', label: 'Status', render: (r) => <Badge label={r.status} variant="green" /> },
        ]}
      />
    </div>
  );
}
