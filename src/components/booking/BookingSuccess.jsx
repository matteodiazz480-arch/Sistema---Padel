import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { useSettings } from '../../contexts/SettingsContext';
import Button from '../ui/Button';
import Badge from '../ui/Badge';
import styles from './BookingSuccess.module.css';

const formatCurrency = (amount) =>
  new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(amount);

const PAYMENT_LABELS = { transfer: 'Transferencia bancaria', cash: 'Efectivo (con seña)' };

export default function BookingSuccess({ booking, onNewBooking }) {
  const { settings } = useSettings();
  const dateLabel = format(new Date(booking.date + 'T00:00:00'), "EEEE d 'de' MMMM yyyy", { locale: es });

  const downloadReceipt = () => {
    const text = [
      `COMPROBANTE DE RESERVA`,
      `─────────────────────────────────`,
      `N° Reserva:    ${booking.id}`,
      `Club:          ${settings.courtName}`,
      `Fecha:         ${dateLabel}`,
      `Horario:       ${booking.time} hs`,
      `Cliente:       ${booking.clientName}`,
      `Teléfono:      ${booking.clientPhone}`,
      `Pago:          ${PAYMENT_LABELS[booking.paymentMethod]}`,
      `─────────────────────────────────`,
      `Valor turno:   ${formatCurrency(booking.price)}`,
      `Seña abonada:  ${formatCurrency(booking.deposit)}`,
      `Saldo:         ${formatCurrency(booking.balance)}`,
      `─────────────────────────────────`,
      `Estado:        CONFIRMADO`,
      `Generado:      ${format(new Date(booking.createdAt), "dd/MM/yyyy HH:mm")}`,
    ].join('\n');

    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `reserva-${booking.id}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className={styles.container}>
      <div className={styles.iconWrap}>
        <span className={`material-symbols-rounded filled ${styles.icon}`}>check_circle</span>
      </div>

      <h2 className={styles.title}>¡Reserva confirmada!</h2>
      <p className={styles.subtitle}>
        Tu turno ha sido reservado exitosamente. Guardá el comprobante para el día del partido.
      </p>

      {/* Receipt */}
      <div className={styles.receipt}>
        <div className={styles.receiptHeader}>
          <span className="material-symbols-rounded filled" style={{ color: 'white', fontSize: 24 }}>receipt_long</span>
          <div>
            <div className={styles.receiptTitle}>Comprobante de Reserva</div>
            <div className={styles.receiptId}>{booking.id}</div>
          </div>
        </div>

        <div className={styles.receiptBody}>
          <div className={styles.receiptRow}>
            <span className={styles.receiptLabel}>Fecha</span>
            <span className={styles.receiptValue} style={{ textTransform: 'capitalize' }}>{dateLabel}</span>
          </div>
          <div className={styles.receiptRow}>
            <span className={styles.receiptLabel}>Horario</span>
            <span className={styles.receiptValue}>{booking.time} hs</span>
          </div>
          <div className={styles.receiptRow}>
            <span className={styles.receiptLabel}>Cliente</span>
            <span className={styles.receiptValue}>{booking.clientName}</span>
          </div>
          <div className={styles.receiptRow}>
            <span className={styles.receiptLabel}>Pago</span>
            <span className={styles.receiptValue}>{PAYMENT_LABELS[booking.paymentMethod]}</span>
          </div>
          <div className={styles.receiptRow}>
            <span className={styles.receiptLabel}>Valor turno</span>
            <span className={styles.receiptValue}>{formatCurrency(booking.price)}</span>
          </div>
          <div className={styles.receiptRow}>
            <span className={styles.receiptLabel}>Seña abonada</span>
            <span className={`${styles.receiptValue} ${styles.highlight}`}>{formatCurrency(booking.deposit)}</span>
          </div>
          <div className={styles.receiptRow}>
            <span className={styles.receiptLabel}>Saldo a abonar</span>
            <span className={styles.receiptValue}>{formatCurrency(booking.balance)}</span>
          </div>
          <div className={styles.receiptRow}>
            <span className={styles.receiptLabel}>Estado</span>
            <Badge label="Confirmado" variant="confirmed" showIcon />
          </div>
        </div>

        <div className={styles.receiptFooter}>
          {settings.courtName} · Presentá este comprobante el día del turno
        </div>
      </div>

      <div className={styles.actions}>
        <Button variant="secondary" icon="download" size="md" fullWidth onClick={downloadReceipt}>
          Descargar comprobante
        </Button>
        <Button variant="primary" size="md" fullWidth onClick={onNewBooking}>
          Hacer otra reserva
        </Button>
      </div>
    </div>
  );
}
