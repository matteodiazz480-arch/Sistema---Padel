import { useMemo } from 'react';
import { format, addDays, parseISO, startOfDay, startOfMonth, endOfMonth, isWithinInterval, subMonths } from 'date-fns';
import { es } from 'date-fns/locale';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, Legend,
} from 'recharts';
import { useBooking } from '../../contexts/BookingContext';
import { useFinanzas } from '../../contexts/FinanzasContext';
import Badge from '../../components/ui/Badge';
import styles from './DashboardPage.module.css';

const fmt = (n) =>
  new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 }).format(n);

const bookingRevenue = (b) => b.paid ? (b.price || 0) : (b.deposit || 0);

const TOOLTIP_STYLE = {
  background: '#ffffff',
  border: '1px solid #e5e5ea',
  borderRadius: 10,
  fontSize: 12,
  boxShadow: '0 4px 16px rgba(0,0,0,0.10)',
};

export default function DashboardPage() {
  const { bookings }               = useBooking();
  const { manualIngresos, gastos } = useFinanzas();

  const now      = new Date();
  const todayStr = format(startOfDay(now), 'yyyy-MM-dd');
  const monthStart = startOfMonth(now);
  const monthEnd   = endOfMonth(now);

  // ── Base activa ──────────────────────────────────────────────────────────
  const active = useMemo(
    () => bookings.filter(b => b.status !== 'cancelled'),
    [bookings]
  );

  const todayBookings = useMemo(
    () => active.filter(b => b.date === todayStr),
    [active, todayStr]
  );

  const monthBookings = useMemo(
    () => active.filter(b => {
      try { return isWithinInterval(parseISO(b.date), { start: monthStart, end: monthEnd }); }
      catch { return false; }
    }),
    [active, monthStart, monthEnd]
  );

  // ── Ingresos y gastos del mes ────────────────────────────────────────────
  const monthIngresoBookings = monthBookings.reduce((a, b) => a + bookingRevenue(b), 0);
  const monthIngresoManual   = useMemo(() =>
    manualIngresos
      .filter(i => {
        try { return isWithinInterval(parseISO(i.date), { start: monthStart, end: monthEnd }); }
        catch { return false; }
      })
      .reduce((a, i) => a + (i.amount || 0), 0),
    [manualIngresos, monthStart, monthEnd]
  );
  const monthIngreso = monthIngresoBookings + monthIngresoManual;

  const monthGastos = useMemo(() =>
    gastos
      .filter(g => {
        try { return isWithinInterval(parseISO(g.date), { start: monthStart, end: monthEnd }); }
        catch { return false; }
      })
      .reduce((a, g) => a + (g.amount || 0), 0),
    [gastos, monthStart, monthEnd]
  );

  const gananciaNet = monthIngreso - monthGastos;

  // ── GRÁFICO: Ingresos y gastos por mes (últimos 6 meses) ─────────────────
  // Datos reales porque agrupamos por mes sobre TODOS los registros.
  const monthlyData = useMemo(() => {
    return Array.from({ length: 6 }, (_, i) => {
      const refDate  = subMonths(now, 5 - i);
      const mStart   = startOfMonth(refDate);
      const mEnd     = endOfMonth(refDate);
      const monthKey = format(refDate, 'yyyy-MM');

      const ingBookings = active
        .filter(b => b.date.startsWith(monthKey))
        .reduce((a, b) => a + bookingRevenue(b), 0);

      const ingManual = manualIngresos
        .filter(x => x.date.startsWith(monthKey))
        .reduce((a, x) => a + (x.amount || 0), 0);

      const gastosMes = gastos
        .filter(g => g.date.startsWith(monthKey))
        .reduce((a, g) => a + (g.amount || 0), 0);

      return {
        mes:      format(refDate, 'MMM', { locale: es }),
        label:    format(refDate, 'MMMM yyyy', { locale: es }),
        ingresos: ingBookings + ingManual,
        gastos:   gastosMes,
        neto:     ingBookings + ingManual - gastosMes,
      };
    });
  }, [active, manualIngresos, gastos]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Próximas reservas (mañana + 7 días, excluye hoy que ya se muestra arriba) ──
  const upcomingBookings = useMemo(() => {
    const tomorrow = addDays(startOfDay(now), 1);
    const limit    = addDays(startOfDay(now), 8);
    return active
      .filter(b => {
        try {
          const d = parseISO(b.date);
          return isWithinInterval(startOfDay(d), { start: tomorrow, end: limit });
        } catch { return false; }
      })
      .sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  }, [active]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Últimos gastos ────────────────────────────────────────────────────────
  const recentGastos = useMemo(() =>
    [...gastos].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5),
    [gastos]
  );

  // ── Stat cards ────────────────────────────────────────────────────────────
  const statCards = [
    {
      label: 'Turnos hoy',
      value: todayBookings.length,
      icon: 'today',
      color: '#0071e3',
      bg: 'rgba(0,113,227,0.1)',
      sub: `${active.filter(b => b.date === todayStr && b.paid).length} pagados`,
    },
    {
      label: 'Ingresos mes',
      value: fmt(monthIngreso),
      icon: 'payments',
      color: '#30d158',
      bg: 'rgba(48,209,88,0.1)',
      sub: `${monthBookings.length} reservas`,
      small: true,
    },
    {
      label: 'Gastos mes',
      value: fmt(monthGastos),
      icon: 'receipt_long',
      color: '#ff3b30',
      bg: 'rgba(255,59,48,0.1)',
      sub: `${gastos.filter(g => g.date.startsWith(format(now, 'yyyy-MM'))).length} registros`,
      small: true,
    },
    {
      label: 'Ganancia neta',
      value: fmt(gananciaNet),
      icon: 'trending_up',
      color: gananciaNet >= 0 ? '#5856d6' : '#ff9f0a',
      bg: gananciaNet >= 0 ? 'rgba(88,86,214,0.1)' : 'rgba(255,159,10,0.1)',
      sub: format(now, 'MMMM yyyy', { locale: es }),
      small: true,
    },
  ];

  const hasChartData = monthlyData.some(d => d.ingresos > 0 || d.gastos > 0);

  return (
    <div className={styles.page}>

      {/* ── Stat Cards ── */}
      <div className={styles.statGrid}>
        {statCards.map((s, i) => (
          <div key={i} className={styles.statCard} style={{ animationDelay: `${i * 50}ms` }}>
            <div className={styles.statTop}>
              <div className={styles.statIconWrap} style={{ background: s.bg, color: s.color }}>
                <span className="material-symbols-rounded filled" style={{ fontSize: 20 }}>{s.icon}</span>
              </div>
              <div className={styles.statSub}>{s.sub}</div>
            </div>
            <div className={`${styles.statValue} ${s.small ? styles.statValueSm : ''}`}>
              {s.value}
            </div>
            <div className={styles.statLabel}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* ── EL único gráfico: Ingresos vs Gastos por mes ── */}
      <div className={styles.chartCard}>
        <div className={styles.chartHeader}>
          <div>
            <div className={styles.chartTitle}>Ingresos y gastos por mes</div>
            <div className={styles.chartSub}>
              {hasChartData
                ? 'Comparación de los últimos 6 meses'
                : 'Sin datos registrados aún — las reservas y gastos aparecerán aquí'}
            </div>
          </div>
          {hasChartData && (
            <div className={styles.chartHeaderRight}>
              <span className={styles.chartLegendDot} style={{ background: '#30d158' }} />
              <span className={styles.chartLegendText}>Ingresos</span>
              <span className={styles.chartLegendDot} style={{ background: '#ff3b30', marginLeft: 8 }} />
              <span className={styles.chartLegendText}>Gastos</span>
            </div>
          )}
        </div>
        <div className={styles.chartBodyWrap}>
          {!hasChartData ? (
            <div className={styles.chartEmpty}>
              <span className="material-symbols-rounded" style={{ fontSize: 44, opacity: 0.15 }}>bar_chart</span>
              <span>El gráfico se completará a medida que registres reservas y gastos</span>
            </div>
          ) : (
            <ResponsiveContainer width="99%" height={260} debounce={60}>
              <BarChart
                data={monthlyData}
                margin={{ left: 4, right: 16, top: 12, bottom: 0 }}
                barCategoryGap="30%"
                barGap={3}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" vertical={false} />
                <XAxis
                  dataKey="mes"
                  tick={{ fontSize: 11, fill: '#6e6e73', fontWeight: 600 }}
                  axisLine={false}
                  tickLine={false}
                  tickMargin={8}
                  interval={0}
                />
                <YAxis
                  tick={{ fontSize: 10, fill: '#aeaeb2' }}
                  axisLine={false}
                  tickLine={false}
                  width={56}
                  tickFormatter={(v) => v >= 1000 ? `$${(v/1000).toFixed(0)}k` : `$${v}`}
                />
                <Tooltip
                  contentStyle={TOOLTIP_STYLE}
                  cursor={{ fill: 'rgba(0,0,0,0.04)', radius: 4 }}
                  formatter={(v, name) => [fmt(v), name === 'ingresos' ? 'Ingresos' : 'Gastos']}
                  labelFormatter={(_, payload) => {
                    const label = payload?.[0]?.payload?.label;
                    return label ? label.charAt(0).toUpperCase() + label.slice(1) : '';
                  }}
                />
                <Bar
                  dataKey="ingresos"
                  name="ingresos"
                  fill="#30d158"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={32}
                  isAnimationActive={false}
                />
                <Bar
                  dataKey="gastos"
                  name="gastos"
                  fill="#ff3b30"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={32}
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* ── Información útil: Hoy + Próximas + Últimos gastos ── */}
      <div className={styles.bottomGrid}>

        {/* Turnos de hoy */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <div>
              <div className={styles.sectionTitle}>Turnos de hoy</div>
              <div className={styles.sectionSub} style={{ textTransform: 'capitalize' }}>
                {format(now, "EEEE d 'de' MMMM", { locale: es })}
              </div>
            </div>
            <Badge label={String(todayBookings.length)} variant={todayBookings.length > 0 ? 'primary' : 'default'} />
          </div>
          {todayBookings.length === 0 ? (
            <div className={styles.emptySection}>
              <span className="material-symbols-rounded" style={{ fontSize: 32, opacity: 0.2 }}>event_available</span>
              <span>Sin reservas para hoy</span>
            </div>
          ) : (
            <div className={styles.bookingList}>
              {[...todayBookings].sort((a, b) => a.time.localeCompare(b.time)).map((b, i) => (
                <BookingRow key={b.id} booking={b} delay={i * 40} />
              ))}
            </div>
          )}
        </div>

        {/* Próximas reservas */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <div>
              <div className={styles.sectionTitle}>Próximas reservas</div>
              <div className={styles.sectionSub}>Próximos 7 días</div>
            </div>
            <Badge label={String(upcomingBookings.length)} variant={upcomingBookings.length > 0 ? 'primary' : 'default'} />
          </div>
          {upcomingBookings.length === 0 ? (
            <div className={styles.emptySection}>
              <span className="material-symbols-rounded" style={{ fontSize: 32, opacity: 0.2 }}>event_note</span>
              <span>Sin reservas próximas</span>
            </div>
          ) : (
            <div className={styles.bookingList}>
              {upcomingBookings.slice(0, 6).map((b, i) => (
                <BookingRow key={b.id} booking={b} delay={i * 40} showDate />
              ))}
            </div>
          )}
        </div>

        {/* Últimos gastos */}
        <div className={styles.section}>
          <div className={styles.sectionHeader}>
            <div>
              <div className={styles.sectionTitle}>Últimos gastos</div>
              <div className={styles.sectionSub}>Registros recientes</div>
            </div>
            <Badge label={String(gastos.length)} variant={gastos.length > 0 ? 'default' : 'default'} />
          </div>
          {recentGastos.length === 0 ? (
            <div className={styles.emptySection}>
              <span className="material-symbols-rounded" style={{ fontSize: 32, opacity: 0.2 }}>receipt_long</span>
              <span>Sin gastos registrados</span>
            </div>
          ) : (
            <div className={styles.bookingList}>
              {recentGastos.map((g, i) => (
                <GastoRow key={g.id} gasto={g} delay={i * 40} />
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

function BookingRow({ booking: b, delay, showDate }) {
  const dateLabel = (() => {
    try { return format(parseISO(b.date), "d MMM", { locale: es }); } catch { return b.date; }
  })();
  return (
    <div className={styles.bookingItem} style={{ animationDelay: `${delay}ms` }}>
      <div className={styles.bookingTimeWrap}>
        <div className={styles.bookingTime}>{b.time}</div>
        {showDate && <div className={styles.bookingDate} style={{ textTransform: 'capitalize' }}>{dateLabel}</div>}
      </div>
      <div className={styles.bookingInfo}>
        <div className={styles.bookingName}>{b.clientName}</div>
        <div className={styles.bookingPhone}>{b.clientPhone}</div>
      </div>
      <div className={styles.bookingRight}>
        <div className={styles.bookingAmount} style={{ color: 'var(--color-success)' }}>
          {fmt(bookingRevenue(b))}
        </div>
        {b.paid && <Badge label="Pagado" variant="confirmed" showIcon />}
      </div>
    </div>
  );
}

function GastoRow({ gasto: g, delay }) {
  const dateLabel = (() => {
    try { return format(parseISO(g.date), "d MMM", { locale: es }); } catch { return g.date; }
  })();
  return (
    <div className={styles.bookingItem} style={{ animationDelay: `${delay}ms` }}>
      <div className={styles.bookingTimeWrap}>
        <div className={styles.bookingDate} style={{ textTransform: 'capitalize', fontSize: 12, fontWeight: 600, color: 'var(--color-text-secondary)' }}>
          {dateLabel}
        </div>
      </div>
      <div className={styles.bookingInfo}>
        <div className={styles.bookingName}>{g.concept}</div>
        <div className={styles.bookingPhone} style={{ textTransform: 'capitalize' }}>{g.category}</div>
      </div>
      <div className={styles.bookingRight}>
        <div className={styles.bookingAmount} style={{ color: 'var(--color-danger)' }}>
          {fmt(g.amount)}
        </div>
      </div>
    </div>
  );
}
