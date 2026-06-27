import { createContext, useContext, useState, useEffect } from 'react';

const DEFAULT_SETTINGS = {
  courtName: 'Padel Club',
  pricePerSlot: 3500,
  depositPercent: 50,
  openingHour: 9,
  closingHour: 22,
  slotDurationMinutes: 90,
  breakBetweenMinutes: 0,
  enabledDays: [1, 2, 3, 4, 5, 6, 0], // 0=domingo
  holidays: [],
  currency: 'ARS',
  bankAlias: 'PADEL.CLUB',
  bankOwner: 'Club de Pádel S.A.',
  bankCBU: '0000003100012345678901',
};

const SettingsContext = createContext(null);

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(() => {
    try {
      const saved = localStorage.getItem('padel_settings');
      return saved ? { ...DEFAULT_SETTINGS, ...JSON.parse(saved) } : DEFAULT_SETTINGS;
    } catch {
      return DEFAULT_SETTINGS;
    }
  });

  useEffect(() => {
    localStorage.setItem('padel_settings', JSON.stringify(settings));
  }, [settings]);

  const updateSettings = (updates) => {
    setSettings(prev => ({ ...prev, ...updates }));
  };

  const generateSlots = (date) => {
    const slots = [];
    const d = new Date(date);
    const dayOfWeek = d.getDay();

    if (!settings.enabledDays.includes(dayOfWeek)) return [];

    const isHoliday = settings.holidays.some(h => {
      const hd = new Date(h);
      return hd.getDate() === d.getDate() &&
             hd.getMonth() === d.getMonth() &&
             hd.getFullYear() === d.getFullYear();
    });
    if (isHoliday) return [];

    let current = settings.openingHour * 60;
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
