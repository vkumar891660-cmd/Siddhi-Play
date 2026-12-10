import { Component, type ErrorInfo, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || 'Unexpected error' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Siddhi Play render error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#050A18] text-slate-100 flex items-center justify-center p-6 text-center">
          <div className="max-w-sm w-full rounded-3xl border border-blue-400/25 bg-[#0B1530] p-6 space-y-4 shadow-2xl">
            <h1 className="text-xl font-bold text-white">Siddhi Play</h1>
            <p className="text-xs text-slate-300 leading-relaxed">
              Something went wrong while opening the player. Reload or reset local settings to recover.
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="w-full py-2.5 px-4 rounded-xl bg-blue-600 text-white text-xs font-semibold"
              >
                Reload App
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.clear();
                  } catch {
                    // ignore
                  }
                  window.location.reload();
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-800 text-slate-200 text-xs font-semibold"
              >
                Reset Preferences &amp; Reload
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

declare global {
  interface Window {
    __SIDDHI_MOUNTED__?: boolean;
  }
}

window.__SIDDHI_MOUNTED__ = true;

createRoot(document.getElementById('root')!).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>
);
