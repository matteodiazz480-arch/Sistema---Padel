import { createContext, useContext, useState, useEffect, useRef } from 'react';
import { IS_SUPABASE, supabase } from '../lib/supabaseClient';
import { getSettings, getSettingsId, saveSettings, fromDB } from '../services/settingsService';

const DEFAULT_SETTINGS = {
  courtName:           'Padel Club',
  pricePerSlot:        3500,
  depositPercent:      50,
  openingHour:         9,
  closingHour:         22,
  slotDurationMinutes: 90,
  breakBetweenMinutes: 0,
  enabledDays:         [1, 2, 3, 4, 5, 6, 0],
  holidays:            [],
  currency:            'ARS',
  bankAlias:           'PADEL.CLUB',
  bankOwner:           'Club de Pádel S.A.',
  bankCBU:             '0000003100012345678901',
};

const SettingsContext = createContext(null);

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const settingsIdRef = useRef(null); // UUID de la fila en Supabase

  // ── Carga inicial ──────────────────────────────────────────────────────────
  useEffect(() => {
    getSettings(DEFAULT_SETTINGS)
      .then(loaded => setSettings(loaded))
      .catch(() => {
        // Fallback a localStorage si Supabase falla
        try {
          const saved = localStorage.getItem('padel_settings');
          if (saved) setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(saved) });
        } catch { /* usa defaults */ }
      });

    if (IS_SUPABASE) {
      getSettingsId().then(id => { settingsIdRef.current = id; });
    }
  }, []);

  // ── Persistencia localStorage (solo en modo local) ─────────────────────────
  useEffect(() => {
    if (!IS_SUPABASE) {
      localStorage.setItem('padel_settings', JSON.stringify(settings));
    }
  }, [settings]);

  // ── Realtime: otro dispositivo cambió la configuración → actualizar cliente ─
  // No se muestra ninguna notificación. El cliente simplemente ve los cambios.
  useEffect(() => {
    if (!IS_SUPABASE || !supabase) return;
    const channel = supabase
      .channel('padel-settings-rt')
      .on('postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'settings' },
        (payload) => {
          setSettings(prev => ({ ...prev, ...fromDB(payload.new) }));
        }
      )
      .subscribe();
    return () => supabase.removeChannel(channel);
  }, []);

  // ── Actualizar configuración ───────────────────────────────────────────────
  const updateSettings = async (updates) => {
    const newSettings = { ...settings, ...updates };
    setSettings(newSettings); // actualización optimista
    try {
      await saveSettings(newSettings, settingsIdRef.current);
    } catch (err) {
      console.error('[Settings] Error al guardar:', err.message);
    }
  };

  // ── Genera los turnos para una fecha según la configuración actual ──────────
  const generateSlots = (date) => {
    const d         = new Date(date);
    const dayOfWeek = d.getDay();
    if (!settings.enabledDays.includes(dayOfWeek)) return [];

    const isHoliday = settings.holidays.some(h => {
      const hd = new Date(h + 'T00:00:00');
      return hd.getDate()     === d.getDate() &&
             hd.getMonth()    === d.getMonth() &&
             hd.getFullYear() === d.getFullYear();
    });
    if (isHoliday) return [];

    const slots   = [];
    let   current = settings.openingHour * 60;
    const closing = settings.closingHour * 60;
    while (current + settings.slotDurationMinutes <= closing) {
      const h = Math.floor(current / 60).toString().padStart(2, '0');
      const m = (current % 60).toString().padStart(2, '0');
      slots.push(`${h}:${m}`);
      current += settings.slotDurationMinutes + settings.breakBetweenMinutes;
    }
    return slots;
  };

  return (
    <SettingsContext.Provider value={{ settings, updateSettings, generateSlots }}>
      {children}
    </SettingsContext.Provider>
  );
}

export const useSettings = () => {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used within SettingsProvider');
  return ctx;
};
