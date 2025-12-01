import Dashboard from '@/pages/Dashboard'
import { Providers } from './providers'
import { ErrorBoundary } from '@/components/ErrorBoundary'

function App() {
  return (
    <ErrorBoundary>
      <Providers>
        <Dashboard />
      </Providers>
    </ErrorBoundary>
  )
}

export default App

