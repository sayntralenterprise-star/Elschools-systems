import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { SchoolConfigProvider } from '@/context/SchoolConfigContext'
import './index.css'
import App from './App.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SchoolConfigProvider>
      <App />
    </SchoolConfigProvider>
  </StrictMode>
)
