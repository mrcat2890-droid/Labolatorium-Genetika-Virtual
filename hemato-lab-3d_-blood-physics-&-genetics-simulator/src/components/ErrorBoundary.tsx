import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Terjadi kesalahan tidak terduga pada simulasi 3D.',
    };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error('HEMATO-LAB 3D ErrorBoundary:', error, errorInfo);
  }

  private handleReset = (): void => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        role="alert"
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#080406] text-slate-100"
      >
        <div className="max-w-md w-full rounded-2xl border border-red-500/40 bg-slate-950/90 p-6 space-y-4 shadow-2xl">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h1 className="text-base font-display font-bold text-white">
                Simulasi Mengalami Kendala
              </h1>
              <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                Antarmuka atau konteks grafis WebGL gagal dimuat dengan benar. Kamu bisa mencoba memulihkan atau memuat ulang halaman.
              </p>
            </div>
          </div>

          <div className="rounded-xl bg-black/50 border border-slate-800 px-3 py-2 text-[11px] font-mono text-red-300 break-words">
            {this.state.errorMessage}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={this.handleReset}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 cursor-pointer"
            >
              Coba Pulihkan
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-red-600 hover:bg-red-500 text-white cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Muat Ulang</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
