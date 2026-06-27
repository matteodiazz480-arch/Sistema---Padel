import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { format } from 'date-fns';

const BookingContext = createContext(null);

const generateId = () => `TRN-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

const loadJSON = (key, fallback) => {
  try {
    const s = localStorage.getItem(key);
    return s ? JSON.parse(s) : fallback;
  } catch { return fallback; }
};

export function BookingProvider({ children }) {
  const [bookings, setBookings] = useState(() => loadJSON('padel_bookings', []));
  const [lockedSlots, setLockedSlots] = useState(() => loadJSON('padel_locked', {}));
  const [customSlots, setCustomSlots] = useState(() => loadJSON('padel_custom_slots', {}));

  // Persist state changes to localStorage
  useEffect(() => { localStorage.setItem('padel_bookings', JSON.stringify(bookings)); }, [bookings]);
  useEffect(() => { localStorage.setItem('padel_locked', JSON.stringify(lockedSlots)); }, [lockedSlots]);
  useEffect(() => { localStorage.setItem('padel_custom_slots', JSON.stringify(customSlots)); }, [customSlots]);

  // Ref keeps a current snapshot of bookings without creating stale closures
  const bookingsRef = useRef(bookings);
  useEffect(() => { bookingsRef.current = bookings; }, [bookings]);

  // ─── Cross-tab sync via storage events ───────────────────────────────
  // The `storage` event fires in every tab EXCEPT the one that made the change.
  // We dispatch the custom notification event OUTSIDE the state updater to avoid
  // React Strict Mode calling updaters twice (which would fire the event twice).
  useEffect(() => {
    const handleStorage = (e) => {
      if (e.key === 'padel_bookings' && e.newValue !== null) {
        try {
          const incoming = JSON.parse(e.newValue);
          // Compute new bookings using ref (always current, no stale closure)
          const prevIds = new Set(bookingsRef.current.map(b => b.id));
          const newOnes = incoming.filter(b => !prevIds.has(b.id) && b.status === 'confirmed');

          // Update state first
          setBookings(incoming);

          // Then dispatch notification events (outside updater → fires exactly once)
          newOnes.forEach(b =>
            window.dispatchEvent(new CustomEvent('padel:new-booking', { detail: b }))
          );
        } catch { /* malformed JSON, ignore */ }
      }

      if (e.key === 'padel_locked' && e.newValue !== null) {
        try { setLockedSlots(JSON.parse(e.newValue)); } catch {}
      }

      if (e.key === 'padel_custom_slots' && e.newValue !== null) {
        try { setCustomSlots(JSON.parse(e.newValue)); } catch {}
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []); // empty deps: registers once on mount, uses ref for current bookings

  // ─── Helpers ─────────────────────────────────────────────────────────
  const dateKey = (date) => format(new Date(date), 'yyyy-MM-dd');
  const slotKey = (date, time) => `${dateKey(date)}|${time}`;

  // customSlots shape: { "yyyy-MM-dd": { extra: string[], removed: string[] } }
  const getSlotsForDate = useCallback((date, defaultSlots) => {
    const dk = dateKey(date);
    const custom = customSlots[dk];
    if (!custom) return defaultSlots;
    const removed = new Set(custom.removed || []);
    const merged = [
      ...defaultSlots.filter(t => !removed.has(t)),
      ...(custom.extra || []),
    ];
    return [...new Set(merged)].sort();
  }, [customSlots]);

  const addExtraSlot = useCallback((date, time) => {
    const dk = dateKey(date);
    setCustomSlots(prev => {
      const cur = prev[dk] || { extra: [], removed: [] };
      const extra = cur.extra.includes(time) ? cur.extra : [...cur.extra, time];
      const removed = cur.removed.filter(t => t !== time);
      return { ...prev, [dk]: { extra, removed } };
    });
  }, []);

  const removeSlotFromDay = useCallback((date, time) => {
    const dk = dateKey(date);
    setCustomSlots(prev => {
      const cur = prev[dk] || { extra: [], removed: [] };
      if (cur.extra.includes(time)) {
        return { ...prev, [dk]: { ...cur, extra: cur.extra.filter(t => t !== time) } };
      }
      const removed = cur.removed.includes(time) ? cur.removed : [...cur.removed, time];
      return { ...prev, [dk]: { ...cur, removed } };
    });
  }, []);

  const resetDaySlots = useCallback((date) => {
    const dk = dateKey(date);
    setCustomSlots(prev => { const n = { ...prev }; delete n[dk]; return n; });
  }, []);

  const getSlotStatus = useCallback((date, time) => {
    const dk = dateKey(date);
    const booking = bookings.find(b => b.date === dk && b.time === time);
    if (booking) {
      if (booking.status === 'confirmed') return 'occupied';
      if (booking.status === 'pending') return 'temp';
    }
    if (lockedSlots[`${dk}|${time}`]) return 'locked';
    return 'available';
  }, [bookings, lockedSlots]);

  const lockSlot = useCallback((date, time) => {
    setLockedSlots(prev => ({ ...prev, [slotKey(date, time)]: true }));
  }, []);

  const unlockSlot = useCallback((date, time) => {
    setLockedSlots(prev => { const n = { ...prev }; delete n[slotKey(date, time)]; return n; });
  }, []);

  const createBooking = useCallback((data) => {
    const booking = { id: generateId(), ...data, status: 'confirmed', createdAt: new Date().toISOString() };
    setBookings(prev => [...prev, booking]);
    setLockedSlots(prev => { const n = { ...prev }; delete n[slotKey(data.date, data.time)]; return n; });
    return booking;
  }, []);

  const cancelBooking = useCallback((id) => {
    setBookings(prev => prev.map(b => b.id === id ? { ...b, status: 'cancelled' } : b));
  }, []);

  const updateBooking = useCallback((id, updates) => {
    setBookings(prev => prev.map(b => b.id === id ? { ...b, ...updates } : b));
  }, []);

  const getBookingsForDate = useCallback((date) => {
    const dk = dateKey(date);
    return bookings.filter(b => b.date === dk && b.status !== 'cancelled');
  }, [bookings]);

  const isDayFull = useCallback((date, slots) => {
    if (!slots?.length) return false;
    return slots.every(time => {
      const st = getSlotStatus(date, time);
      return st === 'occupied' || st === 'locked';
    });
  }, [getSlotStatus]);

  return (
    <BookingContext.Provider value={{
      bookings,
      customSlots,
      getSlotStatus,
      lockSlot,
      unlockSlot,
      createBooking,
      cancelBooking,
      updateBooking,
      getBookingsForDate,
      isDayFull,
      getSlotsForDate,
      addExtraSlot,
      removeSlotFromDay,
      resetDaySlots,
    }}>
      {children}
    </BookingContext.Provider>
  );
}

export const useBooking = () => {
  const ctx = useContext(BookingContext);
  if (!ctx) throw new Error('useBooking must be used within BookingProvider');
  return ctx;
};
