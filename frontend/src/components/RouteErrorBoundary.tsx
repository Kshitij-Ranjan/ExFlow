import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertCircleIcon } from './Icons';

interface RouteErrorBoundaryProps {
  resetKey: string;
  onReturnToDashboard: () => void;
  children: ReactNode;
}

interface RouteErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

/**
 * Reusable route-level Error Boundary isolating unexpected component render
 * failures inside the ExFlow layout shell so the sidebar/topbar remain usable.
 */
export class RouteErrorBoundary extends Component<
  RouteErrorBoundaryProps,
  RouteErrorBoundaryState
> {
  state: RouteErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): RouteErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Log concise non-sensitive diagnostics for debugging
    console.error('[ExFlow RouteErrorBoundary]', error.message, info.componentStack);
  }

  componentDidUpdate(prevProps: RouteErrorBoundaryProps): void {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  private handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <section
          role="alert"
          data-testid="route-error-fallback"
          className="glass-primary mx-auto max-w-[680px] p-6 sm:p-8 space-y-5"
        >
          <div className="flex items-start gap-3">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
              style={{ backgroundColor: 'var(--expense-bg)', color: 'var(--expense-fg)' }}
            >
              <AlertCircleIcon className="h-5 w-5" />
            </span>
            <div className="space-y-1">
              <h1
                className="text-lg font-semibold tracking-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                Something went wrong loading this view
              </h1>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                This section encountered an unexpected interface error. Your workspace shell and other sections remain unaffected.
              </p>
              {this.state.errorMessage && (
                <p
                  data-testid="route-error-message"
                  className="pt-1 text-xs font-mono break-words"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {this.state.errorMessage}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              data-testid="route-error-retry-btn"
              onClick={this.handleRetry}
              className="glass-control px-4 py-2 text-xs font-medium cursor-pointer"
              style={{ color: 'var(--text-primary)' }}
            >
              Try Again
            </button>
            <button
              type="button"
              data-testid="route-error-dashboard-btn"
              onClick={() => {
                this.handleRetry();
                this.props.onReturnToDashboard();
              }}
              className="glass-cta px-4 py-2 text-xs font-medium text-white cursor-pointer"
              style={{ backgroundColor: 'var(--brand-cta)' }}
            >
              Return to Dashboard
            </button>
          </div>
        </section>
      );
    }

    return this.props.children;
  }
}
