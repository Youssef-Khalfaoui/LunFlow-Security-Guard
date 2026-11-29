import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Dialog } from '@astryxdesign/core/Dialog';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Banner } from '@astryxdesign/core/Banner';
import api, { extractError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/PageHeader';
import DataTable from '../../components/DataTable';
import AccessDeniedCard from '../../components/AccessDeniedCard';

export function ProductionOrdersPage() {
  const { hasPermission } = useAuth();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ productName: 'Product A', quantity: '100', supervisorId: 'EMP010', priority: 'normal' });
  const [formError, setFormError] = useState(null);

  const canCreate = hasPermission('PRODUCTION_ORDERS_CREATE');
  const canUpdate = hasPermission('PRODUCTION_ORDERS_UPDATE');

  const load = () => {
    setLoading(true);
    api.get('/production/orders').then(({ data }) => setRows(data.items)).catch((e) => setError(extractError(e))).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setFormError(null);
    try {
      await api.post('/production/orders', { ...form, quantity: Number(form.quantity) });
      setModalOpen(false);
      load();
    } catch (err) {
      setFormError(extractError(err));
    }
  };

  const advanceStatus = async (order) => {
    const next = order.status === 'planned' ? 'in_progress' : 'completed';
    await api.put(`/production/orders/${order._id}`, { status: next });
    load();
  };

  if (error?.status === 403) return <AccessDeniedCard requiredPermission="PRODUCTION_ORDERS_READ" currentRole={error.currentRole} />;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Production Orders"
        subtitle="Manufacturing work orders managed exclusively by Production Manager (Auditor: read-only)."
        badge={{ label: 'Production Module', variant: 'yellow' }}
        actions={canCreate && <Button label="New Order" variant="primary" icon={<Plus className="h-4 w-4" />} onClick={() => setModalOpen(true)} />}
      />
      <DataTable
        loading={loading}
        rows={rows}
        columns={[
          { key: '_id', label: 'Order ID', render: (r) => <span className="font-mono text-xs">{r._id}</span> },
          { key: 'productName', label: 'Product', render: (r) => <span className="font-medium">{r.productName}</span> },
          { key: 'quantity', label: 'Quantity', render: (r) => `${r.quantity} ${r.unit || 'pcs'}` },
          { key: 'priority', label: 'Priority', render: (r) => <Badge label={r.priority} variant={r.priority === 'high' ? 'red' : 'neutral'} /> },
          { key: 'supervisorId', label: 'Supervisor', render: (r) => <span className="font-mono text-xs">{r.supervisorId}</span> },
          { key: 'status', label: 'Status', render: (r) => <Badge label={r.status} variant={r.status === 'completed' ? 'green' : r.status === 'in_progress' ? 'blue' : 'warning'} /> },
          ...(canUpdate ? [{
            key: 'actions',
            label: 'Action',
            render: (r) => ['planned', 'in_progress'].includes(r.status) ? (
              <Button label={r.status === 'planned' ? 'Start' : 'Complete'} size="sm" variant="secondary" onClick={() => advanceStatus(r)} />
            ) : '—',
          }] : []),
        ]}
      />

      <Dialog isOpen={modalOpen} onOpenChange={setModalOpen} width={440} padding={5}>
        <h3 className="text-base font-semibold text-primary">Create Production Order</h3>
        {formError && <div className="mt-3"><Banner status="error" title={formError.error} description={formError.message} /></div>}
        <form onSubmit={handleCreate} className="mt-4 space-y-3">
          <TextInput label="Product Name" value={form.productName} onChange={(v) => setForm({ ...form, productName: v })} isRequired />
          <TextInput label="Quantity" value={form.quantity} onChange={(v) => setForm({ ...form, quantity: v })} isRequired />
          <TextInput label="Supervisor ID" value={form.supervisorId} onChange={(v) => setForm({ ...form, supervisorId: v })} isRequired />
          <div className="flex justify-end gap-2 pt-3">
            <Button label="Cancel" variant="secondary" onClick={() => setModalOpen(false)} />
            <Button type="submit" label="Create Order" variant="primary" />
          </div>
        </form>
      </Dialog>
    </div>
  );
}

export function MachinesPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get('/production/machines').then(({ data }) => setRows(data.items)).catch((e) => setError(extractError(e))).finally(() => setLoading(false));
  }, []);

  if (error?.status === 403) return <AccessDeniedCard requiredPermission="MACHINES_READ" currentRole={error.currentRole} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Workshop Machines" subtitle="Equipment status and maintenance schedule." badge={{ label: 'Production Module', variant: 'yellow' }} />
      <DataTable
        loading={loading}
        rows={rows}
        columns={[
          { key: '_id', label: 'Machine ID', render: (r) => <span className="font-mono text-xs">{r._id}</span> },
          { key: 'name', label: 'Name', render: (r) => <span className="font-medium">{r.name}</span> },
          { key: 'type', label: 'Type' },
          { key: 'line', label: 'Line' },
          { key: 'capacityPerHour', label: 'Capacity / h' },
          { key: 'status', label: 'Status', render: (r) => <Badge label={r.status} variant={r.status === 'operational' ? 'green' : r.status === 'maintenance' ? 'warning' : 'red'} /> },
        ]}
      />
    </div>
  );
}

export function ProductionReportsPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get('/production/reports').then(({ data }) => setRows(data.items)).catch((e) => setError(extractError(e))).finally(() => setLoading(false));
  }, []);

  if (error?.status === 403) return <AccessDeniedCard requiredPermission="PRODUCTION_REPORTS_READ" currentRole={error.currentRole} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Production Shift Reports" subtitle="Output quality, defects, and machine downtime records." badge={{ label: 'Production Module', variant: 'yellow' }} />
      <DataTable
        loading={loading}
        rows={rows}
        columns={[
          { key: '_id', label: 'Report ID', render: (r) => <span className="font-mono text-xs">{r._id}</span> },
          { key: 'productionOrderId', label: 'Order', render: (r) => <span className="font-mono text-xs">{r.productionOrderId}</span> },
          { key: 'date', label: 'Date', render: (r) => String(r.date).slice(0, 10) },
          { key: 'producedQuantity', label: 'Produced' },
          { key: 'defectiveQuantity', label: 'Defects' },
          { key: 'downtimeMinutes', label: 'Downtime (min)' },
        ]}
      />
    </div>
  );
}
