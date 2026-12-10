import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle, RotateCcw } from 'lucide-react'
import { Button } from '@/components/ui/button'

interface ErrorBoundaryProps {
  children: ReactNode
  fallbackTitle?: string
  onReset?: () => void
}

interface ErrorBoundaryState {
  hasError: boolean
  errorMessage: string
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const message =
      error instanceof Error
        ? error.message
        : typeof error === 'string'
          ? error
          : 'An unexpected rendering error occurred.'
    return { hasError: true, errorMessage: message }
  }

  componentDidCatch(error: unknown, info: ErrorInfo): void {
    console.error('UI ErrorBoundary caught error:', error, info.componentStack)
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' })
    this.props.onReset?.()
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[280px] items-center justify-center p-6">
          <div className="w-full max-w-md rounded-[var(--radius-lg)] border border-[#FCA5A5] bg-[#FEF2F2] p-5 text-xs text-[#7F1D1D] shadow-sm">
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626]" aria-hidden="true" />
              <div className="min-w-0 flex-1 space-y-2">
                <h2 className="text-sm font-bold text-[#991B1B]">
                  {this.props.fallbackTitle ?? 'Something went wrong on this screen'}
                </h2>
                <p className="break-words text-[11px] leading-relaxed text-[#991B1B]/90">
                  {this.state.errorMessage || 'An unexpected UI error occurred.'}
                </p>
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    onClick={this.handleReset}
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Recover Screen
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}
