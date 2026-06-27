import { supabase, IS_SUPABASE } from '../lib/supabaseClient';

const local = {
  get: (k)    => { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch { return []; } },
  set: (k, v) => localStorage.setItem(k, JSON.stringify(v)),
};
const KEYS = { ingresos: 'padel_manual_ingresos', gastos: 'padel_gastos' };

// ── Mappers camelCase ↔ snake_case ─────────────────────────────────────────

const toDBIngreso = (i) => ({
  id:         i.id,
  concept:    i.concept,
  amount:     Number(i.amount),
  date:       i.date,
  note:       i.note || null,
  created_at: i.createdAt || new Date().toISOString(),
});

const fromDBIngreso = (i) => ({
  id:        i.id,
  concept:   i.concept,
  amount:    Number(i.amount),
  date:      i.date,
  note:      i.note || '',
  createdAt: i.created_at,
});

const toDBGasto = (g) => ({
  id:         g.id,
  category:   g.category,
  concept:    g.concept,
  amount:     Number(g.amount),
  date:       g.date,
  note:       g.note || null,
  created_at: g.createdAt || new Date().toISOString(),
});

const fromDBGasto = (g) => ({
  id:        g.id,
  category:  g.category,
  concept:   g.concept,
  amount:    Number(g.amount),
  date:      g.date,
  note:      g.note || '',
  createdAt: g.created_at,
});

// ── Ingresos manuales ──────────────────────────────────────────────────────

export async function getIngresos() {
  if (IS_SUPABASE) {
    const { data, error } = await supabase
      .from('manual_ingresos')
      .select('*')
      .order('date', { ascending: false });
    if (error) throw error;
    return (data || []).map(fromDBIngreso);
  }
  return local.get(KEYS.ingresos);
}

export async function createIngreso(item) {
  if (IS_SUPABASE) {
    const { data, error } = await supabase
      .from('manual_ingresos')
      .insert([toDBIngreso(item)])
      .select()
      .single();
    if (error) throw error;
    return fromDBIngreso(data);
  }
  const all = [item, ...local.get(KEYS.ingresos)];
  local.set(KEYS.ingresos, all);
  return item;
}

export async function updateIngreso(id, updates) {
  if (IS_SUPABASE) {
    const dbUpdates = {};
    if (updates.concept !== undefined) dbUpdates.concept = updates.concept;
    if (updates.amount  !== undefined) dbUpdates.amount  = Number(updates.amount);
    if (updates.date    !== undefined) dbUpdates.date    = updates.date;
    if (updates.note    !== undefined) dbUpdates.note    = updates.note || null;

    const { data, error } = await supabase
      .from('manual_ingresos')
      .update(dbUpdates)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return fromDBIngreso(data);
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
    const { data, error } = await supabase
      .from('gastos')
      .select('*')
      .order('date', { ascending: false });
    if (error) throw error;
    return (data || []).map(fromDBGasto);
  }
  return local.get(KEYS.gastos);
}

export async function createGasto(item) {
  if (IS_SUPABASE) {
    const { data, error } = await supabase
      .from('gastos')
      .insert([toDBGasto(item)])
      .select()
      .single();
    if (error) throw error;
    return fromDBGasto(data);
  }
  const all = [item, ...local.get(KEYS.gastos)];
  local.set(KEYS.gastos, all);
  return item;
}

export async function updateGasto(id, updates) {
  if (IS_SUPABASE) {
    const dbUpdates = {};
    if (updates.category !== undefined) dbUpdates.category = updates.category;
    if (updates.concept  !== undefined) dbUpdates.concept  = updates.concept;
    if (updates.amount   !== undefined) dbUpdates.amount   = Number(updates.amount);
    if (updates.date     !== undefined) dbUpdates.date     = updates.date;
    if (updates.note     !== undefined) dbUpdates.note     = updates.note || null;

    const { data, error } = await supabase
      .from('gastos')
      .update(dbUpdates)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return fromDBGasto(data);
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
