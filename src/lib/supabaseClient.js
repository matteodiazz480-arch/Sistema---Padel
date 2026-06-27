import { createClient } from '@supabase/supabase-js';

const supabaseUrl  = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey  = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
  console.warn('[Supabase] Variables de entorno no configuradas. Usando modo local (localStorage).');
}

// El cliente se crea una sola vez — Supabase lo reutiliza internamente.
export const supabase = (supabaseUrl && supabaseKey)
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
      },
      global: {
        headers: { 'x-app-version': '1.0.0' },
      },
    })
  : null;

// true  → Supabase disponible
// false → modo local (localStorage)
export const IS_SUPABASE = import.meta.env.VITE_DATA_MODE === 'supabase' && !!supabase;
