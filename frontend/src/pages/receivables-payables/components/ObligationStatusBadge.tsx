import type { ObligationStatus } from '../../../services/apiTypes';

interface ObligationStatusBadgeProps {
  status: ObligationStatus;
  overdue: boolean;
}

const STATUS_STYLES: Record<
  ObligationStatus,
  { label: string; bg: string; color: string; border: string }
> = {
  OPEN: {
    label: 'Open',
    bg: 'var(--glass-secondary-bg)',
    color: 'var(--text-primary)',
    border: 'var(--border-subtle)',
  },
  PARTIALLY_PAID: {
    label: 'Partially Paid',
    bg: 'var(--brand-soft)',
    color: 'var(--brand-primary)',
    border: 'var(--border-strong)',
  },
  PAID: {
    label: 'Paid',
    bg: 'var(--income-bg)',
    color: 'var(--income-fg)',
    border: 'var(--border-subtle)',
  },
  CANCELLED: {
    label: 'Cancelled',
    bg: 'var(--bg-input)',
    color: 'var(--text-muted)',
    border: 'var(--border-subtle)',
  },
};

export function ObligationStatusBadge({ status, overdue }: ObligationStatusBadgeProps) {
  const style = STATUS_STYLES[status];
  const showOverdue = overdue && status !== 'PAID' && status !== 'CANCELLED';

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span
        data-testid={`obligation-status-${status.toLowerCase()}`}
        className="inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
        style={{
          backgroundColor: style.bg,
          color: style.color,
          borderColor: style.border,
        }}
      >
        {style.label}
      </span>
      {showOverdue && (
        <span
          data-testid="obligation-overdue-badge"
          className="inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold"
          style={{
            backgroundColor: 'var(--expense-bg)',
            color: 'var(--expense-fg)',
          }}
        >
          Overdue
        </span>
      )}
    </span>
  );
}
