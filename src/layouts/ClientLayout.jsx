import { Link, Outlet } from 'react-router-dom';
import { useSettings } from '../contexts/SettingsContext';
import { useSound } from '../contexts/SoundContext';
import styles from './ClientLayout.module.css';

export default function ClientLayout() {
  const { settings } = useSettings();
  const { enabled, toggleSound } = useSound();

  return (
    <div className={styles.layout}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link to="/" className={styles.logo}>
            <div className={styles.logoIcon}>
              <span className="material-symbols-rounded filled">sports_tennis</span>
            </div>
            <span className={styles.logoText}>{settings.courtName}</span>
          </Link>

          <div className={styles.headerActions}>
            <button
              className={styles.soundBtn}
              onClick={toggleSound}
              title={enabled ? 'Silenciar sonidos' : 'Activar sonidos'}
            >
              <span className="material-symbols-rounded">
                {enabled ? 'volume_up' : 'volume_off'}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className={styles.main}>
        <Outlet />
      </main>

      <footer className={styles.footer}>
        © {new Date().getFullYear()} {settings.courtName} · Reservas online
      </footer>
    </div>
  );
}
