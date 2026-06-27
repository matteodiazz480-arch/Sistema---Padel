/**
 * bookingService.js
 * Capa de acceso a datos para reservas, horarios bloqueados y custom slots.
 * Dual-mode: localStorage (VITE_DATA_MODE=local) ↔ Supabase (VITE_DATA_MODE=supabase)
 */
import { supabase, IS_SUPABASE } from '../lib/supabaseClient';

// ─── localStorage keys ─────────────────────────────────────────────────────
const KEYS = {
  bookings:    'padel_bookings',
  locked:      'padel_locked',
  customSlots: 'padel_custom_slots',
};

const loadJSON = (key, fb) => {
  try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : fb; }
  catch { return fb; }
};
const saveJSON = (key, val) => localStorage.setItem(key, JSON.stringify(val));

// ─── Mappers camelCase ↔ snake_case ────────────────────────────────────────
export const fromDB = (b) => ({
  id:            b.id,
  date:          b.date,
  time:          b.time,
  clientName:    b.client_name,
  clientPhone:   b.client_phone,
  paymentMethod: b.payment_method,
  price:         Number(b.price),
  deposit:       Number(b.deposit),
  balance:       Number(b.balance),
  status:        b.status,
  paid:          b.paid,
  paidAt:        b.paid_at,
  createdAt:     b.created_at,
  cancelledAt:   b.cancelled_at,
});

const toDB = (b) => ({
  id:             b.id,
  date:           b.date,
  time:           b.time,
  client_name:    b.clientName,
  client_phone:   b.clientPhone,
  payment_method: b.paymentMethod,
  price:          b.price,
  deposit:        b.deposit,
  balance:        b.balance,
  status:         b.status ?? 'confirmed',
  paid:           b.paid ?? false,
  created_at:     b.createdAt ?? new Date().toISOString(),
});

// ─── Bookings ──────────────────────────────────────────────────────────────

export async function getAllBookings() {
  if (IS_SUPABASE) {
    const { data, error } = await supabase
      .from('bookings')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return (data || []).map(fromDB);
  }
  return loadJSON(KEYS.bookings, []);
}

export async function createBooking(booking) {
  if (IS_SUPABASE) {
    const { data, error } = await supabase
      .from('bookings').insert([toDB(booking)]).select().single();
    if (error) throw error;
    return fromDB(data);
  }
  const all = [...loadJSON(KEYS.bookings, []), booking];
  saveJSON(KEYS.bookings, all);
  return booking;
}

export async function updateBooking(id, updates) {
  if (IS_SUPABASE) {
    // Convierte las keys camelCase que vengan en updates
    const dbUpdates = {};
    if (updates.clientName    !== undefined) dbUpdates.client_name    = updates.clientName;
    if (updates.clientPhone   !== undefined) dbUpdates.client_phone   = updates.clientPhone;
    if (updates.paymentMethod !== undefined) dbUpdates.payment_method = updates.paymentMethod;
    if (updates.status        !== undefined) dbUpdates.status         = updates.status;
    if (updates.paid          !== undefined) dbUpdates.paid           = updates.paid;
    if (updates.paidAt        !== undefined) dbUpdates.paid_at        = updates.paidAt;
    if (updates.cancelledAt   !== undefined) dbUpdates.cancelled_at   = updates.cancelledAt;
    // Pasar campos directos si vienen en snake_case o simples
    Object.entries(updates).forEach(([k, v]) => {
      if (!['clientName','clientPhone','paymentMethod','paidAt','cancelledAt'].includes(k)) {
        dbUpdates[k] = v;
      }
    });

    const { data, error } = await supabase
      .from('bookings').update(dbUpdates).eq('id', id).select().single();
    if (error) throw error;
    return fromDB(data);
  }
  const all = loadJSON(KEYS.bookings, []).map(b => b.id === id ? { ...b, ...updates } : b);
  saveJSON(KEYS.bookings, all);
  return all.find(b => b.id === id);
}

// ─── Locked slots ──────────────────────────────────────────────────────────
// LocalStorage format: { "yyyy-MM-dd|HH:mm": true }
// Supabase format: rows { date, time }

export async function getLockedSlots() {
  if (IS_SUPABASE) {
    const { data, error } = await supabase.from('locked_slots').select('date, time');
    if (error) throw error;
    return Object.fromEntries((data || []).map(r => [`${r.date}|${r.time}`, true]));
  }
  return loadJSON(KEYS.locked, {});
}

export async function lockSlot(date, time) {
  if (IS_SUPABASE) {
    // El trigger trg_booking_conflict ya previene duplicados en DB.
    // El lock es solo orientativo para la UI; si falla no bloqueamos el flujo.
    const { error } = await supabase
      .from('locked_slots')
      .insert({ date, time });
    // 23505 = unique_violation → slot ya bloqueado, ignorar
    if (error && error.code !== '23505') console.warn('[lockSlot]', error.message);
    return;
  }
  const key = `${date}|${time}`;
  saveJSON(KEYS.locked, { ...loadJSON(KEYS.locked, {}), [key]: true });
}

export async function unlockSlot(date, time) {
  const key = `${date}|${time}`;
  if (IS_SUPABASE) {
    await supabase.from('locked_slots').delete().eq('date', date).eq('time', time);
    return;
  }
  const all = loadJSON(KEYS.locked, {});
  delete all[key];
  saveJSON(KEYS.locked, all);
}

// ─── Custom slots ─────────────────────────────────────────────────────────
// LocalStorage format: { "yyyy-MM-dd": { extra: [], removed: [] } }
// Supabase format: rows { date, extra, removed }

export async function getCustomSlots() {
  if (IS_SUPABASE) {
    const { data, error } = await supabase.from('custom_slots').select('date, extra, removed');
    if (error) throw error;
    return Object.fromEntries((data || []).map(r => [r.date, { extra: r.extra, removed: r.removed }]));
  }
  return loadJSON(KEYS.customSlots, {});
}

export async function setCustomSlotsForDate(date, extra, removed) {
  if (IS_SUPABASE) {
    await supabase.from('custom_slots')
      .upsert({ date, extra, removed, updated_at: new Date().toISOString() }, { onConflict: 'date' });
    return;
  }
  const all = { ...loadJSON(KEYS.customSlots, {}), [date]: { extra, removed } };
  saveJSON(KEYS.customSlots, all);
}

export async function deleteCustomSlotsForDate(date) {
  if (IS_SUPABASE) {
    await supabase.from('custom_slots').delete().eq('date', date);
    return;
  }
  const all = loadJSON(KEYS.customSlots, {});
  delete all[date];
  saveJSON(KEYS.customSlots, all);
}
