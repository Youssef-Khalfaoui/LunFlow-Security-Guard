import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Mail, KeyRound } from 'lucide-react';
import { Card } from '@astryxdesign/core/Card';
import { Button } from '@astryxdesign/core/Button';
import { TextInput } from '@astryxdesign/core/TextInput';
import { Banner } from '@astryxdesign/core/Banner';
import { Badge } from '@astryxdesign/core/Badge';
import { useAuth } from '../context/AuthContext';
import { extractError } from '../services/api';

const DEMO_ACCOUNTS = [
  { label: 'Super Admin / DBA', email: 'dba.admin@lunflow.test', role: 'SUPER_ADMIN', badge: 'purple' },
  { label: 'HR Manager', email: 'hr.manager@lunflow.test', role: 'HR_MANAGER', badge: 'blue' },
  { label: 'HR Agent', email: 'hr.agent@lunflow.test', role: 'HR_AGENT', badge: 'cyan' },
  { label: 'Finance Manager', email: 'finance.manager@lunflow.test', role: 'FINANCE_MANAGER', badge: 'green' },
  { label: 'Accountant', email: 'accountant@lunflow.test', role: 'ACCOUNTANT', badge: 'teal' },
  { label: 'Logistics Manager', email: 'logistics.manager@lunflow.test', role: 'LOGISTICS_MANAGER', badge: 'orange' },
  { label: 'Production Manager', email: 'production.manager@lunflow.test', role: 'PRODUCTION_MANAGER', badge: 'yellow' },
  { label: 'Auditor (Read-Only)', email: 'auditor@lunflow.test', role: 'AUDITOR', badge: 'neutral' },
  { label: 'Employee (EMP014)', email: 'employee@lunflow.test', role: 'EMPLOYEE', badge: 'pink' },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('hr.agent@lunflow.test');
  const [password, setPassword] = useState('Lunflow@2026!');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/', { replace: true });
    } catch (err) {
      setError(extractError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-body px-6 py-12">
      <div className="mx-auto grid w-full max-w-7xl items-center gap-10 lg:grid-cols-12">
        {/* Left: Brand + Login Card */}
        <div className="lg:col-span-6">
          <div className="mb-8 flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-border bg-white p-2 shadow-sm">
              <img src="/lunflow/lunflow-icon.png" alt="Lunflow" className="h-full w-full object-contain" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-3xl font-bold tracking-tight text-primary">Lunflow SecureData</h1>
              </div>
              <p className="mt-0.5 text-sm text-secondary">BPM &amp; Workflow Access Control · MongoDB Native RBAC</p>
            </div>
          </div>

          <Card padding={8} elevation="low">
            <h2 className="text-2xl font-semibold text-primary">Sign in to your account</h2>
            <p className="mt-2 text-base text-secondary">
              Authentication is verified against MongoDB via bcrypt + httpOnly JWT. Your role is resolved server-side.
            </p>

            {error && (
              <div className="mt-5">
                <Banner status="error" title={error.error} description={error.message} />
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              <TextInput
                label="Work Email"
                type="email"
                size="lg"
                value={email}
                onChange={setEmail}
                placeholder="name@lunflow.test"
                startIcon={<Mail className="h-5 w-5 text-secondary" />}
                isRequired
              />
              <TextInput
                label="Password"
                type="password"
                size="lg"
                value={password}
                onChange={setPassword}
                placeholder="Enter your password"
                startIcon={<Lock className="h-5 w-5 text-secondary" />}
                isRequired
              />
              <div className="pt-3">
                <Button
                  type="submit"
                  label={submitting ? 'Authenticating...' : 'Sign in'}
                  variant="primary"
                  size="lg"
                  isLoading={submitting}
                  icon={<KeyRound className="h-5 w-5" />}
                />
              </div>
            </form>
          </Card>

          <p className="mt-5 text-sm text-secondary">
            Academic simulation inspired by <strong>Lunflow</strong> (Lunar TC, Sfax — No-Code BPM for GRH, Finance, Logistics, Production &amp; Quality/Security). All accounts and records are synthetic.
          </p>
        </div>

        {/* Right: Quick Demo Account Selector */}
        <div className="lg:col-span-6 flex flex-col justify-center">
          <Card padding={6} elevation="none">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-lg font-semibold text-primary">Academic Demonstration Accounts</h3>
              <Badge label="Synthetic Data" variant="blue" />
            </div>
            <p className="mt-1.5 text-sm text-secondary">
              Click any persona to populate the login form (demo password: <code className="rounded bg-surface px-1.5 py-0.5 font-mono text-primary">Lunflow@2026!</code>). Each role maps server-side to a distinct least-privilege MongoDB identity.
            </p>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword('Lunflow@2026!');
                    setError(null);
                  }}
                  className={`flex flex-col items-start rounded-lg border p-3.5 text-left transition-colors ${
                    email === acc.email
                      ? 'border-blue-600 bg-blue-subtle'
                      : 'border-border bg-card hover:bg-surface'
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-1">
                    <span className="text-sm font-semibold text-primary">{acc.label}</span>
                  </div>
                  <span className="mt-1 text-xs font-mono text-secondary truncate w-full">{acc.email}</span>
                </button>
              ))}
            </div>

            <div className="mt-6 border-t border-border pt-5">
              <div className="mb-3 text-xs font-semibold uppercase tracking-wider text-secondary">
                Protected Lunflow Domains
              </div>
              <div className="grid grid-cols-4 gap-3">
                {[
                  { name: 'GRH', img: '/lunflow/domains/rh.jpg' },
                  { name: 'Finance', img: '/lunflow/domains/finance.jpg' },
                  { name: 'Logistique', img: '/lunflow/domains/logistique.jpg' },
                  { name: 'Production', img: '/lunflow/domains/production.jpg' },
                ].map((d) => (
                  <div key={d.name} className="overflow-hidden rounded-lg border border-border bg-card">
                    <img src={d.img} alt={d.name} className="h-20 w-full object-cover" />
                    <div className="px-2 py-1.5 text-center text-xs font-medium text-primary">{d.name}</div>
                  </div>
                ))}
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
