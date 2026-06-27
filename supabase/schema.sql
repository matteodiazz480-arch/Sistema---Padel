-- =============================================================================
-- PADEL TURNOS — Schema completo para Supabase
-- Ejecutá este script en: Supabase Dashboard → SQL Editor → New Query
-- =============================================================================

-- ─── Extensiones ─────────────────────────────────────────────────────────────
create extension if not exists "uuid-ossp";

-- =============================================================================
-- TABLAS
-- =============================================================================

-- ─── 1. Configuración del club ────────────────────────────────────────────────
create table if not exists public.settings (
  id                    uuid primary key default uuid_generate_v4(),
  court_name            text not null default 'Padel Club',
  price_per_slot        numeric(10,2) not null default 3500,
  deposit_percent       smallint not null default 50 check (deposit_percent between 1 and 100),
  opening_hour          smallint not null default 9  check (opening_hour between 0 and 23),
  closing_hour          smallint not null default 22 check (closing_hour between 1 and 24),
  slot_duration_minutes smallint not null default 90 check (slot_duration_minutes >= 15),
  break_between_minutes smallint not null default 0  check (break_between_minutes >= 0),
  enabled_days          smallint[] not null default '{0,1,2,3,4,5,6}',
  holidays              date[] not null default '{}',
  currency              text not null default 'ARS',
  bank_alias            text,
  bank_owner            text,
  bank_cbu              text,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now()
);

-- ─── 2. Reservas ──────────────────────────────────────────────────────────────
create table if not exists public.bookings (
  id             text primary key,                       -- TRN-{timestamp}-{rand}
  date           date not null,
  time           text not null,                          -- "HH:MM"
  client_name    text not null check (length(client_name) between 2 and 120),
  client_phone   text not null check (length(client_phone) between 5 and 30),
  payment_method text not null check (payment_method in ('transfer', 'cash')),
  price          numeric(10,2) not null check (price > 0),
  deposit        numeric(10,2) not null check (deposit > 0),
  balance        numeric(10,2) not null check (balance >= 0),
  status         text not null default 'confirmed'
                   check (status in ('confirmed', 'pending', 'cancelled')),
  paid           boolean not null default false,
  paid_at        timestamptz,
  created_at     timestamptz not null default now(),
  cancelled_at   timestamptz
);

-- ─── 3. Horarios bloqueados manualmente ───────────────────────────────────────
create table if not exists public.locked_slots (
  id         uuid primary key default uuid_generate_v4(),
  date       date not null,
  time       text not null,
  created_at timestamptz not null default now(),
  unique (date, time)
);

-- ─── 4. Horarios personalizados por día ───────────────────────────────────────
create table if not exists public.custom_slots (
  id         uuid primary key default uuid_generate_v4(),
  date       date not null unique,
  extra      text[] not null default '{}',
  removed    text[] not null default '{}',
  updated_at timestamptz not null default now()
);

-- ─── 5. Ingresos manuales ─────────────────────────────────────────────────────
create table if not exists public.manual_ingresos (
  id         text primary key,                           -- ING-{timestamp}-{rand}
  concept    text not null check (length(concept) between 1 and 200),
  amount     numeric(10,2) not null check (amount > 0),
  date       date not null,
  note       text check (length(note) <= 500),
  created_at timestamptz not null default now()
);

-- ─── 6. Gastos ────────────────────────────────────────────────────────────────
-- CREATE TYPE no soporta IF NOT EXISTS en Supabase; usamos un bloque DO
do $$ begin
  create type gasto_category as enum (
    'mantenimiento', 'limpieza', 'insumos',
    'reparaciones', 'servicios', 'personal', 'otro'
  );
exception
  when duplicate_object then null;  -- ya existe, ignorar
end $$;

create table if not exists public.gastos (
  id         text primary key,                           -- GST-{timestamp}-{rand}
  category   gasto_category not null,
  concept    text not null check (length(concept) between 1 and 200),
  amount     numeric(10,2) not null check (amount > 0),
  date       date not null,
  note       text check (length(note) <= 500),
  created_at timestamptz not null default now()
);

-- =============================================================================
-- ÍNDICES (rendimiento en búsquedas frecuentes)
-- =============================================================================

create index if not exists idx_bookings_date        on public.bookings (date);
create index if not exists idx_bookings_status      on public.bookings (status);
create index if not exists idx_bookings_date_status on public.bookings (date, status);
create index if not exists idx_bookings_created_at  on public.bookings (created_at desc);

create index if not exists idx_manual_ingresos_date on public.manual_ingresos (date desc);
create index if not exists idx_gastos_date          on public.gastos (date desc);
create index if not exists idx_gastos_category      on public.gastos (category);
create index if not exists idx_locked_slots_date    on public.locked_slots (date);
create index if not exists idx_custom_slots_date    on public.custom_slots (date);

-- =============================================================================
-- TRIGGERS
-- =============================================================================

