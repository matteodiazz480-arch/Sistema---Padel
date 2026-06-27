/**
 * finanzasService.js
 * Capa de acceso a datos para ingresos manuales y gastos.
 *
 * Para migrar a Supabase: configurá VITE_DATA_MODE=supabase y completá las
 * funciones supabase_* de abajo.
 */
import { supabase, IS_SUPABASE } from '../lib/supabaseClient';

const KEYS = { ingresos: 'padel_manual_ingresos', gastos: 'padel_gastos' };

const local = {
  get: (k)     => { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch { return []; } },
  set: (k, v)  => localStorage.setItem(k, JSON.stringify(v)),
};

// ── Ingresos ──────────────────────────────────────────────────────────────

export async function getIngresos() {
  if (IS_SUPABASE) {
    const { data, error } = await supabase.from('manual_ingresos').select('*').order('date', { ascending: false });
    if (error) throw error;
    return data;
  }
  return local.get(KEYS.ingresos);
}

export async function createIngreso(item) {
  if (IS_SUPABASE) {
    const { data, error } = await supabase.from('manual_ingresos').insert([item]).select().single();
    if (error) throw error;
    return data;
  }
  const all = [item, ...local.get(KEYS.ingresos)];
  local.set(KEYS.ingresos, all);
  return item;
}

export async function updateIngreso(id, updates) {
  if (IS_SUPABASE) {
    const { data, error } = await supabase.from('manual_ingresos').update(updates).eq('id', id).select().single();
    if (error) throw error;
    return data;
  }
  const all = local.get(KEYS.ingresos).map(i => i.id === id ? { ...i, ...updates } : i);
  local.set(KEYS.ingresos, all);
  return all.find(i => i.id === id);
}

export async function deleteIngreso(id) {
  if (IS_SUPABASE) {
    const { error } = await supabase.from('manual_ingresos').delete().eq('id', id);
    if (error) throw error;
    return;
  }
  local.set(KEYS.ingresos, local.get(KEYS.ingresos).filter(i => i.id !== id));
}

// ── Gastos ────────────────────────────────────────────────────────────────

export async function getGastos() {
  if (IS_SUPABASE) {
    const { data, error } = await supabase.from('gastos').select('*').order('date', { ascending: false });
    if (error) throw error;
    return data;
  }
  return local.get(KEYS.gastos);
}

export async function createGasto(item) {
  if (IS_SUPABASE) {
    const { data, error } = await supabase.from('gastos').insert([item]).select().single();
    if (error) throw error;
    return data;
  }
  const all = [item, ...local.get(KEYS.gastos)];
  local.set(KEYS.gastos, all);
  return item;
}

export async function updateGasto(id, updates) {
  if (IS_SUPABASE) {
    const { data, error } = await supabase.from('gastos').update(updates).eq('id', id).select().single();
    if (error) throw error;
    return data;
  }
  const all = local.get(KEYS.gastos).map(g => g.id === id ? { ...g, ...updates } : g);
  local.set(KEYS.gastos, all);
  return all.find(g => g.id === id);
}

export async function deleteGasto(id) {
  if (IS_SUPABASE) {
    const { error } = await supabase.from('gastos').delete().eq('id', id);
    if (error) throw error;
    return;
  }
  local.set(KEYS.gastos, local.get(KEYS.gastos).filter(g => g.id !== id));
}
