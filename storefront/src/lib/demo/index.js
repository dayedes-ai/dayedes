/**
 * Demo mode entry point.
 *
 * `installDemo()` is called from `src/main.jsx` before the first render, behind
 * `import.meta.env.VITE_DEMO === 'true'`. Vite replaces that expression at build
 * time, so a plain `npm run build` drops the branch *and* this dynamic import —
 * none of the fixtures reach the bundle.
 *
 * Nothing else in the app knows demo mode exists. We swap one thing:
 * `http.defaults.adapter`.
 */

import { http, setAccessToken } from '@/lib/api';
import { demoAdapter } from './adapter';
import { currentUser, restorePersona, state } from './store';

/** Written to the app's real token key so `AuthProvider` boots signed in. */
export const DEMO_TOKEN = 'demo.access.token';

let installed = false;

/** True once `installDemo()` has run. The banner uses this to decide to render. */
export const isDemoActive = () => installed;

/**
 * Installs the adapter, seeds the store and signs the reviewer in as an
 * approved customer, so the first paint is the catalogue rather than a login
 * wall. Idempotent.
 */
export async function installDemo() {
  if (installed) return { user: currentUser() };

  http.defaults.adapter = demoAdapter;

  // Same storage key the app already uses — `AuthProvider` reads it before its
  // first render and comes up signed in, as an approved customer.
  setAccessToken(DEMO_TOKEN);
  restorePersona();

  installed = true;

  if (typeof window !== 'undefined') {
    // A small, deliberate handle for anyone poking at the deploy from the console.
    window.__DAYEDES_DEMO__ = { state, persona: () => state.personaKey };
  }

  return { user: currentUser() };
}

export default installDemo;
