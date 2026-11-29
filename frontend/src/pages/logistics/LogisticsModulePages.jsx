import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { Banner } from '@astryxdesign/core/Banner';
import api, { extractError } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import PageHeader from '../../components/PageHeader';
import DataTable from '../../components/DataTable';
import AccessDeniedCard from '../../components/AccessDeniedCard';

export function SuppliersPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get('/logistics/suppliers').then(({ data }) => setRows(data.items)).catch((e) => setError(extractError(e))).finally(() => setLoading(false));
  }, []);

  if (error?.status === 403) return <AccessDeniedCard requiredPermission="SUPPLIERS_READ" currentRole={error.currentRole} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Suppliers" subtitle="Approved vendor directory managed by Logistics." badge={{ label: 'Logistics Module', variant: 'orange' }} />
      <DataTable
        loading={loading}
        rows={rows}
        columns={[
          { key: '_id', label: 'ID', render: (r) => <span className="font-mono text-xs">{r._id}</span> },
          { key: 'name', label: 'Supplier Name', render: (r) => <span className="font-medium">{r.name}</span> },
          { key: 'category', label: 'Category' },
          { key: 'country', label: 'Location', render: (r) => `${r.city || ''}, ${r.country}` },
          { key: 'contactEmail', label: 'Contact', render: (r) => <span className="font-mono text-xs text-secondary">{r.contactEmail}</span> },
          { key: 'rating', label: 'Rating', render: (r) => `${r.rating} / 5` },
          { key: 'status', label: 'Status', render: (r) => <Badge label={r.status} variant={r.status === 'active' ? 'green' : 'red'} /> },
        ]}
      />
    </div>
  );
}

export function InventoryPage() {
  const { hasPermission } = useAuth();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [msg, setMsg] = useState(null);
  const canUpdate = hasPermission('INVENTORY_UPDATE');

  const load = () => {
    setLoading(true);
    api.get('/logistics/inventory').then(({ data }) => setRows(data.items)).catch((e) => setError(extractError(e))).finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const adjustQty = async (item, delta) => {
    setMsg(null);
    try {
      await api.put(`/logistics/inventory/${item._id}`, { quantity: Math.max(0, item.quantity + delta) });
      setMsg(`Updated ${item.productName} quantity to ${Math.max(0, item.quantity + delta)} ${item.unit}.`);
      load();
    } catch (err) {
      setError(extractError(err));
    }
  };

  if (error?.status === 403) return <AccessDeniedCard requiredPermission={error.requiredPermission || 'INVENTORY_READ'} currentRole={error.currentRole} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Warehouse Inventory" subtitle="Real-time stock levels and minimum reorder thresholds." badge={{ label: 'Logistics Module', variant: 'orange' }} />
      {msg && <Banner status="success" title="Inventory Updated" description={msg} isDismissable onDismiss={() => setMsg(null)} />}
      <DataTable
        loading={loading}
        rows={rows}
        columns={[
          { key: '_id', label: 'ID', render: (r) => <span className="font-mono text-xs">{r._id}</span> },
          { key: 'sku', label: 'SKU', render: (r) => <span className="font-mono text-xs">{r.sku}</span> },
          { key: 'productName', label: 'Product', render: (r) => <span className="font-medium">{r.productName}</span> },
          { key: 'warehouse', label: 'Warehouse' },
          { key: 'quantity', label: 'Quantity', render: (r) => <strong>{r.quantity} {r.unit}</strong> },
          { key: 'minimumQuantity', label: 'Min Qty', render: (r) => `${r.minimumQuantity} ${r.unit}` },
          {
            key: 'health',
            label: 'Stock State',
            render: (r) => <Badge label={r.quantity <= r.minimumQuantity ? 'Low Stock' : 'Healthy'} variant={r.quantity <= r.minimumQuantity ? 'red' : 'green'} />,
          },
          ...(canUpdate ? [{
            key: 'actions',
            label: 'Quick Adjust',
            render: (r) => (
              <div className="flex gap-1.5">
                <Button label="+10" size="sm" variant="secondary" icon={<RefreshCw className="h-3 w-3" />} onClick={() => adjustQty(r, 10)} />
                <Button label="-10" size="sm" variant="ghost" onClick={() => adjustQty(r, -10)} />
              </div>
            ),
          }] : []),
        ]}
      />
    </div>
  );
}

