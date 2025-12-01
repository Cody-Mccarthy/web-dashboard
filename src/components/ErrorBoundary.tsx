import { Component, type ReactNode, type ErrorInfo } from 'react'

interface ErrorBoundaryProps {
  children: ReactNode
  fallback?: (error: Error, errorInfo: ErrorInfo) => ReactNode
}

interface ErrorBoundaryState {
  hasError: boolean
  error: Error | null
  errorInfo: ErrorInfo | null
}

/**
 * Global error boundary component that catches errors thrown during rendering,
 * including errors from config module imports that manifest during render.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props)
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
    }
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      error,
    }
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState({
      error,
      errorInfo,
    })
    
    // Log error for debugging
    console.error('Error caught by ErrorBoundary:', error, errorInfo)
  }

  render() {
    if (this.state.hasError && this.state.error) {
      // If custom fallback is provided, use it
      if (this.props.fallback && this.state.errorInfo) {
        return this.props.fallback(this.state.error, this.state.errorInfo)
      }

      // Default fallback UI for config errors
      const isConfigError = this.state.error.message.includes('Missing required environment variable')
      
      if (isConfigError) {
        return (
          <div className="min-h-screen flex items-center justify-center bg-palette-bg text-palette-text-primary p-4">
            <div className="max-w-2xl w-full bg-palette-surface-elevated border border-palette-border rounded-soft p-6 shadow-lg">
              <h1 className="text-2xl font-bold mb-4 text-palette-error">
                Configuration Error
              </h1>
              <p className="mb-4 text-palette-text-secondary">
                The application failed to start due to a missing configuration:
              </p>
              <div className="bg-palette-button-bg border border-palette-border rounded p-4 mb-4 font-mono text-sm">
                {this.state.error.message}
              </div>
              <p className="text-sm text-palette-text-secondary">
                Please check your environment variables and ensure all required configuration values are set.
              </p>
            </div>
          </div>
        )
      }

      // Generic error fallback for other errors
      return (
        <div className="min-h-screen flex items-center justify-center bg-palette-bg text-palette-text-primary p-4">
          <div className="max-w-2xl w-full bg-palette-surface-elevated border border-palette-border rounded-soft p-6 shadow-lg">
            <h1 className="text-2xl font-bold mb-4 text-palette-error">
              Something went wrong
            </h1>
            <p className="mb-4 text-palette-text-secondary">
              An unexpected error occurred:
            </p>
            <div className="bg-palette-button-bg border border-palette-border rounded p-4 mb-4 font-mono text-sm">
              {this.state.error.message}
            </div>
            <button
              onClick={() => window.location.reload()}
              className="px-4 py-2 bg-palette-button-bg border border-palette-border text-palette-text-primary hover:bg-palette-button-hover transition-colors duration-200 rounded-soft"
            >
              Reload Page
            </button>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}

