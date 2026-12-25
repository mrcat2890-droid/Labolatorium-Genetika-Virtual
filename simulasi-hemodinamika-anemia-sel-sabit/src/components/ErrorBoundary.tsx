import {Component, type ErrorInfo, type ReactNode} from 'react';
import {AlertTriangle, RefreshCw, RotateCcw} from 'lucide-react';

export interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

function getSafeErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message.trim().length > 0) {
    return error.message.slice(0, 240);
  }
  if (typeof error === 'string' && error.trim().length > 0) {
    return error.slice(0, 240);
  }
  return 'Terjadi gangguan internal saat merender tampilan atau modul simulasi.';
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public override state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: null,
  };

  public static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: getSafeErrorMessage(error),
    };
  }

  public override componentDidCatch(error: unknown, errorInfo: ErrorInfo): void {
    console.error('[ErrorBoundary] Kesalahan tak terduga pada simulasi:', error, errorInfo);
  }

  private handleRecover = (): void => {
    this.setState({
      hasError: false,
      errorMessage: null,
    });
  };

  private handleReload = (): void => {
    window.location.reload();
  };

  public override render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const title = this.props.fallbackTitle ?? 'Simulasi Mengalami Kesalahan Tak Terduga';

    return (
      <div
        role="alert"
        aria-live="assertive"
        className="flex min-h-dvh w-full items-center justify-center bg-[#090a0f] px-4 py-6 text-slate-100 safe-area-inset"
      >
        <div className="glass-surface glass-surface-crimson w-full max-w-lg rounded-2xl p-6 sm:p-7">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-rose-400/35 bg-rose-500/20 text-rose-200">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-rose-300/90">
                Pemulihan Sistem
              </p>
              <h1 className="mt-1 font-display text-lg font-semibold leading-snug text-white sm:text-xl">
                {title}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-200/90">
                Komponen simulasi berhenti merespons. Anda dapat mencoba memulihkan tampilan secara langsung atau memuat ulang halaman simulasi.
              </p>
            </div>
          </div>

          {this.state.errorMessage && (
            <div className="glass-well mt-4 rounded-xl px-3.5 py-2.5 text-xs text-rose-100/90">
              <span className="font-mono text-[11px] uppercase tracking-wide text-rose-300/90">
                Detail kesalahan:{' '}
              </span>
              <span className="break-words font-mono">{this.state.errorMessage}</span>
            </div>
          )}

          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-end">
            <button
              type="button"
              onClick={this.handleRecover}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-sm font-medium text-slate-100 transition hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Coba Pulihkan
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-rose-400/50 bg-rose-500/80 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-rose-950/50 transition hover:bg-rose-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300"
            >
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Muat Ulang Simulasi
            </button>
          </div>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
