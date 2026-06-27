import { useState, useMemo } from 'react';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { useBooking } from '../../contexts/BookingContext';
import { useToast } from '../../components/ui/Toast';
import { useSound } from '../../contexts/SoundContext';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import ActionsModal from '../../components/ui/ActionsModal';
import CustomSelect from '../../components/ui/CustomSelect';
import styles from './BookingsPage.module.css';

const formatCurrency = (n) =>
  new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n);

const PAYMENT_LABELS = { transfer: 'Transferencia', cash: 'Efectivo' };

const STATUS_OPTIONS = [
  { value: 'all', label: 'Todos los estados' },
  { value: 'confirmed', label: 'Confirmados' },
  { value: 'cancelled', label: 'Cancelados' },
];

const PAYMENT_OPTIONS = [
  { value: 'all', label: 'Todos los pagos' },
  { value: 'transfer', label: 'Transferencia' },
  { value: 'cash', label: 'Efectivo' },
];

function EditModal({ booking, onClose, onSave }) {
  const [form, setForm] = useState({
    clientName: booking.clientName,
    clientPhone: booking.clientPhone,
    paymentMethod: booking.paymentMethod,
  });

  const handleChange = (e) => setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));

  return (
    <Modal
      isOpen
      title="Editar reserva"
      subtitle={`${booking.date} · ${booking.time} hs`}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" size="md" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" size="md" onClick={() => onSave(form)}>Guardar cambios</Button>
        </>
      }
    >
      <div className={styles.editField}>
        <label className={styles.editLabel}>Nombre del cliente</label>
        <input className={styles.editInput} name="clientName" value={form.clientName} onChange={handleChange} />
      </div>
      <div className={styles.editField}>
        <label className={styles.editLabel}>Teléfono / WhatsApp</label>
        <input className={styles.editInput} name="clientPhone" value={form.clientPhone} onChange={handleChange} type="tel" />
      </div>
      <div className={styles.editField}>
        <label className={styles.editLabel}>Método de pago</label>
        <select className={styles.editInput} name="paymentMethod" value={form.paymentMethod} onChange={handleChange}>
          <option value="transfer">Transferencia bancaria</option>
          <option value="cash">Efectivo</option>
        </select>
      </div>
    </Modal>
  );
}

