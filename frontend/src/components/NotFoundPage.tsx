interface NotFoundPageProps {
  pathname: string;
  onReturnToDashboard: () => void;
  actionLabel?: string;
}

export function NotFoundPage({
  pathname,
  onReturnToDashboard,
  actionLabel = 'Return to Dashboard',
}: NotFoundPageProps) {
  return (
    <section
      data-testid="route-not-found"
      className="glass-primary mx-auto max-w-[680px] p-6 sm:p-8"
    >
      <span
        className="inline-flex rounded-[10px] px-2.5 py-1 text-xs font-medium"
        style={{
          backgroundColor: 'var(--expense-bg)',
          color: 'var(--expense-fg)',
        }}
      >
        404 · Page Not Found
      </span>

      <h1
        className="mt-4 text-2xl font-semibold tracking-tight"
        style={{ color: 'var(--text-primary)' }}
      >
        We couldn&apos;t find that page
      </h1>

      <p className="mt-2 text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
        The path <code className="px-1.5 py-0.5 rounded bg-[var(--bg-input)]">{pathname}</code> does not match any section in ExFlow.
      </p>

      <div className="mt-6">
        <button
          type="button"
          data-testid="not-found-dashboard-btn"
          onClick={onReturnToDashboard}
          className="glass-cta px-4 py-2 text-sm font-medium text-white cursor-pointer"
          style={{ backgroundColor: 'var(--brand-cta)' }}
        >
          {actionLabel}
        </button>
      </div>
    </section>
  );
}
