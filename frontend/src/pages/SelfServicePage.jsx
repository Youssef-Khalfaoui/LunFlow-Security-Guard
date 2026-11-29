import React, { useEffect, useState } from 'react';
import { UserCheck, ShieldAlert, Search } from 'lucide-react';
import { Card } from '@astryxdesign/core/Card';
import { Button } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Badge } from '@astryxdesign/core/Badge';
import api, { extractError } from '../services/api';
import { useAuth } from '../context/AuthContext';
import PageHeader from '../components/PageHeader';
import DataTable from '../components/DataTable';
import AccessDeniedCard from '../components/AccessDeniedCard';

export default function SelfServicePage() {
  const { user } = useAuth();
  const [targetId, setTargetId] = useState(user?.employeeId || 'EMP014');
  const [profile, setProfile] = useState(null);
  const [attendance, setAttendance] = useState([]);
  const [payroll, setPayroll] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadEmployee = async (empId) => {
    setLoading(true);
    setError(null);
    try {
      const [p, a, pay] = await Promise.all([
        api.get(`/self-service/${empId}/profile`),
        api.get(`/self-service/${empId}/attendance`),
        api.get(`/self-service/${empId}/payroll`),
      ]);
      setProfile(p.data.item);
      setAttendance(a.data.items);
      setPayroll(pay.data.items);
    } catch (err) {
      setProfile(null);
      setAttendance([]);
      setPayroll([]);
      setError(extractError(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.employeeId) loadEmployee(user.employeeId);
  }, [user?.employeeId]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Employee Space (Ownership Control)"
        subtitle="Scenario 6: Server-side ownership verification ensures employees can only consult their own profile, attendance, and payslips."
        badge={{ label: `Linked: ${user?.employeeId || 'N/A'}`, variant: 'blue' }}
      />

      <Card padding={4} elevation="none">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-60">
            <TextInput
              label="Test Ownership Lookup (Employee ID)"
              value={targetId}
              onChange={setTargetId}
              placeholder="e.g. EMP014 or EMP015"
              startIcon={<Search className="h-4 w-4 text-secondary" />}
            />
          </div>
          <Button label="Fetch Record" variant="primary" onClick={() => loadEmployee(targetId.trim())} />
          {user?.employeeId && (
            <Button
              label={`My Own (${user.employeeId})`}
              variant="secondary"
              onClick={() => {
                setTargetId(user.employeeId);
                loadEmployee(user.employeeId);
              }}
            />
          )}
          <Button
            label="Attempt Other Employee (EMP015)"
            variant="destructive"
            icon={<ShieldAlert className="h-4 w-4" />}
            onClick={() => {
              const other = user?.employeeId === 'EMP015' ? 'EMP014' : 'EMP015';
              setTargetId(other);
              loadEmployee(other);
            }}
          />
        </div>
      </Card>

      {error && (
        <AccessDeniedCard
          compact
          requiredPermission={error.requiredPermission || 'SELF_OWNERSHIP'}
          currentRole={error.currentRole || user?.role}
          message={error.message}
        />
      )}

      {profile && (
        <Card padding={5} elevation="none">
          <div className="flex items-center gap-2.5">
            <UserCheck className="h-5 w-5 text-success" />
            <h2 className="text-base font-semibold text-primary">
              {profile.firstName} {profile.lastName} ({profile._id})
            </h2>
            <Badge label={profile.status} variant="green" />
          </div>
          <div className="mt-4 grid gap-4 text-sm sm:grid-cols-3">
            <div><span className="text-xs text-secondary block">Department</span><span className="font-medium">{profile.department}</span></div>
            <div><span className="text-xs text-secondary block">Position</span><span className="font-medium">{profile.position}</span></div>
            <div><span className="text-xs text-secondary block">Email</span><span className="font-mono text-xs">{profile.email}</span></div>
          </div>
        </Card>
      )}

      {!error && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div>
            <h3 className="mb-3 text-sm font-semibold text-primary">Payslips</h3>
            <DataTable
              loading={loading}
              searchable={false}
              rows={payroll}
              columns={[
                { key: 'period', label: 'Period' },
                { key: 'grossSalary', label: 'Gross (TND)' },
                { key: 'deductions', label: 'Deductions' },
                { key: 'netSalary', label: 'Net (TND)', render: (r) => <strong>{r.netSalary} TND</strong> },
                { key: 'status', label: 'Status', render: (r) => <Badge label={r.status} variant="green" /> },
              ]}
            />
          </div>
          <div>
            <h3 className="mb-3 text-sm font-semibold text-primary">Recent Attendance</h3>
            <DataTable
              loading={loading}
              searchable={false}
              rows={attendance}
              columns={[
                { key: 'date', label: 'Date', render: (r) => String(r.date).slice(0, 10) },
                { key: 'status', label: 'Status', render: (r) => <Badge label={r.status} variant={r.status === 'present' ? 'green' : 'warning'} /> },
                { key: 'checkIn', label: 'In' },
                { key: 'checkOut', label: 'Out' },
                { key: 'hoursWorked', label: 'Hours' },
              ]}
            />
          </div>
        </div>
      )}
    </div>
  );
}
