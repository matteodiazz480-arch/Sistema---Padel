import styles from './Card.module.css';

export function Card({ children, className = '', glass = false, elevated = false, padded = false, style }) {
  const cls = [
    styles.card,
    glass ? styles.glass : '',
    elevated ? styles.elevated : '',
    padded ? styles.padded : '',
    className,
  ].filter(Boolean).join(' ');

  return <div className={cls} style={style}>{children}</div>;
}

export function CardHeader({ title, subtitle, children }) {
  return (
    <div className={styles.header}>
      <div>
        {title && <div className={styles.title}>{title}</div>}
        {subtitle && <div className={styles.subtitle}>{subtitle}</div>}
      </div>
      {children}
    </div>
  );
}

export function CardBody({ children, className = '' }) {
  return <div className={`${styles.body} ${className}`}>{children}</div>;
}

export function CardFooter({ children }) {
  return <div className={styles.footer}>{children}</div>;
}
