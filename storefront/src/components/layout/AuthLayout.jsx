import { Link, Outlet } from 'react-router-dom';
import styles from './auth-layout.module.css';

/** Split-screen shell for sign-in, registration and account-status screens. */
export default function AuthLayout() {
  return (
    <div className={styles.wrap}>
      <a className="dyd-skip-link" href="#auth-content">
        Skip to content
      </a>

      <aside className={styles.aside} aria-hidden="true">
        <div className={styles.asideInner}>
          <p className={styles.asideEyebrow}>Dayedes · Est. 2023 · Mumbai</p>
          <p className={styles.asideQuote}>
            Clothes cut in runs of forty, from linen woven a day from the atelier.
          </p>
          <p className={styles.asideBody}>
            The collection is private. Register once, and a member of the client team opens your
            account — usually within a business day.
          </p>
        </div>
      </aside>

      <div className={styles.panel}>
        <header className={styles.panelHeader}>
          <Link to="/" aria-label="Dayedes — home">
            <img src="/logo-dayedes.png" alt="Dayedes" className={styles.logo} width="140" height="34" />
          </Link>
        </header>
        <main className={styles.panelBody} id="auth-content">
          <Outlet />
        </main>
        <footer className={styles.panelFooter}>
          <Link to="/privacy-policy">Privacy Policy</Link>
          <Link to="/terms-conditions">Terms &amp; Conditions</Link>
          <a href="mailto:clients@dayedes.com">clients@dayedes.com</a>
        </footer>
      </div>
    </div>
  );
}
