import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles/global.css'

/**
 * Demo mode — the only place outside `src/lib/demo/` that mentions the flag.
 * Vite inlines `import.meta.env.VITE_DEMO` as a string literal, so a normal
 * build collapses this to `if ('undefined' === 'true')` and Rollup drops both
 * the branch and the dynamic import: no fixtures reach the bundle.
 */
async function boot() {
  if (import.meta.env.VITE_DEMO === 'true') {
    const { installDemo } = await import('./lib/demo')
    await installDemo()
  }

  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

boot()
