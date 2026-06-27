import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { IS_SUPABASE } from '../lib/supabaseClient';
import * as svc from '../services/finanzasService';

const FinanzasContext = createContext(null);

const generateId = (prefix) =>
  `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;

const loadJSON = (key, fb) => {
  try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : fb; }
  catch { return fb; }
};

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
  const [manualIngresos, setManualIngresos] = useState(() =>
    loadJSON('padel_manual_ingresos', [])
  );
  const [gastos, setGastos] = useState(() =>
    loadJSON('padel_gastos', [])
  );

  // ── Persistencia localStorage ─────────────────────────────────────────────
  useEffect(() => {
    if (!IS_SUPABASE) localStorage.setItem('padel_manual_ingresos', JSON.stringify(manualIngresos));
  }, [manualIngresos]);

  useEffect(() => {
    if (!IS_SUPABASE) localStorage.setItem('padel_gastos', JSON.stringify(gastos));
  }, [gastos]);

  // ── Carga inicial desde Supabase ──────────────────────────────────────────
  useEffect(() => {
    if (!IS_SUPABASE) return;
    svc.getIngresos().then(data => setManualIngresos(data || [])).catch(console.error);
    svc.getGastos().then(data => setGastos(data || [])).catch(console.error);
  }, []);

  // ── Cross-tab sync (solo localStorage mode) ───────────────────────────────
  useEffect(() => {
    if (IS_SUPABASE) return;
    const handler = (e) => {
      if (e.key === 'padel_manual_ingresos' && e.newValue) {
        try { setManualIngresos(JSON.parse(e.newValue)); } catch {}
      }
      if (e.key === 'padel_gastos' && e.newValue) {
        try { setGastos(JSON.parse(e.newValue)); } catch {}
      }
    };
    window.addEventListener('storage', handler);
    return () => window.removeEventListener('storage', handler);
  }, []);

  // ── Ingresos CRUD ─────────────────────────────────────────────────────────
  const addIngreso = useCallback(async (data) => {
    const entry = { id: generateId('ING'), ...data, createdAt: new Date().toISOString() };
    if (IS_SUPABASE) {
      const saved = await svc.createIngreso(entry);
      setManualIngresos(prev => [saved, ...prev]);
      return saved;
    }
    setManualIngresos(prev => [entry, ...prev]);
    return entry;
  }, []);

  const updateIngreso = useCallback(async (id, updates) => {
    if (IS_SUPABASE) await svc.updateIngreso(id, updates);
    setManualIngresos(prev => prev.map(i => i.id === id ? { ...i, ...updates } : i));
  }, []);

  const deleteIngreso = useCallback(async (id) => {
    if (IS_SUPABASE) await svc.deleteIngreso(id);
    setManualIngresos(prev => prev.filter(i => i.id !== id));
  }, []);

  // ── Gastos CRUD ───────────────────────────────────────────────────────────
  const addGasto = useCallback(async (data) => {
    const entry = { id: generateId('GST'), ...data, createdAt: new Date().toISOString() };
    if (IS_SUPABASE) {
      const saved = await svc.createGasto(entry);
      setGastos(prev => [saved, ...prev]);
      return saved;
    }
    setGastos(prev => [entry, ...prev]);
    return entry;
  }, []);

  const updateGasto = useCallback(async (id, updates) => {
    if (IS_SUPABASE) await svc.updateGasto(id, updates);
    setGastos(prev => prev.map(g => g.id === id ? { ...g, ...updates } : g));
  }, []);

  const deleteGasto = useCallback(async (id) => {
    if (IS_SUPABASE) await svc.deleteGasto(id);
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
