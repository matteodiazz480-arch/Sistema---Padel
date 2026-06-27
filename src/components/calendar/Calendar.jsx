import { useState, useMemo } from 'react';
import {
  startOfMonth, endOfMonth, startOfWeek, endOfWeek,
  eachDayOfInterval, isSameMonth, isSameDay, isToday,
  isPast, addMonths, subMonths, format, startOfDay
} from 'date-fns';
import { es } from 'date-fns/locale';
import { useSettings } from '../../contexts/SettingsContext';
import { useBooking } from '../../contexts/BookingContext';
import { useSound } from '../../contexts/SoundContext';
import styles from './Calendar.module.css';

const WEEKDAYS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];

export default function Calendar({ selectedDate, onDateSelect }) {
  const [viewMonth, setViewMonth] = useState(new Date());
  const { settings, generateSlots } = useSettings();
  const { isDayFull, getBookingsForDate, getSlotsForDate } = useBooking();
  const { play } = useSound();

  const days = useMemo(() => {
    const monthStart = startOfMonth(viewMonth);
    const monthEnd = endOfMonth(viewMonth);
    return eachDayOfInterval({
      start: startOfWeek(monthStart, { weekStartsOn: 0 }),
      end: endOfWeek(monthEnd, { weekStartsOn: 0 }),
    });
  }, [viewMonth]);

  const isDayEnabled = (date) => {
    if (isPast(startOfDay(date)) && !isToday(date)) return false;
    return settings.enabledDays.includes(date.getDay()) &&
      !settings.holidays.some(h => isSameDay(new Date(h), date));
  };

  const getEffectiveSlots = (date) => getSlotsForDate(date, generateSlots(date));

  const getDayState = (date) => {
    if (!isSameMonth(date, viewMonth)) return 'empty';
    const d = startOfDay(date);
    if (isPast(d) && !isToday(date)) return 'past';
    if (!isDayEnabled(date)) return 'disabled';
    const slots = getEffectiveSlots(date);
    if (slots.length === 0) return 'disabled';
    if (isDayFull(date, slots)) return 'full';
    return 'available';
  };

  const getAvailableCount = (date) => {
    const slots = getEffectiveSlots(date);
    const occupied = getBookingsForDate(date).length;
    return Math.max(0, slots.length - occupied);
  };

  const handleDayClick = (date) => {
    const state = getDayState(date);
    if (state === 'empty' || state === 'past' || state === 'disabled') return;
    play('selectDay');
    onDateSelect(date);
  };

  const handleToday = () => {
    setViewMonth(new Date());
    onDateSelect(new Date());
    play('selectDay');
  };

  return (
    <div className={styles.wrapper}>
      {/* Header */}
      <div className={styles.header}>
        <div className={styles.monthNav}>
          <button className={styles.navBtn} onClick={() => setViewMonth(m => subMonths(m, 1))} aria-label="Mes anterior">
            <span className="material-symbols-rounded" style={{ fontSize: 20 }}>chevron_left</span>
          </button>
          <span className={styles.monthTitle}>
            {format(viewMonth, 'MMMM yyyy', { locale: es })}
          </span>
          <button className={styles.navBtn} onClick={() => setViewMonth(m => addMonths(m, 1))} aria-label="Mes siguiente">
            <span className="material-symbols-rounded" style={{ fontSize: 20 }}>chevron_right</span>
          </button>
        </div>
        <button className={styles.todayBtn} onClick={handleToday}>Hoy</button>
      </div>

      {/* Grid */}
      <div className={styles.grid}>
        <div className={styles.weekdays}>
          {WEEKDAYS.map(d => <div key={d} className={styles.weekday}>{d}</div>)}
        </div>

        <div className={styles.days}>
          {days.map((date, i) => {
            const state = getDayState(date);
            if (state === 'empty') return <div key={i} className={`${styles.day} ${styles.empty}`} />;

            const isSelected = selectedDate && isSameDay(date, selectedDate);
            const isTodayDay = isToday(date);
            const availCount = state === 'available' ? getAvailableCount(date) : 0;

            return (
              <div
                key={i}
                className={[
                  styles.day,
                  styles[state],
                  isSelected ? styles.selected : '',
                  isTodayDay && !isSelected ? styles.today : '',
                ].filter(Boolean).join(' ')}
                onClick={() => handleDayClick(date)}
                role={state === 'available' ? 'button' : undefined}
                tabIndex={state === 'available' ? 0 : -1}
                onKeyDown={e => e.key === 'Enter' && handleDayClick(date)}
                aria-label={`${format(date, 'EEEE d MMMM', { locale: es })}`}
                aria-pressed={isSelected}
              >
                <span className={styles.dayNumber}>{format(date, 'd')}</span>

                {state === 'available' && availCount > 0 && (
                  <span className={`${styles.slotsPill} ${styles.slotsPillAvailable}`}>
                    {availCount} libre{availCount !== 1 ? 's' : ''}
                  </span>
                )}
                {state === 'full' && (
                  <span className={`${styles.slotsPill} ${styles.slotsPillFull}`}>
                    Completo
                  </span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Legend */}
      <div className={styles.legend}>
        <div className={styles.legendItem}>
          <div className={styles.legendBar} style={{ background: 'var(--color-success)' }} />
          Con disponibilidad
        </div>
        <div className={styles.legendItem}>
          <div className={styles.legendBar} style={{ background: 'var(--color-danger)' }} />
          Sin disponibilidad
        </div>
        <div className={styles.legendItem}>
          <div className={styles.legendBar} style={{ background: 'var(--color-primary)' }} />
          Seleccionado
        </div>
      </div>
    </div>
  );
}
