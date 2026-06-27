import styles from './Badge.module.css';

const ICONS = {
  available: 'check_circle',
  occupied: 'cancel',
  temp: 'pending',
  confirmed: 'check_circle',
  cancelled: 'cancel',
  pending: 'pending',
};

export default function Badge({ label, variant = 'default', showIcon = false }) {
  return (
    <span className={`${styles.badge} ${styles[variant]}`}>
      {showIcon && ICONS[variant] && (
        <span className="material-symbols-rounded filled" style={{ fontSize: 13 }}>
          {ICONS[variant]}
        </span>
      )}
      {label}
    </span>
  );
}
