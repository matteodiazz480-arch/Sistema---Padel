import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { useSettings } from '../../contexts/SettingsContext';
import { useBooking } from '../../contexts/BookingContext';
import { useSound } from '../../contexts/SoundContext';
import styles from './SlotPicker.module.css';

const STATUS_LABELS = {
  available: 'Disponible',
  occupied: 'Ocupado',
  temp: 'Reservado',
  locked: 'Bloqueado',
};

export default function SlotPicker({ date, selectedTime, onTimeSelect, onBack }) {
  const { generateSlots } = useSettings();
  const { getSlotStatus, getSlotsForDate } = useBooking();
  const { play } = useSound();

  const slots = getSlotsForDate(date, generateSlots(date));
  const dateLabel = format(date, "EEEE d 'de' MMMM", { locale: es });

  const handleSelect = (time) => {
    const status = getSlotStatus(date, time);
    if (status !== 'available') {
      play('error');
      return;
    }
    play('selectSlot');
    onTimeSelect(time);
  };

  return (
    <div className={styles.container}>
      <div className={styles.dateHeader}>
        <button className={styles.backBtn} onClick={onBack} aria-label="Volver al calendario">
          <span className="material-symbols-rounded">arrow_back</span>
        </button>
        <h2 className={styles.dateLabel}>{dateLabel}</h2>
      </div>

      {slots.length === 0 ? (
        <div className={styles.empty}>
          <span className={`material-symbols-rounded ${styles.emptyIcon}`}>event_busy</span>
          <div className={styles.emptyTitle}>Sin horarios disponibles</div>
          <div className={styles.emptyText}>Este día no tiene turnos habilitados</div>
        </div>
      ) : (
        <div className={styles.slots}>
          {slots.map((time) => {
            const status = getSlotStatus(date, time);
            const isSelected = selectedTime === time;
            const isClickable = status === 'available';

            return (
              <div
                key={time}
                className={[
                  styles.slot,
                  styles[status],
                  isSelected ? styles.selectedSlot : '',
                ].filter(Boolean).join(' ')}
                onClick={() => isClickable && handleSelect(time)}
                role={isClickable ? 'button' : undefined}
                tabIndex={isClickable ? 0 : -1}
                onKeyDown={e => e.key === 'Enter' && isClickable && handleSelect(time)}
                aria-label={`${time} - ${STATUS_LABELS[status]}`}
                aria-disabled={!isClickable}
                aria-pressed={isSelected}
              >
                <span className={styles.statusDot} />
                <span className={styles.slotTime}>{time}</span>
                <span className={styles.slotLabel}>{STATUS_LABELS[status]}</span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
