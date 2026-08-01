/**
 * The demo bar.
 *
 * Mounted unconditionally from `src/main.jsx` and renders `null` unless demo
 * mode installed itself, so no component in the app ever has to know the flag
 * exists. Styling comes from the same design tokens as the rest of the
 * storefront; the CSS is injected at runtime so nothing about it can leak into
 * a normal build.
 *
 * The persona switcher is the point of the whole demo build: one click moves
 * between an approved customer (the catalogue), a pending one (the waiting
 * room) and a rejected one (the blocked screen).
 */

import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { getAccessToken, setAccessToken } from '@/lib/api';
import { currentUser, personaList, setPersona, state } from './store';
import { DEMO_TOKEN, isDemoActive } from './index';

const BANNER_HEIGHT = 44;
const STYLE_ID = 'dyd-demo-banner-style';

const CSS = `
.dyd-demo-bar {
  position: fixed;
  inset: 0 0 auto 0;
  z-index: 400;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-4);
  flex-wrap: wrap;
  min-height: ${BANNER_HEIGHT}px;
  padding: var(--space-2) var(--gutter);
  background: var(--dyd-ink);
  color: var(--dyd-white);
  border-bottom: 1px solid rgba(255, 255, 255, 0.12);
  font-family: var(--font-sans);
  font-size: var(--fs-xs);
  line-height: 1.3;
}
.dyd-demo-bar__label {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  letter-spacing: var(--tracking-caps);
  text-transform: uppercase;
  font-size: var(--fs-2xs);
  font-weight: var(--fw-semibold);
}
.dyd-demo-bar__dot {
  width: 6px;
  height: 6px;
  border-radius: var(--radius-pill);
  background: var(--dyd-sage);
}
.dyd-demo-bar__copy { opacity: 0.72; }
.dyd-demo-bar__spacer { flex: 1 1 var(--space-4); min-width: 0; }
.dyd-demo-bar__personas {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  flex-wrap: wrap;
}
.dyd-demo-bar__personas > span {
  opacity: 0.72;
  letter-spacing: var(--tracking-caps);
  text-transform: uppercase;
  font-size: var(--fs-2xs);
}
.dyd-demo-bar__switch {
  display: inline-flex;
  padding: 2px;
  border-radius: var(--radius-pill);
  background: rgba(255, 255, 255, 0.1);
}
.dyd-demo-bar__persona {
  appearance: none;
  border: 0;
  cursor: pointer;
  border-radius: var(--radius-pill);
  padding: 4px var(--space-3);
  background: transparent;
  color: rgba(255, 255, 255, 0.72);
  font: inherit;
  font-size: var(--fs-2xs);
  font-weight: var(--fw-semibold);
  letter-spacing: var(--tracking-caps);
  text-transform: uppercase;
  transition: background-color var(--transition), color var(--transition);
}
.dyd-demo-bar__persona:hover { color: var(--dyd-white); }
.dyd-demo-bar__persona[aria-pressed='true'] {
  background: var(--dyd-white);
  color: var(--dyd-ink);
}
.dyd-demo-bar__persona:focus-visible {
  outline: 2px solid var(--dyd-sage);
  outline-offset: 2px;
}
.dyd-demo-bar__dismiss {
  appearance: none;
  border: 0;
  background: transparent;
  color: rgba(255, 255, 255, 0.6);
  cursor: pointer;
  font: inherit;
  font-size: var(--fs-xs);
  padding: 4px var(--space-2);
  border-radius: var(--radius-sm);
}
.dyd-demo-bar__dismiss:hover { color: var(--dyd-white); }
.dyd-demo-bar__dismiss:focus-visible {
  outline: 2px solid var(--dyd-sage);
  outline-offset: 2px;
}

/* Offset the app shell so the bar never covers content. */
body.dyd-demo-on { padding-top: var(--dyd-demo-offset, ${BANNER_HEIGHT}px); }
body.dyd-demo-on header { top: var(--dyd-demo-offset, ${BANNER_HEIGHT}px); }

@media (max-width: 760px) {
  .dyd-demo-bar { justify-content: space-between; row-gap: var(--space-2); }
  .dyd-demo-bar__copy { display: none; }
  .dyd-demo-bar__spacer { display: none; }
}
`;

