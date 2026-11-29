import React, { useEffect, useState } from 'react';
import { Plus, Trash2, CheckCircle } from 'lucide-react';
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

const STATUS_VARIANT = { draft: 'neutral', pending: 'warning', approved: 'blue', paid: 'green', cancelled: 'red' };

export function InvoicesPage() {
  const { hasPermission } = useAuth();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ supplierId: 'SUP001', description: '', amount: '', currency: 'TND', status: 'draft' });

  const canCreate = hasPermission('INVOICES_CREATE');
  const canApprove = hasPermission('INVOICES_APPROVE');
  const canDelete = hasPermission('INVOICES_DELETE');

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.get('/finance/invoices');
      setRows(data.items);
    } catch (err) {
      setError(extractError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setActionError(null);
    try {
      await api.post('/finance/invoices', { ...form, amount: Number(form.amount) });
      setModalOpen(false);
      setForm({ supplierId: 'SUP001', description: '', amount: '', currency: 'TND', status: 'draft' });
      load();
    } catch (err) {
      setActionError(extractError(err));
    }
  };

  const handleApprove = async (id) => {
    setActionError(null);
    try {
      await api.put(`/finance/invoices/${id}`, { status: 'approved' });
      load();
    } catch (err) {
      setActionError(extractError(err));
    }
  };

  const handleDelete = async (id) => {
    setActionError(null);
    try {
      await api.delete(`/finance/invoices/${id}`);
      load();
    } catch (err) {
      setActionError(extractError(err));
    }
  };

  if (error?.status === 403) return <AccessDeniedCard requiredPermission={error.requiredPermission || 'INVOICES_READ'} currentRole={error.currentRole} />;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Supplier Invoices"
        subtitle="Separation of duties: Accountants create invoices; Finance Managers approve or delete drafts."
        badge={{ label: 'Finance Module', variant: 'green' }}
        actions={canCreate && <Button label="New Invoice" variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setModalOpen(true)} />}
      />

      {actionError && (
        actionError.status === 403 ? (
          <AccessDeniedCard compact requiredPermission={actionError.requiredPermission || 'INVOICES_UPDATE'} currentRole={actionError.currentRole} message={actionError.message} />
        ) : (
          <Banner status="error" title={actionError.error} description={actionError.message} isDismissable onDismiss={() => setActionError(null)} />
        )
      )}

      <DataTable
        loading={loading}
        rows={rows}
        columns={[
          { key: '_id', label: 'Invoice ID', render: (r) => <span className="font-mono text-xs">{r._id}</span> },
          { key: 'supplierId', label: 'Supplier', render: (r) => <span className="font-mono text-xs">{r.supplierId}</span> },
          { key: 'description', label: 'Description' },
          { key: 'amount', label: 'Amount', render: (r) => <strong>{r.amount.toLocaleString()} {r.currency}</strong> },
          { key: 'status', label: 'Status', render: (r) => <Badge label={r.status} variant={STATUS_VARIANT[r.status] || 'neutral'} /> },
          { key: 'issueDate', label: 'Issued', render: (r) => String(r.issueDate).slice(0, 10) },
          {
            key: 'actions',
            label: 'Actions',
            render: (r) => (
              <div className="flex items-center gap-1.5">
                {canApprove && ['draft', 'pending'].includes(r.status) && (
                  <Button label="Approve" size="sm" variant="secondary" icon={<CheckCircle className="h-3.5 w-3.5" />} onClick={() => handleApprove(r._id)} />
                )}
                {canDelete && ['draft', 'cancelled'].includes(r.status) && (
                  <Button label="Delete" size="sm" variant="destructive" icon={<Trash2 className="h-3.5 w-3.5" />} onClick={() => handleDelete(r._id)} />
                )}
              </div>
            ),
          },
        ]}
      />

      <Dialog isOpen={modalOpen} onOpenChange={setModalOpen} width={440} padding={5}>
        <h3 className="text-base font-semibold text-primary">Register New Invoice</h3>
        <form onSubmit={handleCreate} className="mt-4 space-y-3">
          <TextInput label="Supplier ID" value={form.supplierId} onChange={(v) => setForm({ ...form, supplierId: v })} placeholder="SUP001" isRequired />
          <TextInput label="Description" value={form.description} onChange={(v) => setForm({ ...form, description: v })} placeholder="Raw material batch" />
          <TextInput label="Amount (TND)" value={form.amount} onChange={(v) => setForm({ ...form, amount: v })} placeholder="8500" isRequired />
          <div className="flex justify-end gap-2 pt-3">
            <Button label="Cancel" variant="secondary" onClick={() => setModalOpen(false)} />
            <Button type="submit" label="Create Invoice" variant="primary" />
          </div>
        </form>
      </Dialog>
    </div>
  );
}

