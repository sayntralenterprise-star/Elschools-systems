import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ErrorBoundary } from '@/components/ui/error-boundary'
import { SchoolConfigProvider } from '@/context/SchoolConfigContext'
import './index.css'
import App from './App'

const rootEl = document.getElementById('root')
if (!rootEl) {
  throw new Error('Root element #root not found')
}

createRoot(rootEl).render(
  <StrictMode>
    <ErrorBoundary fallbackTitle="EduManage Pro encountered an unexpected error">
      <SchoolConfigProvider>
        <App />
      </SchoolConfigProvider>
    </ErrorBoundary>
  </StrictMode>
)
