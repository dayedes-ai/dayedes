import { Link } from 'react-router-dom';
import styles from './layout.module.css';

/** Indigo strip above the header. Text comes from store settings. */
export default function AnnouncementBar({ announcement }) {
  if (!announcement?.enabled || !announcement?.text) return null;

  const content = <span className={styles.announcementText}>{announcement.text}</span>;

  return (
    <div className={styles.announcement} role="region" aria-label="Store announcement">
      {announcement.href ? (
        <Link to={announcement.href} className={styles.announcementLink}>
          {content}
        </Link>
      ) : (
        content
      )}
    </div>
  );
}
