import { useState, useMemo } from 'react';
import { format, parseISO, startOfMonth, endOfMonth, isWithinInterval } from 'date-fns';
import { es } from 'date-fns/locale';
import { useBooking } from '../../contexts/BookingContext';
import { useFinanzas } from '../../contexts/FinanzasContext';
import { useToast } from '../../components/ui/Toast';
import { useSound } from '../../contexts/SoundContext';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import CustomSelect from '../../components/ui/CustomSelect';
import { validateIngreso, sanitizeIngreso } from '../../utils/validation';
import styles from './IngresosPage.module.css';

const fmt = (n) =>
  new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n);

const bookingRevenue = (b) => b.paid ? (b.price || 0) : (b.deposit || 0);

// Genera las últimas 12 opciones de mes para el filtro
function getLast12Months() {
  const months = [{ value: 'all', label: 'Todos los meses' }];
  const now = new Date();
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const raw = format(d, 'MMMM yyyy', { locale: es });
    months.push({
      value: format(d, 'yyyy-MM'),
      label: raw.charAt(0).toUpperCase() + raw.slice(1),
    });
  }
  return months;
}

// Modal para crear / editar ingreso manual
function IngresoModal({ ingreso, onClose, onSave }) {
  const today = format(new Date(), 'yyyy-MM-dd');
  const [form, setForm] = useState({
    concept: ingreso?.concept || '',
    amount:  ingreso?.amount  || '',
    date:    ingreso?.date    || today,
    note:    ingreso?.note    || '',
  });
  const [error, setError] = useState('');

  const set = (k, v) => { setForm(prev => ({ ...prev, [k]: v })); setError(''); };

  const handleSave = () => {
    const payload = { ...form, amount: Number(form.amount) };
    const err = validateIngreso(payload);
    if (err) { setError(err); return; }
    onSave(sanitizeIngreso(payload));
  };

  return (
    <Modal
      isOpen
      title={ingreso ? 'Editar ingreso' : 'Nuevo ingreso'}
      subtitle="Ingreso manual"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" size="md" onClick={onClose}>Cancelar</Button>
          <Button variant="primary" size="md" icon="save" onClick={handleSave}>
            {ingreso ? 'Guardar cambios' : 'Registrar ingreso'}
          </Button>
        </>
      }
    >
      <div className={styles.formField}>
        <label className={styles.formLabel}>Concepto *</label>
        <input
          className={styles.formInput}
          placeholder="Ej: Venta de bebidas, sponsor…"
          value={form.concept}
          onChange={e => set('concept', e.target.value)}
          autoFocus
        />
      </div>
      <div className={styles.formRow}>
        <div className={styles.formField}>
          <label className={styles.formLabel}>Monto (ARS) *</label>
          <input
            className={styles.formInput}
            type="number"
            min="0"
            placeholder="0"
            value={form.amount}
            onChange={e => set('amount', e.target.value)}
          />
        </div>
        <div className={styles.formField}>
          <label className={styles.formLabel}>Fecha *</label>
          <input
            className={styles.formInput}
            type="date"
            value={form.date}
            onChange={e => set('date', e.target.value)}
          />
        </div>
      </div>
      <div className={styles.formField}>
        <label className={styles.formLabel}>Observación</label>
        <textarea
          className={styles.formTextarea}
          placeholder="Detalle opcional…"
          value={form.note}
          onChange={e => set('note', e.target.value)}
        />
      </div>
      {error && (
        <div style={{
          padding: 'var(--space-3) var(--space-4)',
          background: 'var(--color-danger-bg)',
          color: 'var(--color-danger)',
          borderRadius: 'var(--radius-md)',
          fontSize: 'var(--font-size-sm)',
          fontWeight: 500,
        }}>
          {error}
        </div>
      )}
    </Modal>
  );
}

