import { AlertCircle, RefreshCw } from 'lucide-react';
import { Component, Suspense, type ErrorInfo, type ReactNode } from 'react';
import { Button } from './Button';
import { Card, CardContent } from './Card';

interface ErrorBoundaryProps {
  children: ReactNode;
  resetKey?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

class ChunkErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: null,
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Failed to load module.',
    };
  }

  componentDidUpdate(prevProps: ErrorBoundaryProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, errorMessage: null });
    }
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Intentionally silent in production UI; user can retry via boundary action.
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
              <AlertCircle className="h-5 w-5" />
            </div>
            <h3 className="mt-3 text-sm font-semibold text-zinc-900">
              Module failed to load
            </h3>
            <p className="mt-1 max-w-sm text-xs text-zinc-500">
              {this.state.errorMessage ?? 'A network or module chunk error occurred.'}
            </p>
            <div className="mt-4">
              <Button variant="outline" size="sm" onClick={this.handleRetry}>
                <RefreshCw className="h-3.5 w-3.5" />
                Retry loading
              </Button>
            </div>
          </CardContent>
        </Card>
      );
    }

    return this.props.children;
  }
}

interface LazyBoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
  resetKey?: string;
}

/**
 * Wraps React.lazy components with an ErrorBoundary and skeleton Suspense fallback.
 */
export function LazyBoundary({ fallback, children, resetKey }: LazyBoundaryProps) {
  return (
    <ChunkErrorBoundary resetKey={resetKey}>
      <Suspense fallback={fallback}>{children}</Suspense>
    </ChunkErrorBoundary>
  );
}
