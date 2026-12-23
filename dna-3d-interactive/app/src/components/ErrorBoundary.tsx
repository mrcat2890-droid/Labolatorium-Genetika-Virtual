import React from 'react';

interface ErrorBoundaryState {
    hasError: boolean;
    errorMsg: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
    constructor(props: { children: React.ReactNode }) {
        super(props);
        this.state = { hasError: false, errorMsg: '' };
    }

    static getDerivedStateFromError(error: Error): ErrorBoundaryState {
        return { hasError: true, errorMsg: error?.message || 'Terjadi kesalahan pada mesin visualisasi 3D.' };
    }

    componentDidCatch(error: Error): void {
        console.error('[GEN-OS 3D Bio-Core ErrorBoundary]', error);
    }

    render(): React.ReactNode {
        if (!this.state.hasError) {
            return this.props.children;
        }
        return (
            <div className="fatal-overlay" role="alert">
                <div className="fatal-card">
                    <h2>Visualisasi 3D Terhenti</h2>
                    <p>{this.state.errorMsg}</p>
                    <button
                        type="button"
                        className="tut-nav-btn primary"
                        onClick={() => window.location.reload()}
                    >
                        Muat Ulang Aplikasi
                    </button>
                </div>
            </div>
        );
    }
}
