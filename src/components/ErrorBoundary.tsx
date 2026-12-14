import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    let display = error.message || 'An unexpected application error occurred.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed === 'object' && 'error' in parsed) {
        display = `Database permission or sync issue (${parsed.operationType || 'operation'} on ${parsed.path || 'record'}): ${parsed.error}`;
      }
    } catch {
      // Non-JSON error message
    }
    return { hasError: true, message: display };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Sprout ErrorBoundary caught:', error, errorInfo);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F9FAF7] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-[#DCE4DC] rounded-2xl p-8 shadow-sm">
            <div className="w-12 h-12 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 mb-5">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-bold text-[#16221B] mb-2">Something went wrong in Sprout</h1>
            <p className="text-sm text-[#54665B] leading-relaxed mb-6 break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1E4D35] text-white text-sm font-semibold hover:bg-[#163B28] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Reload Sprout
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
