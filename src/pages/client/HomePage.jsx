import { useState } from 'react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import Calendar from '../../components/calendar/Calendar';
import SlotPicker from '../../components/booking/SlotPicker';
import BookingForm from '../../components/booking/BookingForm';
import BookingSuccess from '../../components/booking/BookingSuccess';
import Modal from '../../components/ui/Modal';
import { useSettings } from '../../contexts/SettingsContext';
import { useSound } from '../../contexts/SoundContext';
import styles from './HomePage.module.css';

const STEPS = { calendar: 'calendar', slots: 'slots', form: 'form', success: 'success' };

export default function HomePage() {
  const { settings } = useSettings();
  const { play } = useSound();

  const [step, setStep] = useState(STEPS.calendar);
  const [selectedDate, setSelectedDate] = useState(null);
  const [selectedTime, setSelectedTime] = useState(null);
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  const handleDateSelect = (date) => {
    setSelectedDate(date);
    setSelectedTime(null);
    setStep(STEPS.slots);
  };

  const handleTimeSelect = (time) => {
    setSelectedTime(time);
    setStep(STEPS.form);
  };

  const handleConfirmed = (booking) => {
    setConfirmedBooking(booking);
    play('success');
    setStep(STEPS.success);
  };

  const handleNewBooking = () => {
    setStep(STEPS.calendar);
    setSelectedDate(null);
    setSelectedTime(null);
    setConfirmedBooking(null);
  };

  const handleCancelForm = () => {
    setSelectedTime(null);
    setStep(STEPS.slots);
  };

  const getModalTitle = () => {
    if (step === STEPS.form) {
      const d = format(selectedDate, "d 'de' MMMM", { locale: es });
      return `Reservar turno`;
    }
    return '';
  };

  const getModalSubtitle = () => {
    if (step === STEPS.form && selectedDate && selectedTime) {
      const d = format(selectedDate, "d 'de' MMMM", { locale: es });
      return `${d} · ${selectedTime} hs`;
    }
    return '';
  };

  return (
    <div className={styles.hero}>
      <div>
        <div className={styles.heroEyebrow}>
          <span className="material-symbols-rounded filled" style={{ fontSize: 14 }}>sports_tennis</span>
          Reservas online
        </div>
        <h1 className={styles.heroTitle}>
          Reservá tu turno<br />de pádel
        </h1>
        <p className={styles.heroSubtitle}>
          Seleccioná el día y el horario que más te convenga. Rápido, fácil y sin llamadas.
        </p>
      </div>

      <div style={{ height: 'var(--space-10)' }} />

      {/* Calendar always visible */}
      <div className={styles.section}>
        <Calendar
          selectedDate={selectedDate}
          onDateSelect={handleDateSelect}
        />
      </div>

      {/* Slot picker slides in below calendar */}
      {(step === STEPS.slots || step === STEPS.form) && selectedDate && (
        <div className={styles.section}>
          <SlotPicker
            date={selectedDate}
            selectedTime={selectedTime}
            onTimeSelect={handleTimeSelect}
            onBack={() => { setStep(STEPS.calendar); setSelectedDate(null); }}
          />
        </div>
      )}

      {/* Booking form modal */}
      <Modal
        isOpen={step === STEPS.form}
        onClose={handleCancelForm}
        title={getModalTitle()}
        subtitle={getModalSubtitle()}
        size="560px"
      >
        {step === STEPS.form && selectedDate && selectedTime && (
          <BookingForm
            date={selectedDate}
            time={selectedTime}
            onConfirmed={handleConfirmed}
            onCancel={handleCancelForm}
          />
        )}
      </Modal>

      {/* Success modal */}
      <Modal
        isOpen={step === STEPS.success}
        onClose={handleNewBooking}
        size="560px"
      >
        {step === STEPS.success && confirmedBooking && (
          <BookingSuccess
            booking={confirmedBooking}
            onNewBooking={handleNewBooking}
          />
        )}
      </Modal>
    </div>
  );
}
