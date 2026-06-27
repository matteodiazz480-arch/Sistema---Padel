import { useState, useRef, useEffect } from 'react';
import styles from './PhoneInput.module.css';

const COUNTRIES = [
  { code: 'AR', flag: '🇦🇷', name: 'Argentina',  dial: '+54' },
  { code: 'UY', flag: '🇺🇾', name: 'Uruguay',    dial: '+598' },
  { code: 'CL', flag: '🇨🇱', name: 'Chile',      dial: '+56' },
  { code: 'BR', flag: '🇧🇷', name: 'Brasil',     dial: '+55' },
  { code: 'PY', flag: '🇵🇾', name: 'Paraguay',   dial: '+595' },
  { code: 'BO', flag: '🇧🇴', name: 'Bolivia',    dial: '+591' },
  { code: 'PE', flag: '🇵🇪', name: 'Perú',       dial: '+51' },
  { code: 'CO', flag: '🇨🇴', name: 'Colombia',   dial: '+57' },
  { code: 'VE', flag: '🇻🇪', name: 'Venezuela',  dial: '+58' },
  { code: 'EC', flag: '🇪🇨', name: 'Ecuador',    dial: '+593' },
  { code: 'MX', flag: '🇲🇽', name: 'México',     dial: '+52' },
  { code: 'ES', flag: '🇪🇸', name: 'España',     dial: '+34' },
  { code: 'US', flag: '🇺🇸', name: 'EE.UU.',     dial: '+1' },
];

export default function PhoneInput({ value, onChange, placeholder = 'Número de teléfono' }) {
  const [country, setCountry] = useState(COUNTRIES[0]);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const dropRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (dropRef.current && !dropRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const filtered = COUNTRIES.filter(c =>
    c.name.toLowerCase().includes(query.toLowerCase()) ||
    c.dial.includes(query)
  );

  const handleSelect = (c) => {
    setCountry(c);
    setOpen(false);
    setQuery('');
    inputRef.current?.focus();
    // Rebuild phone value with new dial code — strip any existing prefix
    const raw = value.replace(/^\+\d+\s?/, '');
    onChange(`${c.dial} ${raw}`);
  };

  const handleInputChange = (e) => {
    onChange(`${country.dial} ${e.target.value.replace(/^\+\d+\s?/, '')}`);
  };

  // Display only the local number (strip the dial code prefix)
  const localNumber = value.startsWith(country.dial)
    ? value.slice(country.dial.length).trimStart()
    : value.replace(/^\+\d+\s?/, '');

  return (
    <div className={styles.dropdownWrap} ref={dropRef}>
      <div className={styles.wrap}>
        <button type="button" className={styles.prefixBtn} onClick={() => setOpen(v => !v)}>
          <span className={styles.flag}>{country.flag}</span>
          <span className={styles.dialCode}>{country.dial}</span>
          <span className={`material-symbols-rounded ${styles.chevron}`}>
            {open ? 'expand_less' : 'expand_more'}
          </span>
        </button>
        <input
          ref={inputRef}
          className={styles.input}
          type="tel"
          value={localNumber}
          onChange={handleInputChange}
          placeholder={placeholder}
        />
      </div>

      {open && (
        <div className={styles.dropdown}>
          <div className={styles.dropdownSearch}>
            <span className={`material-symbols-rounded ${styles.dropdownSearchIcon}`}>search</span>
            <input
              className={styles.dropdownSearchInput}
              placeholder="Buscar país..."
              value={query}
              onChange={e => setQuery(e.target.value)}
              autoFocus
            />
          </div>
          <div className={styles.dropdownList}>
            {filtered.map(c => (
              <div
                key={c.code}
                className={`${styles.dropdownItem} ${c.code === country.code ? styles.selected : ''}`}
                onClick={() => handleSelect(c)}
              >
                <span className={styles.dropdownItemFlag}>{c.flag}</span>
                <span className={styles.dropdownItemName}>{c.name}</span>
                <span className={styles.dropdownItemCode}>{c.dial}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
