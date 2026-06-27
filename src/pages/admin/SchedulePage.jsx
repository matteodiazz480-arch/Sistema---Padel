import { useState, useMemo } from 'react';
import {
  startOfMonth, endOfMonth, startOfWeek, endOfWeek,
  eachDayOfInterval, isSameMonth, isSameDay, isToday,
  addMonths, subMonths, format
} from 'date-fns';
import { es } from 'date-fns/locale';
import { useSettings } from '../../contexts/SettingsContext';
import { useBooking } from '../../contexts/BookingContext';
import { useToast } from '../../components/ui/Toast';
import { useSound } from '../../contexts/SoundContext';
import Button from '../../components/ui/Button';
import styles from './SchedulePage.module.css';

const WEEKDAYS = ['D','L','M','X','J','V','S'];

export default function SchedulePage() {
  const { generateSlots } = useSettings();
  const {
    getSlotStatus, lockSlot, unlockSlot, getBookingsForDate,
    getSlotsForDate, addExtraSlot, removeSlotFromDay, resetDaySlots,
    customSlots,
  } = useBooking();
  const { addToast } = useToast();
  const { play } = useSound();

  const [viewMonth, setViewMonth] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [showAddSlot, setShowAddSlot] = useState(false);
  const [newTime, setNewTime] = useState('');

  const days = useMemo(() => {
    const ms = startOfMonth(viewMonth);
    const me = endOfMonth(viewMonth);
    return eachDayOfInterval({
      start: startOfWeek(ms, { weekStartsOn: 0 }),
      end: endOfWeek(me, { weekStartsOn: 0 }),
    });
  }, [viewMonth]);

  const defaultSlots = useMemo(() => generateSlots(selectedDate), [selectedDate, generateSlots]);
  const slots = useMemo(() => getSlotsForDate(selectedDate, defaultSlots), [selectedDate, defaultSlots, getSlotsForDate, customSlots]);
  const bookingsToday = useMemo(() => getBookingsForDate(selectedDate), [selectedDate, getBookingsForDate]);

  const dateKey = format(selectedDate, 'yyyy-MM-dd');
  const hasCustom = !!customSlots[dateKey];

  const isExtraSlot = (time) => {
    const cur = customSlots[dateKey];
    return cur?.extra?.includes(time);
  };

  const getSlotInfo = (time) => {
    const status = getSlotStatus(selectedDate, time);
    const booking = bookingsToday.find(b => b.time === time);
    const extra = isExtraSlot(time);
    return { status, booking, extra };
  };

  const handleBlock = (time) => {
    lockSlot(selectedDate, time);
    play('selectSlot');
    addToast({ message: `Horario ${time} bloqueado`, type: 'info' });
  };

  const handleRelease = (time) => {
    unlockSlot(selectedDate, time);
    play('selectDay');
    addToast({ message: `Horario ${time} liberado`, type: 'success' });
  };

  const handleRemove = (time) => {
    const { status } = getSlotInfo(time);
    if (status === 'occupied') {
      play('error');
      addToast({ message: 'No se puede eliminar un horario con reserva', type: 'error' });
      return;
    }
    removeSlotFromDay(selectedDate, time);
    play('error');
    addToast({ message: `Horario ${time} eliminado`, type: 'info' });
  };

  const handleAddSlot = () => {
    if (!newTime) {
      addToast({ message: 'Seleccioná un horario', type: 'warning' });
      return;
    }
    if (slots.includes(newTime)) {
      addToast({ message: `El horario ${newTime} ya existe`, type: 'warning' });
      return;
    }
    addExtraSlot(selectedDate, newTime);
    play('success');
    addToast({ message: `Horario ${newTime} agregado`, type: 'success' });
    setNewTime('');
    setShowAddSlot(false);
  };

  const handleReset = () => {
    if (!hasCustom) return;
    resetDaySlots(selectedDate);
    play('selectDay');
    addToast({ message: 'Horarios restablecidos al valor por defecto', type: 'info' });
  };

  const dateLabel = format(selectedDate, "EEEE d 'de' MMMM", { locale: es });

  return (
    <div className={styles.layout}>
      {/* Mini calendar */}
      <div className={styles.miniCalWrap}>
        <div className={styles.miniCalHeader}>
          <button className={styles.miniNavBtn} onClick={() => setViewMonth(m => subMonths(m, 1))}>
            <span className="material-symbols-rounded" style={{ fontSize: 18 }}>chevron_left</span>
          </button>
          <span className={styles.miniCalTitle}>
            {format(viewMonth, 'MMMM yyyy', { locale: es })}
          </span>
          <button className={styles.miniNavBtn} onClick={() => setViewMonth(m => addMonths(m, 1))}>
            <span className="material-symbols-rounded" style={{ fontSize: 18 }}>chevron_right</span>
          </button>
        </div>

        <div className={styles.miniWeekdays}>
          {WEEKDAYS.map(d => <div key={d} className={styles.miniWd}>{d}</div>)}
        </div>

        <div className={styles.miniDays}>
          {days.map((day, i) => {
            const inMonth = isSameMonth(day, viewMonth);
            const selected = isSameDay(day, selectedDate);
            const today = isToday(day);
            return (
              <div
                key={i}
                className={[
                  styles.miniDay,
                  !inMonth ? styles.miniDayOther : '',
                  today && !selected ? styles.miniDayToday : '',
                  selected ? styles.miniDaySelected : '',
                ].filter(Boolean).join(' ')}
                onClick={() => {
                  if (!inMonth) return;
                  setSelectedDate(day);
                  setShowAddSlot(false);
                  setNewTime('');
                }}
              >
                {inMonth ? format(day, 'd') : ''}
              </div>
            );
          })}
        </div>
      </div>

      {/* Slots panel */}
      <div className={styles.slotsPanel}>
        <div className={styles.slotsPanelHeader}>
          <div className={styles.headerLeft}>
            <div className={styles.slotsPanelTitle}>{dateLabel}</div>
            <div className={styles.slotsPanelSub}>
              {slots.length} horarios · {bookingsToday.length} reservas
              {hasCustom && ' · modificado'}
            </div>
          </div>
          <div className={styles.headerActions}>
            {hasCustom && (
              <Button variant="ghost" size="sm" icon="restart_alt" onClick={handleReset}>
                Restablecer
              </Button>
            )}
            <Button
              variant={showAddSlot ? 'secondary' : 'primary'}
              size="sm"
              icon={showAddSlot ? 'close' : 'add'}
              onClick={() => { setShowAddSlot(v => !v); setNewTime(''); }}
            >
              {showAddSlot ? 'Cancelar' : 'Agregar horario'}
            </Button>
          </div>
        </div>

        {/* Add slot form */}
        {showAddSlot && (
          <div className={styles.addSlotBar}>
            <span className={styles.addSlotLabel}>Nuevo horario:</span>
            <input
              className={styles.timeInput}
              type="time"
              value={newTime}
              onChange={e => setNewTime(e.target.value)}
              autoFocus
            />
            <Button variant="primary" size="sm" onClick={handleAddSlot}>
              Confirmar
            </Button>
          </div>
        )}

        {/* Slot grid */}
        {slots.length === 0 ? (
          <div className={styles.emptySlots}>
            <span className={`material-symbols-rounded ${styles.emptyIcon}`}>event_busy</span>
            <div style={{ fontWeight: 600 }}>Sin horarios</div>
            <div style={{ fontSize: 'var(--font-size-sm)' }}>
              Agregá horarios manualmente o habilitá este día en Configuración
            </div>
          </div>
        ) : (
          <div className={styles.slotsGrid}>
            {slots.map((time, idx) => {
              const { status, booking, extra } = getSlotInfo(time);

              const stateClass = extra
                ? styles.adminSlotExtra
                : {
                    available: styles.adminSlotAvailable,
                    occupied: styles.adminSlotOccupied,
                    temp: styles.adminSlotOccupied,
                    locked: styles.adminSlotLocked,
                  }[status] || '';

              const statusLabel = {
                available: extra ? 'Extra' : 'Disponible',
                occupied: 'Ocupado',
                temp: 'Reservado',
                locked: 'Bloqueado',
              }[status];

              return (
                <div
                  key={time}
                  className={`${styles.adminSlot} ${stateClass}`}
                  style={{ animationDelay: `${idx * 30}ms` }}
                >
                  <span className={styles.adminSlotTime}>{time}</span>
                  <span className={styles.adminSlotStatus}>{statusLabel}</span>
                  {booking && (
                    <span className={styles.adminSlotClient}>{booking.clientName}</span>
                  )}

                  <div className={styles.slotBtns}>
                    {status === 'available' && (
                      <>
                        <button className={`${styles.slotBtn} ${styles.blockBtn}`} onClick={() => handleBlock(time)}>
                          Bloquear
                        </button>
                        <button className={`${styles.slotBtn} ${styles.removeBtn}`} onClick={() => handleRemove(time)}>
                          Eliminar
                        </button>
                      </>
                    )}
                    {status === 'locked' && (
                      <>
                        <button className={`${styles.slotBtn} ${styles.releaseBtn}`} onClick={() => handleRelease(time)}>
                          Liberar
                        </button>
                        <button className={`${styles.slotBtn} ${styles.removeBtn}`} onClick={() => handleRemove(time)}>
                          Eliminar
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {hasCustom && (
          <div className={styles.resetBar}>
            <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--color-text-tertiary)', marginRight: 'auto' }}>
              Este día tiene horarios personalizados
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
