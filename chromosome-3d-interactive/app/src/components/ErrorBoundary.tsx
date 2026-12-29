import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(err: Error): State {
    return { hasError: true, message: err?.message || 'Terjadi gangguan pada tampilan 3D.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-100 p-6">
          <div className="max-w-md w-full rounded-2xl border border-indigo-400/30 bg-slate-900/90 p-6 space-y-3 shadow-xl">
            <h1 className="text-lg font-bold text-indigo-300">KROMO-LAB 3D Mengalami Kendala</h1>
            <p className="text-sm text-slate-300">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold cursor-pointer"
            >
              Muat Ulang Simulasi
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
