import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';

const FinanzasContext = createContext(null);

const generateId = (prefix) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;

const loadJSON = (key, fallback) => {
  try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : fallback; }
  catch { return fallback; }
};

// ─── Categorías de gastos ──────────────────────────────────────────────────
export const GASTO_CATEGORIES = [
  { value: 'mantenimiento', label: 'Mantenimiento' },
  { value: 'limpieza',      label: 'Limpieza'      },
  { value: 'insumos',       label: 'Insumos'       },
  { value: 'reparaciones',  label: 'Reparaciones'  },
  { value: 'servicios',     label: 'Servicios'     },
  { value: 'personal',      label: 'Personal'      },
  { value: 'otro',          label: 'Otro'          },
];

export function FinanzasProvider({ children }) {
  // Ingresos manuales (los de reservas se derivan en el context consumidor)
  const [manualIngresos, setManualIngresos] = useState(() =>
    loadJSON('padel_manual_ingresos', [])
  );
  const [gastos, setGastos] = useState(() =>
    loadJSON('padel_gastos', [])
  );

  useEffect(() => {
    localStorage.setItem('padel_manual_ingresos', JSON.stringify(manualIngresos));
  }, [manualIngresos]);

  useEffect(() => {
    localStorage.setItem('padel_gastos', JSON.stringify(gastos));
  }, [gastos]);

  // ── Cross-tab sync ─────────────────────────────────────────────────────
  const manualIngresosRef = useRef(manualIngresos);
  const gastosRef = useRef(gastos);
  useEffect(() => { manualIngresosRef.current = manualIngresos; }, [manualIngresos]);
  useEffect(() => { gastosRef.current = gastos; }, [gastos]);

  useEffect(() => {
    const handler = (e) => {
      if (e.key === 'padel_manual_ingresos' && e.newValue !== null) {
        try { setManualIngresos(JSON.parse(e.newValue)); } catch {}
      }
      if (e.key === 'padel_gastos' && e.newValue !== null) {
        try { setGastos(JSON.parse(e.newValue)); } catch {}
      }
    };
    window.addEventListener('storage', handler);
    return () => window.removeEventListener('storage', handler);
  }, []);

  // ── Ingresos manuales CRUD ─────────────────────────────────────────────
  const addIngreso = useCallback((data) => {
    const entry = { id: generateId('ING'), ...data, createdAt: new Date().toISOString() };
    setManualIngresos(prev => [entry, ...prev]);
    return entry;
  }, []);

  const updateIngreso = useCallback((id, updates) => {
    setManualIngresos(prev => prev.map(i => i.id === id ? { ...i, ...updates } : i));
  }, []);

  const deleteIngreso = useCallback((id) => {
    setManualIngresos(prev => prev.filter(i => i.id !== id));
  }, []);

  // ── Gastos CRUD ────────────────────────────────────────────────────────
  const addGasto = useCallback((data) => {
    const entry = { id: generateId('GST'), ...data, createdAt: new Date().toISOString() };
    setGastos(prev => [entry, ...prev]);
    return entry;
  }, []);

  const updateGasto = useCallback((id, updates) => {
    setGastos(prev => prev.map(g => g.id === id ? { ...g, ...updates } : g));
  }, []);

  const deleteGasto = useCallback((id) => {
    setGastos(prev => prev.filter(g => g.id !== id));
  }, []);

  return (
    <FinanzasContext.Provider value={{
      manualIngresos,
      gastos,
      addIngreso,
      updateIngreso,
      deleteIngreso,
      addGasto,
      updateGasto,
      deleteGasto,
    }}>
      {children}
    </FinanzasContext.Provider>
  );
}

export const useFinanzas = () => {
  const ctx = useContext(FinanzasContext);
  if (!ctx) throw new Error('useFinanzas must be used within FinanzasProvider');
  return ctx;
};
