'use client';

import { AlertCircle } from 'lucide-react';
import React, { ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: (error: Error, reset: () => void) => ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

export class ClubFormErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('Club form error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError && this.state.error) {
      return (
        this.props.fallback?.(
          this.state.error,
          () => this.setState({ hasError: false, error: null })
        ) || (
          <div className="flex items-start gap-3 rounded-card bg-night-800 p-5">
            <AlertCircle className="mt-0.5 h-5 w-5 flex-none text-neon-red" />
            <div>
              <p className="text-neon-red font-semibold">
                An unexpected error occurred
              </p>
              <p className="mt-1 text-haze-100">
                {this.state.error.message}
              </p>
            </div>
          </div>
        )
      );
    }

    return this.props.children;
  }
}