export function TransactionsPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get('/finance/transactions').then(({ data }) => setRows(data.items)).catch((e) => setError(extractError(e))).finally(() => setLoading(false));
  }, []);

  if (error?.status === 403) return <AccessDeniedCard requiredPermission="TRANSACTIONS_READ" currentRole={error.currentRole} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Financial Transactions" subtitle="Read-only ledger accessible to Finance and Auditor identities." badge={{ label: 'Read-Only', variant: 'neutral' }} />
      <DataTable
        loading={loading}
        rows={rows}
        columns={[
          { key: '_id', label: 'Tx ID', render: (r) => <span className="font-mono text-xs">{r._id}</span> },
          { key: 'type', label: 'Type', render: (r) => <Badge label={r.type} variant={r.type === 'credit' ? 'green' : 'orange'} /> },
          { key: 'amount', label: 'Amount', render: (r) => <strong>{r.amount.toLocaleString()} {r.currency}</strong> },
          { key: 'accountCode', label: 'Account', render: (r) => <span className="font-mono text-xs">{r.accountCode}</span> },
          { key: 'reference', label: 'Reference', render: (r) => <span className="font-mono text-xs">{r.reference || '—'}</span> },
          { key: 'date', label: 'Date', render: (r) => String(r.date).slice(0, 10) },
        ]}
      />
    </div>
  );
}

export function ExpensesPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get('/finance/expenses').then(({ data }) => setRows(data.items)).catch((e) => setError(extractError(e))).finally(() => setLoading(false));
  }, []);

  if (error?.status === 403) return <AccessDeniedCard requiredPermission="EXPENSES_READ" currentRole={error.currentRole} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Operational Expenses" subtitle="Departmental expense tracking." badge={{ label: 'Finance Module', variant: 'green' }} />
      <DataTable
        loading={loading}
        rows={rows}
        columns={[
          { key: '_id', label: 'Expense ID', render: (r) => <span className="font-mono text-xs">{r._id}</span> },
          { key: 'department', label: 'Department', render: (r) => <Badge label={r.department} variant="blue" /> },
          { key: 'category', label: 'Category' },
          { key: 'amount', label: 'Amount', render: (r) => <strong>{r.amount.toLocaleString()} {r.currency}</strong> },
          { key: 'status', label: 'Status', render: (r) => <Badge label={r.status} variant={r.status === 'approved' || r.status === 'reimbursed' ? 'green' : 'warning'} /> },
          { key: 'date', label: 'Date', render: (r) => String(r.date).slice(0, 10) },
        ]}
      />
    </div>
  );
}

export function BudgetsPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get('/finance/budgets').then(({ data }) => setRows(data.items)).catch((e) => setError(extractError(e))).finally(() => setLoading(false));
  }, []);

  if (error?.status === 403) return <AccessDeniedCard requiredPermission="BUDGETS_READ" currentRole={error.currentRole} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Annual Budgets" subtitle="Restricted to Finance Manager (management) and Auditor (read-only). Accountants are excluded." badge={{ label: 'Restricted', variant: 'purple' }} />
      <DataTable
        loading={loading}
        rows={rows}
        columns={[
          { key: '_id', label: 'Budget ID', render: (r) => <span className="font-mono text-xs">{r._id}</span> },
          { key: 'department', label: 'Department', render: (r) => <Badge label={r.department} variant="blue" /> },
          { key: 'fiscalYear', label: 'Year' },
          { key: 'allocated', label: 'Allocated', render: (r) => `${r.allocated.toLocaleString()} ${r.currency}` },
          { key: 'spent', label: 'Spent', render: (r) => `${r.spent.toLocaleString()} ${r.currency}` },
          { key: 'usage', label: 'Usage', render: (r) => `${Math.round((r.spent / (r.allocated || 1)) * 100)}%` },
          { key: 'status', label: 'Status', render: (r) => <Badge label={r.status} variant={r.status === 'approved' ? 'green' : 'neutral'} /> },
        ]}
      />
    </div>
  );
}