export default function BookingsPage() {
  const { bookings, cancelBooking, updateBooking } = useBooking();
  const { addToast } = useToast();
  const { play } = useSound();

  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterPayment, setFilterPayment] = useState('all');
  const [actionBooking, setActionBooking] = useState(null);
  const [editBooking, setEditBooking] = useState(null);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return bookings
      .filter(b => {
        const matchSearch = !search ||
          b.clientName?.toLowerCase().includes(q) ||
          b.clientPhone?.includes(search) ||
          b.id?.toUpperCase().includes(search.toUpperCase());
        const matchStatus  = filterStatus === 'all' || b.status === filterStatus;
        const matchPayment = filterPayment === 'all' || b.paymentMethod === filterPayment;
        return matchSearch && matchStatus && matchPayment;
      })
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [bookings, search, filterStatus, filterPayment]);

  const handleCancel = (id) => {
    if (!confirm('¿Cancelar esta reserva?')) return;
    cancelBooking(id);
    play('error');
    addToast({ message: 'Reserva cancelada', type: 'info' });
  };

  const handleMarkPaid = (id) => {
    const b = bookings.find(x => x.id === id);
    if (!b || b.paid) return;
    updateBooking(id, { paid: true, paidAt: new Date().toISOString() });
    play('success');
    addToast({ message: 'Reserva marcada como pagada', type: 'success' });
  };

  const handleSaveEdit = (form) => {
    updateBooking(editBooking.id, form);
    play('confirm');
    addToast({ message: 'Reserva actualizada', type: 'success' });
    setEditBooking(null);
  };

  const buildActions = (b) => {
    const waLink = `https://wa.me/${b.clientPhone.replace(/\D/g, '')}?text=${encodeURIComponent(`Hola ${b.clientName}, te contactamos por tu reserva del ${b.date} a las ${b.time} hs.`)}`;
    const actions = [];

    if (b.status === 'confirmed') {
      actions.push({
        label: b.paid ? 'Pago completo registrado' : 'Marcar como pagado',
        sublabel: b.paid ? `${formatCurrency(b.price)} cobrado` : `Registrar pago de ${formatCurrency(b.balance || b.price)}`,
        icon: 'payments',
        iconFilled: true,
        color: 'success',
        disabled: !!b.paid,
        onClick: () => handleMarkPaid(b.id),
      });
    }

    actions.push({
      label: 'Enviar mensaje por WhatsApp',
      sublabel: b.clientPhone,
      icon: 'chat',
      iconFilled: true,
      color: 'whatsapp',
      href: waLink,
    });

    actions.push({
      label: 'Editar reserva',
      sublabel: 'Nombre, teléfono, método de pago',
      icon: 'edit',
      color: 'edit',
      onClick: () => { setActionBooking(null); setEditBooking(b); },
    });

    if (b.status === 'confirmed') {
      actions.push({ type: 'divider' });
      actions.push({
        label: 'Cancelar reserva',
        sublabel: 'Esta acción no se puede deshacer',
        icon: 'cancel',
        color: 'danger',
        onClick: () => handleCancel(b.id),
      });
    }

    return actions;
  };

  const renderStatus = (b) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
      <Badge label={b.status === 'confirmed' ? 'Confirmado' : 'Cancelado'} variant={b.status} showIcon />
      {b.paid && (
        <span className={styles.paidChip}>
          <span className="material-symbols-rounded filled" style={{ fontSize: 12 }}>verified</span>
          Pagado
        </span>
      )}
    </div>
  );

  return (
    <div>
      {/* ── Filters ── */}
      <div className={styles.filters}>
        <div className={styles.searchWrap}>
          <span className={`material-symbols-rounded ${styles.searchIcon}`}>search</span>
          <input
            className={styles.searchInput}
            placeholder="Buscar por nombre, teléfono o N° reserva..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />
        </div>

        <div className={styles.filterSelects}>
          <CustomSelect
            value={filterStatus}
            onChange={setFilterStatus}
            options={STATUS_OPTIONS}
            placeholder="Estado"
            minWidth="150px"
          />
          <CustomSelect
            value={filterPayment}
            onChange={setFilterPayment}
            options={PAYMENT_OPTIONS}
            placeholder="Pago"
            minWidth="145px"
          />
        </div>
      </div>

      {/* ── Desktop table ── */}
      <div className={styles.tableWrap}>
        {filtered.length === 0 ? (
          <div className={styles.empty}>
            <span className={`material-symbols-rounded ${styles.emptyIcon}`}>event_note</span>
            <div style={{ fontWeight: 600 }}>Sin reservas</div>
            <div style={{ fontSize: 'var(--font-size-sm)' }}>No hay resultados para los filtros seleccionados</div>
          </div>
        ) : (
          <div className={styles.tableScroll}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>N° Reserva</th>
                  <th>Fecha</th>
                  <th>Horario</th>
                  <th>Cliente</th>
                  <th>Pago</th>
                  <th>Seña</th>
                  <th>Estado</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(b => {
                  const dateLabel = format(new Date(b.date + 'T00:00:00'), "d MMM yyyy", { locale: es });
                  return (
                    <tr key={b.id}>
                      <td className={styles.idCell}>{b.id}</td>
                      <td style={{ textTransform: 'capitalize', whiteSpace: 'nowrap' }}>{dateLabel}</td>
                      <td className={styles.timeCell}>{b.time}</td>
                      <td>
                        <div className={styles.nameCell}>{b.clientName}</div>
                        <div style={{ fontSize: 11, color: 'var(--color-text-secondary)' }}>{b.clientPhone}</div>
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>{PAYMENT_LABELS[b.paymentMethod]}</td>
                      <td style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{formatCurrency(b.deposit)}</td>
                      <td>{renderStatus(b)}</td>
                      <td style={{ width: 48 }}>
                        <button
                          className={styles.menuBtn}
                          onClick={() => setActionBooking(b)}
                          aria-label="Acciones"
                        >
                          <span className="material-symbols-rounded" style={{ fontSize: 18 }}>more_vert</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Mobile cards ── */}
      <div className={styles.cardList}>
        {filtered.length === 0 ? (
          <div className={styles.empty}>
            <span className={`material-symbols-rounded ${styles.emptyIcon}`}>event_note</span>
            <div style={{ fontWeight: 600 }}>Sin reservas</div>
          </div>
        ) : filtered.map((b, i) => {
          const dateLabel = format(new Date(b.date + 'T00:00:00'), "EEE d MMM yyyy", { locale: es });
          return (
            <div key={b.id} className={styles.card} style={{ animationDelay: `${i * 40}ms` }}>
              <div className={styles.cardHeader}>
                <div>
                  <div className={styles.cardTime}>{b.time} hs</div>
                  <div className={styles.cardDate}>{dateLabel}</div>
                </div>
                <div className={styles.cardHeaderRight}>
                  {renderStatus(b)}
                </div>
              </div>

              <div className={styles.cardBody}>
                <div className={styles.cardRow}>
                  <span className={styles.cardLabel}>Cliente</span>
                  <span className={styles.cardValue}>{b.clientName}</span>
                </div>
                <div className={styles.cardRow}>
                  <span className={styles.cardLabel}>Teléfono</span>
                  <span className={styles.cardValue}>{b.clientPhone}</span>
                </div>
                <div className={styles.cardRow}>
                  <span className={styles.cardLabel}>Método de pago</span>
                  <span className={styles.cardValue}>{PAYMENT_LABELS[b.paymentMethod]}</span>
                </div>
                <div className={styles.cardRow}>
                  <span className={styles.cardLabel}>Seña abonada</span>
                  <span className={styles.cardValue} style={{ color: 'var(--color-primary)' }}>{formatCurrency(b.deposit)}</span>
                </div>
              </div>

              <div className={styles.cardFooter}>
                <Button
                  variant="secondary"
                  size="sm"
                  icon="more_horiz"
                  onClick={() => setActionBooking(b)}
                >
                  Acciones
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Actions modal (desktop: centered, mobile: bottom-sheet) ── */}
      {actionBooking && (
        <ActionsModal
          isOpen
          onClose={() => setActionBooking(null)}
          title={actionBooking.clientName}
          subtitle={
            <>
              <span className={styles.paidChip} style={{ background: 'var(--color-primary-light)', color: 'var(--color-primary)' }}>
                {format(new Date(actionBooking.date + 'T00:00:00'), "d MMM", { locale: es })} · {actionBooking.time} hs
              </span>
              <Badge
                label={actionBooking.status === 'confirmed' ? 'Confirmado' : 'Cancelado'}
                variant={actionBooking.status}
                showIcon
              />
            </>
          }
          actions={buildActions(actionBooking)}
        />
      )}

      {/* ── Edit modal ── */}
      {editBooking && (
        <EditModal
          booking={editBooking}
          onClose={() => setEditBooking(null)}
          onSave={handleSaveEdit}
        />
      )}
    </div>
  );
}