export function StockMovementsPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get('/logistics/stock-movements').then(({ data }) => setRows(data.items)).catch((e) => setError(extractError(e))).finally(() => setLoading(false));
  }, []);

  if (error?.status === 403) return <AccessDeniedCard requiredPermission="STOCK_MOVEMENTS_READ" currentRole={error.currentRole} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Stock Movements" subtitle="Inbound receptions, production issues, and warehouse transfers." badge={{ label: 'Logistics Module', variant: 'orange' }} />
      <DataTable
        loading={loading}
        rows={rows}
        columns={[
          { key: '_id', label: 'Move ID', render: (r) => <span className="font-mono text-xs">{r._id}</span> },
          { key: 'itemId', label: 'Item', render: (r) => <span className="font-mono text-xs">{r.itemId}</span> },
          { key: 'type', label: 'Type', render: (r) => <Badge label={r.type} variant={r.type === 'in' ? 'green' : r.type === 'out' ? 'orange' : 'blue'} /> },
          { key: 'quantity', label: 'Qty' },
          { key: 'reason', label: 'Reason' },
          { key: 'date', label: 'Date', render: (r) => String(r.date).slice(0, 10) },
        ]}
      />
    </div>
  );
}

export function PurchaseOrdersPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get('/logistics/purchase-orders').then(({ data }) => setRows(data.items)).catch((e) => setError(extractError(e))).finally(() => setLoading(false));
  }, []);

  if (error?.status === 403) return <AccessDeniedCard requiredPermission="PURCHASE_ORDERS_READ" currentRole={error.currentRole} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Purchase Orders" subtitle="Procurement orders issued to suppliers." badge={{ label: 'Logistics Module', variant: 'orange' }} />
      <DataTable
        loading={loading}
        rows={rows}
        columns={[
          { key: '_id', label: 'PO ID', render: (r) => <span className="font-mono text-xs">{r._id}</span> },
          { key: 'supplierId', label: 'Supplier', render: (r) => <span className="font-mono text-xs">{r.supplierId}</span> },
          { key: 'items', label: 'Lines', render: (r) => r.items?.length || 0 },
          { key: 'totalAmount', label: 'Total', render: (r) => <strong>{r.totalAmount.toLocaleString()} {r.currency}</strong> },
          { key: 'status', label: 'Status', render: (r) => <Badge label={r.status} variant={r.status === 'received' ? 'green' : r.status === 'cancelled' ? 'red' : 'blue'} /> },
        ]}
      />
    </div>
  );
}

export function DeliveriesPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    api.get('/logistics/deliveries').then(({ data }) => setRows(data.items)).catch((e) => setError(extractError(e))).finally(() => setLoading(false));
  }, []);

  if (error?.status === 403) return <AccessDeniedCard requiredPermission="DELIVERIES_READ" currentRole={error.currentRole} />;

  return (
    <div className="space-y-4">
      <PageHeader title="Deliveries Tracking" subtitle="Scheduled and received supplier shipments." badge={{ label: 'Logistics Module', variant: 'orange' }} />
      <DataTable
        loading={loading}
        rows={rows}
        columns={[
          { key: '_id', label: 'Delivery ID', render: (r) => <span className="font-mono text-xs">{r._id}</span> },
          { key: 'purchaseOrderId', label: 'PO', render: (r) => <span className="font-mono text-xs">{r.purchaseOrderId}</span> },
          { key: 'carrier', label: 'Carrier' },
          { key: 'trackingNumber', label: 'Tracking', render: (r) => <span className="font-mono text-xs">{r.trackingNumber}</span> },
          { key: 'status', label: 'Status', render: (r) => <Badge label={r.status} variant={r.status === 'delivered' ? 'green' : r.status === 'delayed' ? 'red' : 'blue'} /> },
          { key: 'scheduledDate', label: 'Scheduled', render: (r) => String(r.scheduledDate).slice(0, 10) },
        ]}
      />
    </div>
  );
}
