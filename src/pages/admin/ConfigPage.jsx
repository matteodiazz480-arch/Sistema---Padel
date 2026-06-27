import { useState } from 'react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { useSettings } from '../../contexts/SettingsContext';
import { useToast } from '../../components/ui/Toast';
import { useSound } from '../../contexts/SoundContext';
import Button from '../../components/ui/Button';
import styles from './ConfigPage.module.css';

const DAYS_LABELS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

function SectionHeader({ icon, title }) {
  return (
    <div className={styles.sectionHeader}>
      <div className={styles.sectionIcon}>
        <span className="material-symbols-rounded filled">{icon}</span>
      </div>
      <div className={styles.sectionTitle}>{title}</div>
    </div>
  );
}

export default function ConfigPage() {
  const { settings, updateSettings } = useSettings();
  const { addToast } = useToast();
  const { play } = useSound();

  const [form, setForm] = useState({ ...settings });
  const [newHoliday, setNewHoliday] = useState('');

  const set = (key, val) => setForm(prev => ({ ...prev, [key]: val }));

  const toggleDay = (day) => {
    const days = form.enabledDays.includes(day)
      ? form.enabledDays.filter(d => d !== day)
      : [...form.enabledDays, day];
    set('enabledDays', days);
  };

  const addHoliday = () => {
    if (!newHoliday) return;
    if (form.holidays.includes(newHoliday)) {
      addToast({ message: 'Esa fecha ya está agregada', type: 'warning' });
      return;
    }
    set('holidays', [...form.holidays, newHoliday]);
    setNewHoliday('');
  };

  const removeHoliday = (h) => set('holidays', form.holidays.filter(x => x !== h));

  const handleSave = async () => {
    try {
      await updateSettings(form);
      play('success');
      addToast({ message: 'Configuración guardada correctamente', type: 'success' });
    } catch (err) {
      console.error('[Config] Error al guardar:', err);
      addToast({ message: 'Error al guardar la configuración.', type: 'error' });
    }
  };

  const handleDiscard = () => {
    setForm({ ...settings });
    play('selectDay');
    addToast({ message: 'Cambios descartados', type: 'info' });
  };

  return (
    <div className={styles.page}>
      <div className={styles.grid}>

        {/* ── Precios ── */}
        <div className={styles.section}>
          <SectionHeader icon="payments" title="Precios" />
          <div className={styles.sectionBody}>
            <div className={styles.field}>
              <label className={styles.label}>Nombre del club</label>
              <input
                className={styles.input}
                value={form.courtName}
                onChange={e => set('courtName', e.target.value)}
                placeholder="Ej: Padel Club"
              />
            </div>
            <div className={styles.fieldRow}>
              <div className={styles.field}>
                <label className={styles.label}>
                  Precio por turno
                  <span className={styles.hint}>(ARS)</span>
                </label>
                <input
                  className={styles.input}
                  type="number"
                  min="0"
                  value={form.pricePerSlot}
                  onChange={e => set('pricePerSlot', Number(e.target.value))}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>
                  Porcentaje seña
                  <span className={styles.hint}>(%)</span>
                </label>
                <input
                  className={styles.input}
                  type="number"
                  min="1"
                  max="100"
                  value={form.depositPercent}
                  onChange={e => set('depositPercent', Number(e.target.value))}
                />
              </div>
            </div>
          </div>
        </div>

        {/* ── Horarios ── */}
        <div className={styles.section}>
          <SectionHeader icon="schedule" title="Horarios" />
          <div className={styles.sectionBody}>
            <div className={styles.fieldRow}>
              <div className={styles.field}>
                <label className={styles.label}>
                  Apertura
                  <span className={styles.hint}>(hora)</span>
                </label>
                <input
                  className={styles.input}
                  type="number"
                  min="0"
                  max="23"
                  value={form.openingHour}
                  onChange={e => set('openingHour', Number(e.target.value))}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>
                  Cierre
                  <span className={styles.hint}>(hora)</span>
                </label>
                <input
                  className={styles.input}
                  type="number"
                  min="1"
                  max="24"
                  value={form.closingHour}
                  onChange={e => set('closingHour', Number(e.target.value))}
                />
              </div>
            </div>
            <div className={styles.fieldRow}>
              <div className={styles.field}>
                <label className={styles.label}>
                  Duración turno
                  <span className={styles.hint}>(min)</span>
                </label>
                <input
                  className={styles.input}
                  type="number"
                  min="30"
                  step="15"
                  value={form.slotDurationMinutes}
                  onChange={e => set('slotDurationMinutes', Number(e.target.value))}
                />
              </div>
              <div className={styles.field}>
                <label className={styles.label}>
                  Descanso entre turnos
                  <span className={styles.hint}>(min)</span>
                </label>
                <input
                  className={styles.input}
                  type="number"
                  min="0"
                  step="5"
                  value={form.breakBetweenMinutes}
                  onChange={e => set('breakBetweenMinutes', Number(e.target.value))}
                />
              </div>
            </div>
          </div>
        </div>

        {/* ── Días habilitados ── */}
        <div className={styles.section}>
          <SectionHeader icon="calendar_month" title="Días habilitados" />
          <div className={styles.sectionBody}>
            <div className={styles.daysGrid}>
              {DAYS_LABELS.map((label, i) => (
                <button
                  key={i}
                  type="button"
                  className={`${styles.dayToggle} ${form.enabledDays.includes(i) ? styles.enabled : ''}`}
                  onClick={() => toggleDay(i)}
                >
                  {label}
                </button>
              ))}
            </div>
            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-tertiary)' }}>
              {form.enabledDays.length === 0
                ? 'Sin días habilitados'
                : `${form.enabledDays.length} día${form.enabledDays.length !== 1 ? 's' : ''} habilitado${form.enabledDays.length !== 1 ? 's' : ''}`}
            </div>
          </div>
        </div>

        {/* ── Datos bancarios ── */}
        <div className={styles.section}>
          <SectionHeader icon="account_balance" title="Datos bancarios" />
          <div className={styles.sectionBody}>
            <div className={styles.field}>
              <label className={styles.label}>Alias</label>
              <input
                className={styles.input}
                value={form.bankAlias}
                onChange={e => set('bankAlias', e.target.value)}
                placeholder="ALIAS.BANCO"
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>CBU</label>
              <input
                className={styles.input}
                value={form.bankCBU}
                onChange={e => set('bankCBU', e.target.value)}
                placeholder="22 dígitos"
              />
            </div>
            <div className={styles.field}>
              <label className={styles.label}>Titular de la cuenta</label>
              <input
                className={styles.input}
                value={form.bankOwner}
                onChange={e => set('bankOwner', e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* ── Feriados (full width) ── */}
        <div className={`${styles.section} ${styles.fullWidth}`}>
          <SectionHeader icon="event_busy" title="Feriados y días bloqueados" />
          <div className={styles.sectionBody}>
            <div className={styles.addHoliday}>
              <input
                className={styles.input}
                type="date"
                value={newHoliday}
                onChange={e => setNewHoliday(e.target.value)}
                style={{ flex: 1, maxWidth: 260 }}
              />
              <Button variant="secondary" size="md" icon="add" onClick={addHoliday}>
                Agregar feriado
              </Button>
            </div>

            {form.holidays.length === 0 ? (
              <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--color-text-tertiary)', padding: 'var(--space-2) 0' }}>
                No hay feriados configurados
              </div>
            ) : (
              <div className={styles.holidayList}>
                {form.holidays.sort().map(h => (
                  <div key={h} className={styles.holidayItem}>
                    <span style={{ textTransform: 'capitalize' }}>
                      {format(new Date(h + 'T00:00:00'), "EEEE d 'de' MMMM yyyy", { locale: es })}
                    </span>
                    <button className={styles.removeBtn} onClick={() => removeHoliday(h)}>
                      <span className="material-symbols-rounded" style={{ fontSize: 18 }}>close</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

      </div>

      {/* ── Save bar ── */}
      <div className={styles.saveBar}>
        <div className={styles.saveBarNote}>
          <span className="material-symbols-rounded" style={{ fontSize: 16, color: 'var(--color-warning)' }}>info</span>
          Los cambios se aplican al guardar
        </div>
        <Button variant="ghost" size="md" onClick={handleDiscard}>
          Descartar cambios
        </Button>
        <Button variant="primary" size="md" icon="save" onClick={handleSave}>
          Guardar configuración
        </Button>
      </div>
    </div>
  );
}
