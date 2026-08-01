/**
 * ---------------------------------------------------------------------------
 * DEMO MODE — installer
 * ---------------------------------------------------------------------------
 * `installDemo()` is called from `main.jsx` behind
 * `import.meta.env.VITE_DEMO === 'true'`, which Vite replaces with a string
 * literal at build time. In a normal build that branch collapses to
 * `if ('undefined' === 'true')` and Rollup drops both the branch and this
 * dynamic import, so none of the fixtures reach the bundle.
 *
 * Everything demo mode touches:
 *   1. the axios adapter (`http.defaults.adapter`, plus the bare axios default
 *      so the presigned-PUT upload and the token refresh resolve too);
 *   2. the token keys the app already uses, so the session is signed in before
 *      React mounts;
 *   3. a slim banner mounted into its own root, offset by a stylesheet.
 */
import axios from 'axios'
import { createRoot } from 'react-dom/client'
import { createElement } from 'react'
import { http, tokenStore } from '@/lib/api'
import { demoAdapter } from './adapter'
import DemoBanner from './DemoBanner'
import { resetStore, seedStore } from './store'

const BANNER_HEIGHT = 34
const STYLE_ID = 'dyd-demo-style'
const ROOT_ID = 'dyd-demo-root'

const BANNER_CSS = `
:root { --dyd-demo-banner-h: ${BANNER_HEIGHT}px; }
body { padding-top: var(--dyd-demo-banner-h); }
#root aside { top: var(--dyd-demo-banner-h); height: calc(100vh - var(--dyd-demo-banner-h)); }
#root header { top: var(--dyd-demo-banner-h); }
.dyd-demo-bar {
  position: fixed;
  inset: 0 0 auto 0;
  z-index: 900;
  height: ${BANNER_HEIGHT}px;
  display: flex;
  align-items: center;
  gap: var(--space-3, 12px);
  padding: 0 var(--space-4, 16px);
  background: var(--color-primary-deep, #151d30);
  color: var(--color-text-inverse, #fff);
  font-family: var(--font-sans, sans-serif);
  font-size: var(--fs-xs, 0.75rem);
  border-bottom: 1px solid var(--color-sidebar-border, #24304a);
}
.dyd-demo-mark {
  font-size: var(--fs-2xs, 0.625rem);
  letter-spacing: var(--tracking-eyebrow, 0.18em);
  text-transform: uppercase;
  padding: 2px 8px;
  border-radius: var(--radius-pill, 999px);
  background: var(--color-accent, #a3b18a);
  color: var(--color-primary-deep, #151d30);
  font-weight: 600;
  flex: none;
}
.dyd-demo-text { color: #dfe3ee; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.dyd-demo-who { margin-left: auto; color: #9aa3ba; white-space: nowrap; }
.dyd-demo-action {
  flex: none;
  border: 1px solid #3a4763;
  background: transparent;
  color: #dfe3ee;
  border-radius: var(--radius-sm, 4px);
  padding: 3px 10px;
  font: inherit;
  cursor: pointer;
}
.dyd-demo-action:hover { background: #24304a; }
.dyd-demo-close {
  flex: none;
  border: 0;
  background: transparent;
  color: #9aa3ba;
  font-size: 16px;
  line-height: 1;
  cursor: pointer;
  padding: 2px 4px;
}
.dyd-demo-close:hover { color: #fff; }
@media (max-width: 720px) { .dyd-demo-who { display: none; } }
@media print {
  :root { --dyd-demo-banner-h: 0px; }
  .dyd-demo-bar { display: none; }
}
`

function injectStyles() {
  if (document.getElementById(STYLE_ID)) return
  const style = document.createElement('style')
  style.id = STYLE_ID
  style.textContent = BANNER_CSS
  document.head.appendChild(style)
}

function mountBanner() {
  if (document.getElementById(ROOT_ID)) return
  const host = document.createElement('div')
  host.id = ROOT_ID
  document.body.appendChild(host)
  // Mounted unconditionally; the component itself returns null when demo mode
  // is off or the reviewer has dismissed it for the session.
  createRoot(host).render(createElement(DemoBanner))
}

let installed = false

/** Installs demo mode. Safe to call more than once. */
export async function installDemo() {
  if (installed) return
  installed = true

  seedStore()

  // The adapter goes on the shared client and on the bare axios default: the
  // presigned upload PUT and the token-refresh call bypass `http` entirely.
  http.defaults.adapter = demoAdapter
  axios.defaults.adapter = demoAdapter

  // Sign the operator in before the first render — no login wall in demo mode.
  tokenStore.set({ accessToken: 'demo.access.token', refreshToken: 'demo.refresh.token' })

  injectStyles()
  mountBanner()

  // A small handle for anyone poking at the deploy from the console.
  window.__dayedesDemo = {
    reset() {
      resetStore()
      window.location.reload()
    },
  }
}

export default installDemo