function useInjectedStyles(active) {
  useEffect(() => {
    if (!active) return undefined;
    if (!document.getElementById(STYLE_ID)) {
      const style = document.createElement('style');
      style.id = STYLE_ID;
      style.textContent = CSS;
      document.head.appendChild(style);
    }
    return undefined;
  }, [active]);
}

/** Keeps the shell offset in sync with the bar's real height. */
function useShellOffset(node, visible) {
  useEffect(() => {
    const root = document.documentElement;
    if (!visible || !node) {
      document.body.classList.remove('dyd-demo-on');
      root.style.removeProperty('--dyd-demo-offset');
      return undefined;
    }

    const sync = () => {
      root.style.setProperty('--dyd-demo-offset', `${Math.ceil(node.getBoundingClientRect().height)}px`);
    };
    sync();
    document.body.classList.add('dyd-demo-on');

    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(sync) : null;
    observer?.observe(node);
    window.addEventListener('resize', sync);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', sync);
      document.body.classList.remove('dyd-demo-on');
      root.style.removeProperty('--dyd-demo-offset');
    };
  }, [node, visible]);
}

export default function DemoBanner() {
  const active = isDemoActive();
  const [dismissed, setDismissed] = useState(false);
  const [node, setNode] = useState(null);
  const [persona, setPersonaKey] = useState(() => (active ? state.personaKey : 'approved'));
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  useInjectedStyles(active);
  useShellOffset(node, active && !dismissed);

  const onSwitch = useCallback(
    (option) => {
      const alreadyThere = option.key === state.personaKey;
      setPersona(option.key);
      setPersonaKey(option.key);

      // If the reviewer signed out from the waiting room or the blocked screen
      // there is no token for AuthProvider to boot from. Re-seat it and reload
      // into the target route; the persona survives in sessionStorage.
      if (!getAccessToken()) {
        setAccessToken(DEMO_TOKEN);
        window.location.assign(option.route);
        return;
      }

      if (alreadyThere) {
        navigate(option.route, { replace: true });
        return;
      }

      // Everything the app knows came from the old persona — start clean and let
      // TanStack Query refetch through the adapter.
      queryClient.clear();
      navigate(option.route, { replace: true });
    },
    [navigate, queryClient],
  );

  if (!active || dismissed) return null;

  const personas = personaList();
  const user = currentUser();

  return (
    <div className="dyd-demo-bar" ref={setNode} role="region" aria-label="Demo mode">
      <span className="dyd-demo-bar__label">
        <span className="dyd-demo-bar__dot" aria-hidden="true" />
        Demo
      </span>
      <span className="dyd-demo-bar__copy">
        Sample data, no backend. Changes reset on reload. Signed in as {user.firstName}{' '}
        {user.lastName}.
      </span>

      <span className="dyd-demo-bar__spacer" aria-hidden="true" />

      <span className="dyd-demo-bar__personas">
        <span id="dyd-demo-persona-label">View as</span>
        <span className="dyd-demo-bar__switch" role="group" aria-labelledby="dyd-demo-persona-label">
          {personas.map((option) => (
            <button
              key={option.key}
              type="button"
              className="dyd-demo-bar__persona"
              aria-pressed={persona === option.key}
              title={option.hint}
              onClick={() => onSwitch(option)}
            >
              {option.label}
            </button>
          ))}
        </span>
      </span>

      <button
        type="button"
        className="dyd-demo-bar__dismiss"
        onClick={() => setDismissed(true)}
        aria-label="Hide the demo bar for this session"
      >
        Hide
      </button>
    </div>
  );
}
