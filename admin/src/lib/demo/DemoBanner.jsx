import { useState } from 'react'

/**
 * The demo bar. It is mounted unconditionally by `installDemo()` into its own
 * root and returns `null` unless demo mode is actually active, so no feature
 * module ever has to know demo mode exists.
 *
 * Styling comes from the tokens the rest of the admin uses — see the
 * stylesheet injected in `index.js`.
 */
const DISMISS_KEY = 'dyd_demo_banner_dismissed'

export default function DemoBanner() {
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem(DISMISS_KEY) === '1'
    } catch {
      return false
    }
  })

  if (import.meta.env.VITE_DEMO !== 'true') return null

  function dismiss() {
    try {
      sessionStorage.setItem(DISMISS_KEY, '1')
    } catch {
      /* storage unavailable — the bar simply reappears next reload */
    }
    document.documentElement.style.setProperty('--dyd-demo-banner-h', '0px')
    setDismissed(true)
  }

  if (dismissed) return null

  return (
    <div className="dyd-demo-bar dyd-no-print" role="status" aria-live="polite">
      <span className="dyd-demo-mark">Demo</span>
      <span className="dyd-demo-text">
        Sample data, no backend. Changes are kept in memory and reset on reload.
      </span>
      <span className="dyd-demo-who">Signed in as Aarav Shah · superadmin</span>
      <button
        type="button"
        className="dyd-demo-action"
        onClick={() => window.location.reload()}
        title="Rebuild the fixtures from scratch"
      >
        Reset data
      </button>
      <button type="button" className="dyd-demo-close" onClick={dismiss} aria-label="Dismiss the demo bar">
        ×
      </button>
    </div>
  )
}