-- Actualiza updated_at automáticamente en settings
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_settings_updated_at
  before update on public.settings
  for each row execute function public.set_updated_at();

create trigger trg_custom_slots_updated_at
  before update on public.custom_slots
  for each row execute function public.set_updated_at();

-- Valida que no se superponga una reserva activa en la misma fecha+hora
create or replace function public.check_booking_conflict()
returns trigger language plpgsql as $$
begin
  if exists (
    select 1 from public.bookings
    where  date   = new.date
    and    time   = new.time
    and    status = 'confirmed'
    and    id    <> new.id
  ) then
    raise exception 'Ya existe una reserva confirmada para esa fecha y horario.';
  end if;
  return new;
end;
$$;

create trigger trg_booking_conflict
  before insert or update on public.bookings
  for each row execute function public.check_booking_conflict();

-- =============================================================================
-- ROW LEVEL SECURITY (RLS)
-- =============================================================================

-- Habilitá RLS en todas las tablas
alter table public.settings       enable row level security;
alter table public.bookings       enable row level security;
alter table public.locked_slots   enable row level security;
alter table public.custom_slots   enable row level security;
alter table public.manual_ingresos enable row level security;
alter table public.gastos          enable row level security;

-- ─── Políticas de LECTURA pública (cliente puede ver reservas/settings) ────────

-- El cliente necesita leer la configuración para mostrar precios, horarios, etc.
create policy "settings_public_read" on public.settings
  for select using (true);

-- El cliente necesita ver qué horarios están ocupados (sin datos personales sensibles)
-- Nota: en producción usá una función RPC para exponer solo estado del slot
create policy "bookings_public_read" on public.bookings
  for select using (true);

create policy "locked_slots_public_read" on public.locked_slots
  for select using (true);

create policy "custom_slots_public_read" on public.custom_slots
  for select using (true);

-- ─── El cliente puede crear reservas (INSERT) ─────────────────────────────────
create policy "bookings_client_insert" on public.bookings
  for insert with check (
    status = 'confirmed'
    and length(client_name)  between 2 and 120
    and length(client_phone) between 5 and 30
    and payment_method in ('transfer', 'cash')
    and price  > 0
    and deposit > 0
  );

-- ─── Administrador: acceso completo (service_role key) ───────────────────────
-- Usá la service_role key en el backend/funciones server-side para operaciones admin.
-- Con la anon key del frontend solo se aplican las políticas públicas de arriba.

-- Política admin para updates de bookings (marcar pagado, cancelar)
-- En producción: usá Supabase Edge Functions con service_role para esto
create policy "bookings_admin_update" on public.bookings
  for update using (true);  -- Restringir con auth.role() en producción

-- FOR ALL sin WITH CHECK no cubre INSERT en Supabase — agregar siempre ambas
create policy "gastos_all" on public.gastos
  for all using (true) with check (true);

create policy "manual_ingresos_all" on public.manual_ingresos
  for all using (true) with check (true);

create policy "locked_slots_all" on public.locked_slots
  for all using (true) with check (true);

create policy "custom_slots_all" on public.custom_slots
  for all using (true) with check (true);

create policy "settings_admin_all" on public.settings
  for all using (true) with check (true);

-- =============================================================================
-- DATOS INICIALES
-- =============================================================================

-- Configuración por defecto del club (1 sola fila)
insert into public.settings (
  court_name, price_per_slot, deposit_percent,
  opening_hour, closing_hour, slot_duration_minutes,
  enabled_days, currency
) values (
  'Padel Club', 3500, 50,
  9, 22, 90,
  '{0,1,2,3,4,5,6}', 'ARS'
) on conflict do nothing;

-- =============================================================================
-- VISTAS ÚTILES (opcionales)
-- =============================================================================

-- Vista de reservas activas con ingreso calculado
create or replace view public.bookings_active as
select
  id,
  date,
  time,
  client_name,
  client_phone,
  payment_method,
  price,
  deposit,
  balance,
  paid,
  case when paid then price else deposit end as revenue,
  created_at
from public.bookings
where status = 'confirmed';

-- Resumen mensual de ingresos
create or replace view public.monthly_revenue as
select
  to_char(date, 'YYYY-MM') as month,
  sum(case when paid then price else deposit end) as booking_revenue,
  count(*) as booking_count
from public.bookings
where status = 'confirmed'
group by 1
order by 1 desc;

-- =============================================================================
-- REALTIME — Habilitar para las tablas que usan suscripciones en tiempo real
-- =============================================================================
-- Ejecutar si las tablas no están aún en la publicación supabase_realtime
alter publication supabase_realtime add table public.bookings;
alter publication supabase_realtime add table public.locked_slots;
alter publication supabase_realtime add table public.settings;
alter publication supabase_realtime add table public.manual_ingresos;
alter publication supabase_realtime add table public.gastos;
