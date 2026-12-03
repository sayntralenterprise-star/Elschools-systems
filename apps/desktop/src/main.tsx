import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { SchoolConfigProvider } from '@/context/SchoolConfigContext'
import './index.css'
import App from './App'

const rootEl = document.getElementById('root')
if (!rootEl) {
  throw new Error('Root element #root not found')
}

createRoot(rootEl).render(
  <StrictMode>
    <SchoolConfigProvider>
      <App />
    </SchoolConfigProvider>
  </StrictMode>
)
