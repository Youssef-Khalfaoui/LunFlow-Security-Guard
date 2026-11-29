import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, Lock } from 'lucide-react';
import { Card } from '@astryxdesign/core/Card';
import { Badge } from '@astryxdesign/core/Badge';
import { Button } from '@astryxdesign/core/Button';
import { useAuth } from '../context/AuthContext';

export default function AccessDeniedCard({
  requiredPermission = 'AUTHORIZED_ACCESS',
  currentRole,
  message = 'You do not have the required permissions to perform this operation.',
  compact = false,
}) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const effectiveRole = currentRole || user?.role || 'UNKNOWN';

  return (
    <div className={compact ? 'my-4' : 'mx-auto my-12 max-w-xl px-4'}>
      <Card padding={6} elevation="low">
        <div className="flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-error-muted text-error">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <div className="flex-1 space-y-3">
            <div>
              <h2 className="text-lg font-semibold text-primary">Access Denied</h2>
              <p className="mt-1 text-sm text-secondary">{message}</p>
            </div>

            <div className="rounded-md border border-border bg-surface p-3 text-sm space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-secondary flex items-center gap-1.5">
                  <Lock className="h-3.5 w-3.5" /> Required permission:
                </span>
                <Badge label={requiredPermission} variant="red" />
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-secondary">Your current role:</span>
                <Badge label={effectiveRole} variant="blue" />
              </div>
            </div>

            <p className="text-xs text-secondary">
              This access attempt has been recorded in the immutable security audit log under Lunflow SecureData&apos;s
              least-privilege policy.
            </p>

            {!compact && (
              <div className="pt-1">
                <Button
                  label="Return to Dashboard"
                  variant="secondary"
                  size="sm"
                  icon={<ArrowLeft className="h-4 w-4" />}
                  onClick={() => navigate('/')}
                />
              </div>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}
