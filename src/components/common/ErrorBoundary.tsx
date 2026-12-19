import React from 'react';
import { AlertOctagon, RotateCcw } from 'lucide-react';
import type { FirestoreErrorInfo } from '../../lib/firestoreErrors';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
  details: string | null;
}

function parseError(error: Error): { message: string; details: string | null } {
  try {
    const parsed = JSON.parse(error.message) as FirestoreErrorInfo;
    if (parsed && typeof parsed.error === 'string' && parsed.operationType) {
      const quota = parsed.error.toLowerCase().includes('quota exceeded');
      if (quota) {
        return {
          message:
            'Daily database quota has been reached. Quota resets automatically at midnight Pacific.',
          details: parsed.error,
        };
      }
      return {
        message: `Unable to ${parsed.operationType} ${parsed.path || 'data'} due to a database error or permission restriction.`,
        details: parsed.error,
      };
    }
  } catch {
    // Standard runtime error
  }
  return {
    message: error.message || 'An unexpected error occurred.',
    details: null,
  };
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '', details: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const parsed = parseError(error);
    return {
      hasError: true,
      message: parsed.message,
      details: parsed.details,
    };
  }

  componentDidCatch(error: Error) {
    console.error('FragGrid ErrorBoundary caught:', error);
  }

  handleReload = () => {
    this.setState({ hasError: false, message: '', details: null });
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#070b12] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-rose-400/35 bg-[#0e1522] p-6 sm:p-7 space-y-4">
          <div className="flex items-center gap-3 text-rose-300">
            <AlertOctagon className="w-6 h-6 shrink-0" />
            <h1 className="font-display text-2xl font-bold">Something went wrong</h1>
          </div>
          <p className="text-sm text-slate-300 leading-relaxed">{this.state.message}</p>
          {this.state.details && (
            <p className="text-xs font-mono text-slate-400 bg-[#070b12] border border-white/[0.08] rounded-lg p-3 break-words">
              {this.state.details}
            </p>
          )}
          <button
            type="button"
            onClick={this.handleReload}
            className="w-full min-h-[44px] rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-semibold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reload FragGrid</span>
          </button>
        </div>
      </div>
    );
  }
}
