import React from 'react';
import { Card } from '@astryxdesign/core/Card';

export default function StatCard({ label, value, hint, icon: Icon, tone = 'neutral' }) {
  const toneClasses = {
    neutral: 'bg-surface text-primary',
    blue: 'bg-blue-subtle text-blue-vivid',
    green: 'bg-success-muted text-success',
    red: 'bg-error-muted text-error',
    warning: 'bg-warning-muted text-warning',
  };

  return (
    <Card padding={4} elevation="none">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-secondary">{label}</p>
          <p className="mt-1.5 text-2xl font-semibold tracking-tight text-primary">{value}</p>
          {hint && <p className="mt-1 text-xs text-secondary">{hint}</p>}
        </div>
        {Icon && (
          <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${toneClasses[tone] || toneClasses.neutral}`}>
            <Icon className="h-4.5 w-4.5" />
          </div>
        )}
      </div>
    </Card>
  );
}
