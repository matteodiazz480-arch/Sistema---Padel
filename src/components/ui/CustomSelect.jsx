import { useState, useRef, useEffect } from 'react';
import styles from './CustomSelect.module.css';

/**
 * CustomSelect — premium dropdown replacement for <select>.
 * Props:
 *   value: string
 *   onChange: (value) => void
 *   options: Array<{ value: string, label: string }>
 *   placeholder?: string
 *   minWidth?: string  (default '140px')
 */
export default function CustomSelect({ value, onChange, options = [], placeholder, minWidth }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  const selected = options.find(o => o.value === value);
  const label = selected ? selected.label : (placeholder || 'Seleccionar');

  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [open]);

  const handleSelect = (val) => {
    onChange(val);
    setOpen(false);
  };

  return (
    <div className={styles.wrap} ref={wrapRef} style={{ '--min-width': minWidth || '140px' }}>
      {/* Backdrop (mobile only) */}
      {open && <div className={styles.sheetBackdrop} onClick={() => setOpen(false)} />}

      {/* Trigger button */}
      <button
        type="button"
        className={`${styles.trigger} ${open ? styles.open : ''}`}
        onClick={() => setOpen(v => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span className={styles.triggerLabel}>{label}</span>
        <span className={`material-symbols-rounded ${styles.triggerIcon}`}>
          expand_more
        </span>
      </button>

      {/* Dropdown */}
      {open && (
        <div className={styles.dropdown} role="listbox">
          <div className={styles.sheetHandle} />
          {placeholder && <div className={styles.sheetTitle}>{placeholder}</div>}

          {options.map((opt) => (
            <div
              key={opt.value}
              className={`${styles.option} ${opt.value === value ? styles.selected : ''}`}
              role="option"
              aria-selected={opt.value === value}
              onClick={() => handleSelect(opt.value)}
            >
              <span className={styles.optionLabel}>{opt.label}</span>
              <span className={`material-symbols-rounded filled ${styles.optionCheck}`}>
                check_circle
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
