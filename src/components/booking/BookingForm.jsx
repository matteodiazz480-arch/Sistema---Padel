import { useState } from 'react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { useSettings } from '../../contexts/SettingsContext';
import { useBooking } from '../../contexts/BookingContext';
import { useSound } from '../../contexts/SoundContext';
import Button from '../ui/Button';
import PhoneInput from '../ui/PhoneInput';
import { validateBookingForm, sanitizeBooking } from '../../utils/validation';
import styles from './BookingForm.module.css';

const formatCurrency = (amount) =>
  new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(amount);

export default function BookingForm({ date, time, onConfirmed, onCancel }) {
  const { settings } = useSettings();
  const { createBooking, lockSlot, unlockSlot } = useBooking();
  const { play } = useSound();

  const [form, setForm] = useState({ name: '', phone: '' });
  const [payment, setPayment] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const price = settings.pricePerSlot;
  const deposit = Math.round(price * (settings.depositPercent / 100));
  const balance = price - deposit;

  const dateLabel = format(date, "EEEE d 'de' MMMM yyyy", { locale: es });

  const handleChange = (e) => {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
    setError('');
  };

  const validate = () =>
    validateBookingForm({ name: form.name, phone: form.phone, payment });

  const handleSubmit = async () => {
    const err = validate();
    if (err) { setError(err); play('error'); return; }

    setLoading(true);

    try {
      // lockSlot va DENTRO del try para que si falla sea capturado
      await lockSlot(date, time);

      const raw = {
        date: format(date, 'yyyy-MM-dd'),
        time,
        clientName: form.name,
        clientPhone: form.phone,
        paymentMethod: payment,
        price,
        deposit,
        balance,
        status: 'confirmed',
      };

      const booking = await createBooking(sanitizeBooking(raw));
      play('confirm');
      onConfirmed(booking);
    } catch (err) {
      console.error('[BookingForm] Error al confirmar:', err);
      // Liberar el slot si algo falló
      try { await unlockSlot(date, time); } catch { /* ignorar */ }
      play('error');
      // Mensaje legible según el tipo de error
      const msg = err?.message?.includes('reserva confirmada')
        ? 'Ese horario acaba de ser reservado. Por favor elegí otro.'
        : 'Ocurrió un error al confirmar. Intentá de nuevo.';
      setError(msg);
      setLoading(false);
    }
  };

  return (
    <div className={styles.container}>
      {/* Summary */}
      <div className={styles.summary}>
        <div className={styles.summaryRow}>
          <span className={styles.summaryLabel}>Fecha</span>
          <span className={styles.summaryValue} style={{ textTransform: 'capitalize' }}>{dateLabel}</span>
        </div>
        <div className={styles.summaryRow}>
          <span className={styles.summaryLabel}>Horario</span>
          <span className={styles.summaryValue}>{time} hs</span>
        </div>
        <div className={styles.summaryRow}>
          <span className={styles.summaryLabel}>Valor del turno</span>
          <span className={`${styles.summaryValue} ${styles.price}`}>{formatCurrency(price)}</span>
        </div>
        <div className={styles.summaryRow}>
          <span className={styles.summaryLabel}>Seña ({settings.depositPercent}%)</span>
          <span className={styles.summaryValue}>{formatCurrency(deposit)}</span>
        </div>
        <div className={styles.summaryRow}>
          <span className={styles.summaryLabel}>Saldo restante</span>
          <span className={styles.summaryValue}>{formatCurrency(balance)}</span>
        </div>
      </div>

      {/* Deposit notice */}
      <div className={styles.depositNote}>
        <span className="material-symbols-rounded filled">info</span>
        <div>
          <div className={styles.depositText}>Para confirmar tu reserva, debés abonar la seña de:</div>
          <div className={styles.depositAmount}>{formatCurrency(deposit)}</div>
        </div>
      </div>

      {/* Client data */}
      <div className={styles.section}>
        <div className={styles.sectionTitle}>Tus datos</div>
        <div className={styles.fieldGroup}>
          <div className={styles.field}>
            <label className={styles.label}>Nombre completo *</label>
            <input
              className={styles.input}
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="Ej: Juan García"
              autoFocus
            />
          </div>
          <div className={styles.field}>
            <label className={styles.label}>Teléfono / WhatsApp *</label>
            <PhoneInput
              value={form.phone}
              onChange={(val) => { setForm(prev => ({ ...prev, phone: val })); setError(''); }}
              placeholder="Ej: 11 2345-6789"
            />
          </div>
        </div>
      </div>

      {/* Payment method */}
      <div className={styles.section}>
        <div className={styles.sectionTitle}>Método de pago de la seña</div>
        <div className={styles.paymentOptions}>
          <button
            type="button"
            className={`${styles.paymentOption} ${payment === 'transfer' ? styles.selected : ''}`}
            onClick={() => { setPayment('transfer'); setError(''); }}
          >
            <span className={`material-symbols-rounded filled ${styles.paymentIcon}`}>account_balance</span>
            <div className={styles.paymentLabel}>Transferencia</div>
            <div className={styles.paymentSub}>CBU / Alias</div>
          </button>
          <button
            type="button"
            className={`${styles.paymentOption} ${payment === 'cash' ? styles.selected : ''}`}
            onClick={() => { setPayment('cash'); setError(''); }}
          >
            <span className={`material-symbols-rounded filled ${styles.paymentIcon}`}>payments</span>
            <div className={styles.paymentLabel}>Efectivo</div>
            <div className={styles.paymentSub}>Con seña previa</div>
          </button>
        </div>

        {payment === 'transfer' && (
          <div className={styles.bankInfo}>
            <div className={styles.bankRow}>
              <span className={styles.bankLabel}>Alias</span>
              <span className={styles.bankValue}>{settings.bankAlias}</span>
            </div>
            <div className={styles.bankRow}>
              <span className={styles.bankLabel}>CBU</span>
              <span className={styles.bankValue}>{settings.bankCBU}</span>
            </div>
            <div className={styles.bankRow}>
              <span className={styles.bankLabel}>Titular</span>
              <span className={styles.bankValue}>{settings.bankOwner}</span>
            </div>
            <div className={styles.bankRow}>
              <span className={styles.bankLabel}>Importe</span>
              <span className={styles.bankValue} style={{ color: 'var(--color-primary)' }}>{formatCurrency(deposit)}</span>
            </div>
          </div>
        )}

        {payment === 'cash' && (
          <div className={styles.warning}>
            <span className="material-symbols-rounded filled" style={{ color: 'var(--color-warning)', fontSize: 20 }}>warning</span>
            <span className={styles.warningText}>
              Aunque hayas elegido efectivo, <strong>es obligatorio realizar la transferencia bancaria de la seña</strong> ({formatCurrency(deposit)}) para confirmar tu reserva. Sin seña, el turno no quedará reservado.
            </span>
          </div>
        )}
      </div>

      {error && <div className={styles.error}>{error}</div>}

      <div className={styles.actions}>
        <Button variant="primary" size="lg" fullWidth loading={loading} onClick={handleSubmit}>
          Confirmar reserva
        </Button>
        <Button variant="ghost" size="md" fullWidth onClick={onCancel} disabled={loading}>
          Cancelar
        </Button>
      </div>
    </div>
  );
}
