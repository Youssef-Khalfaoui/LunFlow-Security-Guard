import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { Card } from '@astryxdesign/core/Card';
import { TextInput } from '@astryxdesign/core/TextInput';

export default function DataTable({
  columns,
  rows = [],
  loading = false,
  searchable = true,
  searchPlaceholder = 'Filter records...',
  emptyText = 'No records found.',
  rowKey = (r) => r._id,
}) {
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    if (!query.trim()) return rows;
    const q = query.toLowerCase();
    return rows.filter((row) =>
      columns.some((col) => {
        const val = typeof col.accessor === 'function' ? col.accessor(row) : row[col.key];
        return val !== null && val !== undefined && String(val).toLowerCase().includes(q);
      })
    );
  }, [rows, columns, query]);

  return (
    <Card padding={0} elevation="none">
      {searchable && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div className="w-full max-w-xs">
            <TextInput
              label="Search table"
              isLabelHidden
              size="sm"
              value={query}
              onChange={(val) => setQuery(val)}
              placeholder={searchPlaceholder}
              startIcon={<Search className="h-4 w-4 text-secondary" />}
              hasClear
            />
          </div>
          <span className="text-xs text-secondary">
            Showing <strong className="text-primary">{filtered.length}</strong> of {rows.length}
          </span>
        </div>
      )}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-border bg-surface text-xs font-semibold uppercase tracking-wide text-secondary">
              {columns.map((col) => (
                <th key={col.key} className="whitespace-nowrap px-4 py-3">
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}>
                  {columns.map((c) => (
                    <td key={c.key} className="px-4 py-3">
                      <div className="h-4 w-24 animate-pulse rounded bg-surface" />
                    </td>
                  ))}
                </tr>
              ))
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-10 text-center text-secondary">
                  {emptyText}
                </td>
              </tr>
            ) : (
              filtered.map((row) => (
                <tr key={rowKey(row)} className="transition-colors hover:bg-surface/60">
                  {columns.map((col) => (
                    <td key={col.key} className="whitespace-nowrap px-4 py-3 text-primary">
                      {col.render ? col.render(row) : row[col.key] ?? '—'}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </Card>
  );
}
