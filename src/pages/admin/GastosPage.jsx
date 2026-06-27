import { useState, useMemo } from 'react';
import { format, parseISO, startOfMonth, endOfMonth, isWithinInterval } from 'date-fns';
import { es } from 'date-fns/locale';
import { useFinanzas, GASTO_CATEGORIES } from '../../contexts/FinanzasContext';
import { useToast } from '../../components/ui/Toast';
import { useSound } from '../../contexts/SoundContext';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import CustomSelect from '../../components/ui/CustomSelect';
import { validateGasto, sanitizeGasto } from '../../utils/validation';
import styles from './GastosPage.module.css';

const fmt = (n) =>
  new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n);

function getLast12Months() {
  const months = [{ value: 'all', label: 'Todos los meses' }];
  const now = new Date();
  for (let i = 0; i < 12; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const raw = format(d, 'MMMM yyyy', { locale: es });
    months.push({ value: format(d, 'yyyy-MM'), label: raw.charAt(0).toUpperCase() + raw.slice(1) });
  }
  return months;
}

function GastoModal({ gasto, onClose, onSave }) {
  const today = format(new Date(), 'yyyy-MM-dd');
  const [form, setForm] = useState({
    category: gasto?.category || 'mantenimiento',
    concept:  gasto?.concept  || '',
    amount:   gasto?.amount   || '',
    date:     gasto?.date     || today,
    note:     gasto?.note     || '',
  });

  const [error, setError] = useState('');
  const set = (k, v) => { setForm(prev => ({ ...prev, [k]: v })); setError(''); };

  const handleSave = () => {
    const payload = { ...form, amount: Number(form.amount) };
    const err = validateGasto(payload);
    if (err) { setError(err); return; }
    onSave(sanitizeGasto(payload));
  };

  return (
    <Modal
      isOpen
      title={gasto ? 'Editar gasto' : 'Nuevo gasto'}
      subtitle="Registro de egreso"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" size="md" onClick={onClose}>Cancelar</Button>
          <Button variant="danger" size="md" icon="save" onClick={handleSave}>
            {gasto ? 'Guardar cambios' : 'Registrar gasto'}
          </Button>
        </>
      }
    >
      <div className={styles.formField}>
        <label className={styles.formLabel}>Categoría *</label>
        <select
          className={styles.formInput}
          value={form.category}
          onChange={e => set('category', e.target.value)}
        >
          {GASTO_CATEGORIES.map(c => (
            <option key={c.value} value={c.value}>{c.label}</option>
          ))}
        </select>
      </div>
      <div className={styles.formField}>
        <label className={styles.formLabel}>Concepto *</label>
        <input
          className={styles.formInput}
          placeholder="Ej: Reparación red cancha 1, productos de limpieza…"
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

export default function GastosPage() {
  const { gastos, addGasto, updateGasto, deleteGasto } = useFinanzas();
  const { addToast } = useToast();
  const { play } = useSound();

  const [monthFilter, setMonthFilter] = useState('all');
  const [catFilter, setCatFilter]     = useState('all');
  const [showModal, setShowModal]     = useState(false);
  const [editItem, setEditItem]       = useState(null);

  const MONTHS = useMemo(getLast12Months, []);

  const filtered = useMemo(() => {
    let list = [...gastos].sort((a, b) => b.date.localeCompare(a.date));
    if (catFilter !== 'all') list = list.filter(g => g.category === catFilter);
    if (monthFilter !== 'all') {
      try {
        const [y, m] = monthFilter.split('-').map(Number);
        const start = startOfMonth(new Date(y, m - 1));
        const end   = endOfMonth(new Date(y, m - 1));
        list = list.filter(g => {
          try { return isWithinInterval(parseISO(g.date), { start, end }); } catch { return false; }
        });
      } catch { /* skip */ }
    }
    return list;
  }, [gastos, monthFilter, catFilter]);

  // Resumen por categoría
  const byCat = useMemo(() => {
    const map = {};
    filtered.forEach(g => { map[g.category] = (map[g.category] || 0) + g.amount; });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [filtered]);

  const totalFiltered = filtered.reduce((a, g) => a + (g.amount || 0), 0);
  const totalAll      = gastos.reduce((a, g) => a + (g.amount || 0), 0);

  const handleSave = async (form) => {
    try {
      if (editItem) {
        await updateGasto(editItem.id, form);
        play('confirm');
        addToast({ message: 'Gasto actualizado', type: 'success' });
      } else {
        await addGasto(form);
        play('success');
        addToast({ message: 'Gasto registrado', type: 'info' });
      }
      setShowModal(false);
      setEditItem(null);
    } catch (err) {
      console.error('[Gastos] Error al guardar:', err);
      addToast({ message: 'Error al guardar. Intentá de nuevo.', type: 'error' });
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('¿Eliminar este gasto?')) return;
    try {
      await deleteGasto(id);
      play('error');
      addToast({ message: 'Gasto eliminado', type: 'info' });
    } catch (err) {
      console.error('[Gastos] Error al eliminar:', err);
      addToast({ message: 'Error al eliminar. Intentá de nuevo.', type: 'error' });
    }
  };

  const catLabel = (val) => GASTO_CATEGORIES.find(c => c.value === val)?.label || val;
  const dateLabel = (s) => { try { return format(parseISO(s), "d MMM yyyy", { locale: es }); } catch { return s; } };

  return (
    <div>
      {/* Summary */}
      <div className={styles.summaryRow}>
        <div className={styles.summaryCard}>
          <div className={styles.summaryLabel}>Total gastos (filtro)</div>
          <div className={`${styles.summaryValue} ${styles.summaryValueRed}`}>{fmt(totalFiltered)}</div>
        </div>
        <div className={styles.summaryCard}>
          <div className={styles.summaryLabel}>Total histórico</div>
          <div className={styles.summaryValue}>{fmt(totalAll)}</div>
        </div>
        <div className={styles.summaryCard}>
          <div className={styles.summaryLabel}>Mayor categoría</div>
          <div className={styles.summaryValue} style={{ fontSize: 'var(--font-size-lg)' }}>
            {byCat[0] ? catLabel(byCat[0][0]) : '—'}
          </div>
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
          <CustomSelect
            value={catFilter}
            onChange={setCatFilter}
            options={[
              { value: 'all', label: 'Todas las categorías' },
              ...GASTO_CATEGORIES,
            ]}
            placeholder="Categoría"
            minWidth="170px"
          />
          <span className={styles.recordCount}>
            {filtered.length} registro{filtered.length !== 1 ? 's' : ''}
          </span>
        </div>
        <div className={styles.toolbarRight}>
          <Button
            variant="danger"
            size="md"
            icon="add"
            onClick={() => { setEditItem(null); setShowModal(true); }}
          >
            Registrar gasto
          </Button>
        </div>
      </div>

      {/* Desktop table */}
      <div className={styles.tableWrap}>
        {filtered.length === 0 ? (
          <div className={styles.empty}>
            <span className={`material-symbols-rounded ${styles.emptyIcon}`}>receipt_long</span>
            <div style={{ fontWeight: 600 }}>Sin gastos registrados</div>
            <div style={{ fontSize: 'var(--font-size-sm)' }}>
              {gastos.length === 0 ? 'Registrá tu primer gasto con el botón superior' : 'No hay resultados para los filtros seleccionados'}
            </div>
          </div>
        ) : (
          <div className={styles.tableScroll}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Fecha</th>
                  <th>Categoría</th>
                  <th>Concepto</th>
                  <th>Observación</th>
                  <th>Monto</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(g => (
                  <tr key={g.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{dateLabel(g.date)}</td>
                    <td><span className={styles.catChip}>{catLabel(g.category)}</span></td>
                    <td style={{ fontWeight: 500 }}>{g.concept}</td>
                    <td style={{ color: 'var(--color-text-secondary)', fontSize: 12 }}>{g.note || '—'}</td>
                    <td className={styles.amountCell}>{fmt(g.amount)}</td>
                    <td>
                      <button
                        className={styles.actionBtn}
                        onClick={() => { setEditItem(g); setShowModal(true); }}
                        title="Editar"
                      >
                        <span className="material-symbols-rounded" style={{ fontSize: 16 }}>edit</span>
                      </button>
                      <button
                        className={`${styles.actionBtn} ${styles.actionBtnDanger}`}
                        onClick={() => handleDelete(g.id)}
                        title="Eliminar"
                      >
                        <span className="material-symbols-rounded" style={{ fontSize: 16 }}>delete</span>
                      </button>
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
            <span className={`material-symbols-rounded ${styles.emptyIcon}`}>receipt_long</span>
            <div style={{ fontWeight: 600 }}>Sin gastos</div>
          </div>
        ) : filtered.map((g, i) => (
          <div key={g.id} className={styles.card} style={{ animationDelay: `${i * 40}ms` }}>
            <div className={styles.cardHeader}>
              <span className={styles.catChip}>{catLabel(g.category)}</span>
              <div className={styles.cardAmount}>{fmt(g.amount)}</div>
            </div>
            <div className={styles.cardBody}>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>Concepto</span>
                <span className={styles.cardValue}>{g.concept}</span>
              </div>
              <div className={styles.cardRow}>
                <span className={styles.cardLabel}>Fecha</span>
                <span className={styles.cardValue}>{dateLabel(g.date)}</span>
              </div>
              {g.note && (
                <div className={styles.cardRow}>
                  <span className={styles.cardLabel}>Nota</span>
                  <span className={styles.cardValue}>{g.note}</span>
                </div>
              )}
            </div>
            <div className={styles.cardFooter}>
              <Button variant="secondary" size="sm" icon="edit"
                onClick={() => { setEditItem(g); setShowModal(true); }}>Editar</Button>
              <Button variant="ghost" size="sm" icon="delete"
                onClick={() => handleDelete(g.id)}>Eliminar</Button>
            </div>
          </div>
        ))}
      </div>

      {showModal && (
        <GastoModal
          gasto={editItem}
          onClose={() => { setShowModal(false); setEditItem(null); }}
          onSave={handleSave}
        />
      )}
    </div>
  );
}
