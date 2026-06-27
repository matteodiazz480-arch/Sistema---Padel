import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { format } from 'date-fns';
import { IS_SUPABASE, supabase } from '../lib/supabaseClient';
import { fromDB } from '../services/bookingService';
import * as svc from '../services/bookingService';

const BookingContext = createContext(null);

const generateId = () => `TRN-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;

// localStorage helpers (fallback cuando IS_SUPABASE=false)
const loadJSON = (key, fb) => {
  try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : fb; }
  catch { return fb; }
};

export function BookingProvider({ children }) {
  const [bookings,    setBookings]    = useState(() => loadJSON('padel_bookings', []));
  const [lockedSlots, setLockedSlots] = useState(() => loadJSON('padel_locked', {}));
  const [customSlots, setCustomSlots] = useState(() => loadJSON('padel_custom_slots', {}));
  const [ready,       setReady]       = useState(!IS_SUPABASE); // true inmediatamente en local mode

  // ── Persistencia localStorage (solo en local mode) ────────────────────────
  useEffect(() => {
    if (!IS_SUPABASE) localStorage.setItem('padel_bookings',    JSON.stringify(bookings));
  }, [bookings]);
  useEffect(() => {
    if (!IS_SUPABASE) localStorage.setItem('padel_locked',      JSON.stringify(lockedSlots));
  }, [lockedSlots]);
  useEffect(() => {
    if (!IS_SUPABASE) localStorage.setItem('padel_custom_slots', JSON.stringify(customSlots));
  }, [customSlots]);

  // ── Carga inicial desde Supabase ──────────────────────────────────────────
  useEffect(() => {
    if (!IS_SUPABASE) return;
    Promise.all([
      svc.getAllBookings(),
      svc.getLockedSlots(),
      svc.getCustomSlots(),
    ]).then(([b, l, c]) => {
      setBookings(b);
      setLockedSlots(l);
      setCustomSlots(c);
      setReady(true);
    }).catch(console.error);
  }, []);

  // ── Real-time Supabase: recibe cambios de otros tabs/dispositivos ─────────
  const bookingsRef = useRef(bookings);
  useEffect(() => { bookingsRef.current = bookings; }, [bookings]);

  useEffect(() => {
    if (!IS_SUPABASE || !supabase) {
      // Modo local: sync entre tabs por storage event
      const handleStorage = (e) => {
        if (e.key === 'padel_bookings' && e.newValue !== null) {
          try {
            const incoming = JSON.parse(e.newValue);
            setBookings(prev => {
              const prevIds = new Set(prev.map(b => b.id));
              incoming
                .filter(b => !prevIds.has(b.id) && b.status === 'confirmed')
                .forEach(b => window.dispatchEvent(new CustomEvent('padel:new-booking', { detail: b })));
              return incoming;
            });
          } catch {}
        }
        if (e.key === 'padel_locked'       && e.newValue) { try { setLockedSlots(JSON.parse(e.newValue)); } catch {} }
        if (e.key === 'padel_custom_slots' && e.newValue) { try { setCustomSlots(JSON.parse(e.newValue)); } catch {} }
      };
      window.addEventListener('storage', handleStorage);
      return () => window.removeEventListener('storage', handleStorage);
    }

    // ── Modo Supabase: real-time + polling como respaldo ──────────────────────
    let rtWorking = false; // se activa cuando real-time confirma conexión

    const applyNewBookings = (incoming) => {
      setBookings(prev => {
        const prevIds = new Set(prev.map(b => b.id));
        const newOnes = incoming.filter(b => !prevIds.has(b.id) && b.status === 'confirmed');
        newOnes.forEach(b =>
          window.dispatchEvent(new CustomEvent('padel:new-booking', { detail: b }))
        );
        if (!newOnes.length) return prev;
        return [...prev, ...newOnes];
      });
    };

    // 1. Suscripción Realtime (requiere habilitar en Supabase Dashboard → Replication)
    const channel = supabase
      .channel('padel-bookings-rt')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'bookings' }, (payload) => {
        rtWorking = true;
        const booking = fromDB(payload.new);
        setBookings(prev => {
          if (prev.find(b => b.id === booking.id)) return prev;
          window.dispatchEvent(new CustomEvent('padel:new-booking', { detail: booking }));
          return [...prev, booking];
        });
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'bookings' }, (payload) => {
        rtWorking = true;
        const booking = fromDB(payload.new);
        setBookings(prev => prev.map(b => b.id === booking.id ? booking : b));
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'bookings' }, (payload) => {
        setBookings(prev => prev.filter(b => b.id !== payload.old.id));
      })
      .subscribe((status, err) => {
        if (status === 'SUBSCRIBED') {
          console.log('[RT] Tiempo real conectado ✓');
          rtWorking = true;
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn('[RT] Error de conexión:', status, err?.message);
        }
      });

    // 2. Polling cada 20 segundos como respaldo confiable
    // Garantiza actualizaciones aunque Realtime falle o no esté habilitado.
    const poll = setInterval(async () => {
      try {
        const fresh = await svc.getAllBookings();
        applyNewBookings(fresh);
        // Sincroniza el estado completo con lo que hay en DB
        setBookings(prev => {
          const prevIds = new Set(prev.map(b => b.id));
          const allIds  = new Set(fresh.map(b => b.id));
          // Agrega nuevas + actualiza existentes + respeta cancelaciones
          return fresh.map(b => {
            const existing = prev.find(p => p.id === b.id);
            return existing ? { ...existing, ...b } : b;
          });
        });
      } catch { /* falló el poll, ignorar */ }
    }, 20_000);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(poll);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Helpers de fecha ──────────────────────────────────────────────────────
  const dateKey = (date) => format(new Date(date), 'yyyy-MM-dd');

  // ── Custom slots ──────────────────────────────────────────────────────────
  const getSlotsForDate = useCallback((date, defaultSlots) => {
    const dk     = dateKey(date);
    const custom = customSlots[dk];
    if (!custom) return defaultSlots;
    const removed = new Set(custom.removed || []);
    const merged  = [...defaultSlots.filter(t => !removed.has(t)), ...(custom.extra || [])];
    return [...new Set(merged)].sort();
  }, [customSlots]);

  const addExtraSlot = useCallback(async (date, time) => {
    const dk  = dateKey(date);
    const cur = customSlots[dk] || { extra: [], removed: [] };
    const extra   = cur.extra.includes(time) ? cur.extra : [...cur.extra, time];
    const removed = cur.removed.filter(t => t !== time);
    if (IS_SUPABASE) await svc.setCustomSlotsForDate(dk, extra, removed);
    setCustomSlots(prev => ({ ...prev, [dk]: { extra, removed } }));
  }, [customSlots]);

  const removeSlotFromDay = useCallback(async (date, time) => {
    const dk  = dateKey(date);
    const cur = customSlots[dk] || { extra: [], removed: [] };
    const extra   = cur.extra.filter(t => t !== time);
    const removed = cur.extra.includes(time) ? cur.removed : [...new Set([...cur.removed, time])];
    if (IS_SUPABASE) await svc.setCustomSlotsForDate(dk, extra, removed);
    setCustomSlots(prev => ({ ...prev, [dk]: { extra, removed } }));
  }, [customSlots]);

  const resetDaySlots = useCallback(async (date) => {
    const dk = dateKey(date);
    if (IS_SUPABASE) await svc.deleteCustomSlotsForDate(dk);
    setCustomSlots(prev => { const n = { ...prev }; delete n[dk]; return n; });
  }, []);

  // ── Slot status ───────────────────────────────────────────────────────────
  const getSlotStatus = useCallback((date, time) => {
    const dk      = dateKey(date);
    const key     = `${dk}|${time}`;
    const booking = bookings.find(b => b.date === dk && b.time === time);
    if (booking) {
      if (booking.status === 'confirmed') return 'occupied';
      if (booking.status === 'pending')   return 'temp';
    }
    if (lockedSlots[key]) return 'locked';
    return 'available';
  }, [bookings, lockedSlots]);

  // ── Locked slots ──────────────────────────────────────────────────────────
  const lockSlot = useCallback(async (date, time) => {
    const dk  = dateKey(date);
    const key = `${dk}|${time}`;
    if (IS_SUPABASE) await svc.lockSlot(dk, time);
    setLockedSlots(prev => ({ ...prev, [key]: true }));
  }, []);

  const unlockSlot = useCallback(async (date, time) => {
    const dk  = dateKey(date);
    const key = `${dk}|${time}`;
    if (IS_SUPABASE) await svc.unlockSlot(dk, time);
    setLockedSlots(prev => { const n = { ...prev }; delete n[key]; return n; });
  }, []);

  // ── Bookings CRUD ─────────────────────────────────────────────────────────
  const createBooking = useCallback(async (data) => {
    const booking = { id: generateId(), ...data, status: 'confirmed', createdAt: new Date().toISOString() };
    if (IS_SUPABASE) {
      const saved = await svc.createBooking(booking);
      setBookings(prev => [...prev, saved]);
      const dk  = dateKey(data.date);
      const key = `${dk}|${data.time}`;
      setLockedSlots(prev => { const n = { ...prev }; delete n[key]; return n; });
      return saved;
    }
    setBookings(prev => [...prev, booking]);
    setLockedSlots(prev => { const n = { ...prev }; delete n[`${data.date}|${data.time}`]; return n; });
    return booking;
  }, []);

  const cancelBooking = useCallback(async (id) => {
    const updates = { status: 'cancelled', cancelledAt: new Date().toISOString() };
    if (IS_SUPABASE) await svc.updateBooking(id, updates);
    setBookings(prev => prev.map(b => b.id === id ? { ...b, ...updates } : b));
  }, []);

  const updateBooking = useCallback(async (id, updates) => {
    if (IS_SUPABASE) await svc.updateBooking(id, updates);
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
      ready,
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
