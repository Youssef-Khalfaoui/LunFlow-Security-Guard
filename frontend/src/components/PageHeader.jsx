import React from 'react';
import { Badge } from '@astryxdesign/core/Badge';

export default function PageHeader({ title, subtitle, badge, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
      <div>
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-semibold tracking-tight text-primary">{title}</h1>
          {badge && <Badge label={badge.label} variant={badge.variant || 'blue'} />}
        </div>
        {subtitle && <p className="mt-1 text-sm text-secondary">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