export default function IngresosPage() {
  const { bookings } = useBooking();
  const { manualIngresos, addIngreso, updateIngreso, deleteIngreso } = useFinanzas();
  const { addToast } = useToast();
  const { play } = useSound();

  const [monthFilter, setMonthFilter] = useState('all');
  const [showModal, setShowModal] = useState(false);
  const [editItem, setEditItem] = useState(null);

  const MONTHS = useMemo(getLast12Months, []);

  // Convertir reservas activas a entradas de ingreso
  const bookingEntries = useMemo(() =>
    bookings
      .filter(b => b.status !== 'cancelled')
      .map(b => ({
        id:      b.id,
        type:    'booking',
        concept: `Reserva ${b.time} hs — ${b.clientName}`,
        amount:  bookingRevenue(b),
        date:    b.date,
        note:    b.paid ? 'Pago completo' : `Seña ${b.paymentMethod === 'transfer' ? 'por transferencia' : 'en efectivo'}`,
        readOnly: true,
      })),
  [bookings]);

  // Unir con ingresos manuales y ordenar por fecha desc
  const allEntries = useMemo(() => {
    const manual = manualIngresos.map(i => ({ ...i, type: 'manual', readOnly: false }));
    return [...bookingEntries, ...manual].sort((a, b) => {
      if (b.date !== a.date) return b.date.localeCompare(a.date);
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });
  }, [bookingEntries, manualIngresos]);

  // Filtrar por mes
  const filtered = useMemo(() => {
    if (monthFilter === 'all') return allEntries;
    try {
      const [y, m] = monthFilter.split('-').map(Number);
      const start = startOfMonth(new Date(y, m - 1));
      const end   = endOfMonth(new Date(y, m - 1));
      return allEntries.filter(e => {
        try { return isWithinInterval(parseISO(e.date), { start, end }); }
        catch { return false; }
      });
    } catch { return allEntries; }
  }, [allEntries, monthFilter]);

  const totalFiltered  = filtered.reduce((a, e) => a + (e.amount || 0), 0);
  const totalBookings  = filtered.filter(e => e.type === 'booking').reduce((a, e) => a + e.amount, 0);
  const totalManual    = filtered.filter(e => e.type === 'manual').reduce((a, e) => a + e.amount, 0);

  const handleSave = async (form) => {
    try {
      if (editItem) {
        await updateIngreso(editItem.id, form);
        play('confirm');
        addToast({ message: 'Ingreso actualizado', type: 'success' });
      } else {
        await addIngreso(form);
        play('success');
        addToast({ message: 'Ingreso registrado', type: 'success' });
      }
      setShowModal(false);
      setEditItem(null);
    } catch (err) {
      console.error('[Ingresos] Error al guardar:', err);
      addToast({ message: 'Error al guardar. Intentá de nuevo.', type: 'error' });
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('¿Eliminar este ingreso?')) return;
    try {
      await deleteIngreso(id);
      play('error');
      addToast({ message: 'Ingreso eliminado', type: 'info' });
    } catch (err) {
      console.error('[Ingresos] Error al eliminar:', err);
      addToast({ message: 'Error al eliminar. Intentá de nuevo.', type: 'error' });
    }
  };

  const dateLabel = (dateStr) => {
    try { return format(parseISO(dateStr), "d MMM yyyy", { locale: es }); }
    catch { return dateStr; }
  };

  return (
    <div>
      {/* Summary */}
      <div className={styles.summaryRow}>
        <div className={styles.summaryCard}>
          <div className={styles.summaryLabel}>Total ingresos</div>
          <div className={`${styles.summaryValue} ${styles.summaryValueGreen}`}>{fmt(totalFiltered)}</div>
        </div>
        <div className={styles.summaryCard}>
          <div className={styles.summaryLabel}>De reservas</div>
          <div className={`${styles.summaryValue} ${styles.summaryValueBlue}`}>{fmt(totalBookings)}</div>
        </div>
        <div className={styles.summaryCard}>
          <div className={styles.summaryLabel}>Ingresos manuales</div>
          <div className={styles.summaryValue}>{fmt(totalManual)}</div>
        </div>
      </div>

      {/* Toolbar */}
      <div className={styles.toolbar}>
        <div className={styles.toolbarLeft}>
          <CustomSelect
            value={monthFilter}
            onChange={setMonthFilter}
            options={MONTHS}
            placeholder="Todos los meses"
            minWidth="170px"
          />
          <span className={styles.recordCount}>
            {filtered.length} registro{filtered.length !== 1 ? 's' : ''}
          </span>
        </div>
        <div className={styles.toolbarRight}>
          <Button
            variant="primary"
            size="md"
            icon="add"
            onClick={() => { setEditItem(null); setShowModal(true); }}
          >
            Agregar ingreso
          </Button>
        </div>
      </div>

      {/* Desktop table */}
      <div className={styles.tableWrap}>
        {filtered.length === 0 ? (
          <div className={styles.empty}>
            <span className={`material-symbols-rounded ${styles.emptyIcon}`}>payments</span>
            <div style={{ fontWeight: 600 }}>Sin ingresos</div>
            <div style={{ fontSize: 'var(--font-size-sm)' }}>No hay registros para el período seleccionado</div>
          </div>
        ) : (
          <div className={styles.tableScroll}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Concepto</th>
                  <th>Tipo</th>
                  <th>Observación</th>
                  <th>Monto</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(e => (
                  <tr key={e.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{dateLabel(e.date)}</td>
                    <td style={{ fontWeight: 500 }}>{e.concept}</td>
                    <td>
                      <span className={`${styles.typeChip} ${e.type === 'booking' ? styles.typeBooking : styles.typeManual}`}>
                        {e.type === 'booking' ? 'Reserva' : 'Manual'}
                      </span>
                    </td>
                    <td style={{ color: 'var(--color-text-secondary)', fontSize: 12 }}>{e.note || '—'}</td>
                    <td className={styles.amountCell}>{fmt(e.amount)}</td>
                    <td>
                      {!e.readOnly && (
                        <>
                          <button
                            className={styles.actionBtn}
                            onClick={() => { setEditItem(e); setShowModal(true); }}
                            title="Editar"
                          >
                            <span className="material-symbols-rounded" style={{ fontSize: 16 }}>edit</span>
                          </button>
                          <button
                            className={`${styles.actionBtn} ${styles.actionBtnDanger}`}
                            onClick={() => handleDelete(e.id)}
                            title="Eliminar"
                          >
                            <span className="material-symbols-rounded" style={{ fontSize: 16 }}>delete</span>
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Mobile cards */}
      <div className={styles.cardList}>
        {filtered.length === 0 ? (
          <div className={styles.empty}>
            <span className={`material-symbols-rounded ${styles.emptyIcon}`}>payments</span>
            <div style={{ fontWeight: 600 }}>Sin ingresos</div>
          </div>
        ) : filtered.map((e, i) => (
          <div key={e.id} className={styles.card} style={{ animationDelay: `${i * 40}ms` }}>
            <div className={styles.cardHeader}>
              <div>
                <span className={`${styles.typeChip} ${e.type === 'booking' ? styles.typeBooking : styles.typeManual}`}>
                  {e.type === 'booking' ? 'Reserva' : 'Manual'}
                </span>
              </div>
              <div className={styles.cardAmount}>{fmt(e.amount)}</div>
            </div>
            <div className={styles.cardBody}>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>Concepto</span>
                <span className={styles.cardValue}>{e.concept}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>Fecha</span>
                <span className={styles.cardValue}>{dateLabel(e.date)}</span>
              </div>
              {e.note && (
                <div className={styles.cardRow}>
                  <span className={styles.cardLabel}>Nota</span>
                  <span className={styles.cardValue}>{e.note}</span>
                </div>
              )}
            </div>
            {!e.readOnly && (
              <div className={styles.cardFooter}>
                <Button variant="secondary" size="sm" icon="edit"
                  onClick={() => { setEditItem(e); setShowModal(true); }}>
                  Editar
                </Button>
                <Button variant="ghost" size="sm" icon="delete"
                  onClick={() => handleDelete(e.id)}>
                  Eliminar
                </Button>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Modal */}
      {showModal && (
        <IngresoModal
          ingreso={editItem}
          onClose={() => { setShowModal(false); setEditItem(null); }}
          onSave={handleSave}
        />
      )}
    </div>
  );
}
