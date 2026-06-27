import { useEffect } from 'react';
import styles from './ActionsModal.module.css';

/**
 * ActionsModal
 * Desktop → modal centrado con backdrop borroso
 * Mobile  → bottom-sheet que sube desde el fondo
 *
 * Props:
 *   isOpen    — boolean
 *   onClose   — () => void
 *   title     — string  (nombre del cliente, etc.)
 *   subtitle  — ReactNode (chips de fecha/estado)
 *   actions   — ActionItem[]
 *
 * ActionItem:
 *   { label, sublabel?, icon, iconFilled?, color?, onClick?, href?, disabled? }
 *   | { type: 'divider' }
 */
export default function ActionsModal({ isOpen, onClose, title, subtitle, actions = [] }) {
  // Lock body scroll while open
  useEffect(() => {
    if (!isOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [isOpen]);

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e) => e.key === 'Escape' && onClose?.();
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className={styles.backdrop}
      onClick={(e) => e.target === e.currentTarget && onClose?.()}
      role="presentation"
    >
      <div className={styles.panel} role="dialog" aria-modal="true">
        {/* Drag handle — visible only on mobile */}
        <div className={styles.handle} />

        {/* Header */}
        {(title || subtitle) && (
          <div className={styles.header}>
            <div>
              {title && <div className={styles.headerName}>{title}</div>}
              {subtitle && <div className={styles.headerMeta}>{subtitle}</div>}
            </div>
            <button className={styles.closeBtn} onClick={onClose} aria-label="Cerrar">
              <span className="material-symbols-rounded" style={{ fontSize: 18 }}>close</span>
            </button>
          </div>
        )}

        {/* Action list */}
        <div className={styles.actions}>
          {actions.map((action, i) => {
            if (action.type === 'divider') {
              return <div key={i} className={styles.divider} />;
            }

            const colorCls = styles[action.color] || '';
            const disabledCls = action.disabled ? styles.muted : '';
            const iconCls = `material-symbols-rounded${action.iconFilled ? ' filled' : ''}`;

            const inner = (
              <>
                <div className={styles.actionIcon}>
                  <span className={iconCls}>{action.icon}</span>
                </div>
                <div className={styles.actionText}>
                  <div className={styles.actionLabel}>{action.label}</div>
                  {action.sublabel && <div className={styles.actionSub}>{action.sublabel}</div>}
                </div>
                <span className={`material-symbols-rounded ${styles.actionEnd}`} style={{ fontSize: 16 }}>
                  {action.href ? 'open_in_new' : 'chevron_right'}
                </span>
              </>
            );

            if (action.href) {
              return (
                <a
                  key={i}
                  href={action.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`${styles.action} ${colorCls} ${disabledCls}`}
                  onClick={() => { action.onClick?.(); onClose?.(); }}
                >
                  {inner}
                </a>
              );
            }

            return (
              <button
                key={i}
                className={`${styles.action} ${colorCls} ${disabledCls}`}
                onClick={() => {
                  if (action.disabled) return;
                  onClose?.();      // cierra primero
                  action.onClick?.(); // luego ejecuta la acción
                }}
                disabled={action.disabled}
              >
                {inner}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
