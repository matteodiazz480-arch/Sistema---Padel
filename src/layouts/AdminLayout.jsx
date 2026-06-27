import { useState, useEffect, useRef, useCallback } from 'react';
import { NavLink, Outlet, Link, useLocation } from 'react-router-dom';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { useSettings } from '../contexts/SettingsContext';
import { useSound } from '../contexts/SoundContext';
import { useToast } from '../components/ui/Toast';
import styles from './AdminLayout.module.css';

const NAV_ITEMS = [
  { to: '/admin',              label: 'Dashboard',     icon: 'dashboard',    end: true },
  { to: '/admin/reservas',     label: 'Reservas',      icon: 'event_note'              },
  { to: '/admin/horarios',     label: 'Horarios',      icon: 'schedule'                },
  { to: '/admin/ingresos',     label: 'Ingresos',      icon: 'payments'                },
  { to: '/admin/gastos',       label: 'Gastos',        icon: 'receipt_long'            },
  { to: '/admin/configuracion',label: 'Configuración', icon: 'settings'                },
];

const PAGE_TITLES = {
  '/admin':               'Dashboard',
  '/admin/reservas':      'Reservas',
  '/admin/horarios':      'Gestión de Horarios',
  '/admin/ingresos':      'Ingresos',
  '/admin/gastos':        'Gastos',
  '/admin/configuracion': 'Configuración',
};

export default function AdminLayout() {
  const { settings } = useSettings();
  const { enabled: soundEnabled, toggleSound, play } = useSound();
  const { addToast } = useToast();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [newCount, setNewCount] = useState(0);
  const location = useLocation();

  const pageTitle = PAGE_TITLES[location.pathname] || 'Administración';

  // Stable refs so the event listener (registered once) always sees fresh values
  const playRef = useRef(play);
  const addToastRef = useRef(addToast);
  const locationRef = useRef(location.pathname);
  useEffect(() => { playRef.current = play; }, [play]);
  useEffect(() => { addToastRef.current = addToast; }, [addToast]);
  useEffect(() => { locationRef.current = location.pathname; }, [location.pathname]);

  // Deduplication: track booking IDs we've already notified about
  const seenIds = useRef(new Set());

  // Clear badge when navigating to reservas
  useEffect(() => {
    if (location.pathname === '/admin/reservas') setNewCount(0);
  }, [location.pathname]);

  // Register the listener ONCE on mount — uses refs to avoid stale closures
  useEffect(() => {
    const handler = (e) => {
      const booking = e.detail;
      if (!booking?.id) return;

      // Deduplicate: ignore if we already notified for this booking
      if (seenIds.current.has(booking.id)) return;
      seenIds.current.add(booking.id);

      // Play notification sound via ref
      playRef.current('confirm');

      // Increment badge counter (only when not already on reservas page)
      if (locationRef.current !== '/admin/reservas') {
        setNewCount(n => n + 1);
      }

      // Format date label safely
      const dateLabel = (() => {
        try { return format(new Date(booking.date + 'T00:00:00'), "d 'de' MMM", { locale: es }); }
        catch { return booking.date; }
      })();

      addToastRef.current({
        message: `🎾 Nueva reserva: ${booking.clientName} — ${dateLabel} a las ${booking.time} hs`,
        type: 'success',
        duration: 6000,
      });
    };

    window.addEventListener('padel:new-booking', handler);
    return () => window.removeEventListener('padel:new-booking', handler);
  }, []); // ← empty deps: exactly one listener for the lifetime of the layout

  return (
    <div className={styles.layout}>
      {/* Mobile overlay */}
      <div
        className={`${styles.overlay} ${!sidebarOpen ? styles.overlayHidden : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      {/* Sidebar */}
      <aside className={`${styles.sidebar} ${sidebarOpen ? styles.open : ''}`}>
        <div className={styles.sidebarLogo}>
          <div className={styles.logoIcon}>
            <span className="material-symbols-rounded filled">sports_tennis</span>
          </div>
          <div>
            <div className={styles.logoText}>{settings.courtName}</div>
            <div className={styles.logoBadge}>Admin Panel</div>
          </div>
        </div>

        <nav className={styles.nav}>
          <div className={styles.navSection}>
            <div className={styles.navLabel}>Gestión</div>
            {NAV_ITEMS.map(({ to, label, icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `${styles.navItem} ${isActive ? styles.active : ''}`
                }
              >
                <span className={`material-symbols-rounded ${styles.navIcon}`}>{icon}</span>
                <span className={styles.navLabel2}>{label}</span>
                {/* Badge de nuevas reservas en Reservas */}
                {to === '/admin/reservas' && newCount > 0 && (
                  <span className={styles.navBadge}>{newCount}</span>
                )}
              </NavLink>
            ))}
          </div>
        </nav>

        <div className={styles.sidebarFooter}>
          <Link to="/" className={styles.backLink}>
            <span className="material-symbols-rounded" style={{ fontSize: 18 }}>arrow_back</span>
            Ver panel cliente
          </Link>
        </div>
      </aside>

      {/* Content */}
      <div className={styles.content}>
        {/* Mobile header */}
        <div className={styles.mobileHeader}>
          <button className={styles.menuBtn} onClick={() => setSidebarOpen(true)}>
            <span className="material-symbols-rounded">menu</span>
            {newCount > 0 && <span className={styles.menuBadge}>{newCount}</span>}
          </button>
          <span style={{ fontWeight: 700, fontSize: 'var(--font-size-base)' }}>{pageTitle}</span>
          <button className={styles.soundBtn} onClick={toggleSound} style={{ marginLeft: 'auto' }}>
            <span className="material-symbols-rounded">
              {soundEnabled ? 'volume_up' : 'volume_off'}
            </span>
          </button>
        </div>

        {/* Desktop topbar */}
        <div className={styles.topbar}>
          <h1 className={styles.pageTitle}>{pageTitle}</h1>
          <div className={styles.topbarActions}>
            <button
              className={styles.soundBtn}
              onClick={toggleSound}
              title={soundEnabled ? 'Silenciar sonidos' : 'Activar sonidos'}
            >
              <span className="material-symbols-rounded">
                {soundEnabled ? 'volume_up' : 'volume_off'}
              </span>
            </button>
            <div className={styles.adminBadge}>
              <span className="material-symbols-rounded" style={{ fontSize: 16 }}>admin_panel_settings</span>
              Administrador
            </div>
          </div>
        </div>

        <main className={styles.main}>
          <Outlet />
        </main>
      </div>
    </div>
  );
}
