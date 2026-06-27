import { supabase, IS_SUPABASE } from '../lib/supabaseClient';

const LS_KEY = 'padel_settings';
const loadLocal = () => { try { const s = localStorage.getItem(LS_KEY); return s ? JSON.parse(s) : null; } catch { return null; } };

// ── Mappers camelCase ↔ snake_case ─────────────────────────────────────────

export const fromDB = (s) => ({
  courtName:           s.court_name,
  pricePerSlot:        Number(s.price_per_slot),
  depositPercent:      Number(s.deposit_percent),
  openingHour:         Number(s.opening_hour),
  closingHour:         Number(s.closing_hour),
  slotDurationMinutes: Number(s.slot_duration_minutes),
  breakBetweenMinutes: Number(s.break_between_minutes),
  enabledDays:         s.enabled_days || [],
  // Supabase devuelve fechas como strings "YYYY-MM-DD"
  holidays:            (s.holidays || []).map(h => (typeof h === 'string' ? h : String(h)).slice(0, 10)),
  currency:            s.currency,
  bankAlias:           s.bank_alias  || '',
  bankOwner:           s.bank_owner  || '',
  bankCBU:             s.bank_cbu    || '',
});

const toDB = (s) => ({
  court_name:             s.courtName,
  price_per_slot:         s.pricePerSlot,
  deposit_percent:        s.depositPercent,
  opening_hour:           s.openingHour,
  closing_hour:           s.closingHour,
  slot_duration_minutes:  s.slotDurationMinutes,
  break_between_minutes:  s.breakBetweenMinutes,
  enabled_days:           s.enabledDays,
  holidays:               s.holidays,
  currency:               s.currency,
  bank_alias:             s.bankAlias  || null,
  bank_owner:             s.bankOwner  || null,
  bank_cbu:               s.bankCBU    || null,
});

// ── API pública ─────────────────────────────────────────────────────────────

/** Carga la configuración. Devuelve los valores de Supabase o localStorage, con defaults como fallback. */
export async function getSettings(defaults) {
  if (IS_SUPABASE) {
    const { data, error } = await supabase
      .from('settings')
      .select('*')
      .limit(1)
      .maybeSingle();
    if (error) { console.warn('[Settings] No se pudo cargar desde Supabase:', error.message); return defaults; }
    return data ? { ...defaults, ...fromDB(data) } : defaults;
  }
  const saved = loadLocal();
  return saved ? { ...defaults, ...saved } : defaults;
}

/** Obtiene el UUID de la fila de settings en Supabase (para usarlo en updates). */
export async function getSettingsId() {
  if (!IS_SUPABASE) return null;
  const { data } = await supabase.from('settings').select('id').limit(1).maybeSingle();
  return data?.id ?? null;
}

/** Guarda la configuración. En Supabase hace UPDATE sobre la fila existente. */
export async function saveSettings(settings, existingId) {
  if (IS_SUPABASE) {
    if (existingId) {
      const { error } = await supabase
        .from('settings')
        .update(toDB(settings))
        .eq('id', existingId);
      if (error) throw error;
    } else {
      // Primera vez (no hay fila) → insertar
      const { error } = await supabase
        .from('settings')
        .insert([toDB(settings)]);
      if (error) throw error;
    }
    return;
  }
  localStorage.setItem(LS_KEY, JSON.stringify(settings));
}
