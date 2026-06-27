/**
 * bookingService.js
 * Capa de acceso a datos para reservas.
 *
 * Actualmente usa localStorage. Para migrar a Supabase:
 *   1. Configurá VITE_DATA_MODE=supabase en .env
 *   2. Completá las funciones supabase_* de abajo.
 *   3. Los contextos no necesitan cambios.
 */
import { supabase, IS_SUPABASE } from '../lib/supabaseClient';

const KEY = 'padel_bookings';

// ─── localStorage helpers ──────────────────────────────────────────────────
const local = {
  getAll: ()     => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } },
  save:   (data) => localStorage.setItem(KEY, JSON.stringify(data)),
};

// ─── API pública ───────────────────────────────────────────────────────────

export async function getAllBookings() {
  if (IS_SUPABASE) {
    const { data, error } = await supabase
      .from('bookings')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return data;
  }
  return local.getAll();
}

export async function createBooking(booking) {
  if (IS_SUPABASE) {
    const { data, error } = await supabase
      .from('bookings')
      .insert([booking])
      .select()
      .single();
    if (error) throw error;
    return data;
  }
  const all = local.getAll();
  local.save([...all, booking]);
  return booking;
}

export async function updateBooking(id, updates) {
  if (IS_SUPABASE) {
    const { data, error } = await supabase
      .from('bookings')
      .update(updates)
      .eq('id', id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }
  const all = local.getAll().map(b => b.id === id ? { ...b, ...updates } : b);
  local.save(all);
  return all.find(b => b.id === id);
}

export async function cancelBooking(id) {
  return updateBooking(id, { status: 'cancelled', cancelledAt: new Date().toISOString() });
}
