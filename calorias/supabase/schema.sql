-- =====================================================
-- Calorías Familia — tablas y seguridad
-- Pegar completo en Supabase > SQL Editor > Run
-- =====================================================

create table if not exists public.perfiles (
  id          uuid primary key default gen_random_uuid(),
  owner       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nombre      text not null,
  sexo        text not null default 'h' check (sexo in ('h','m')),
  edad        int  not null default 35,
  estatura_cm numeric not null default 170,
  peso_kg     numeric not null default 75,
  actividad   numeric not null default 1.375,
  objetivo    text not null default 'mantener' check (objetivo in ('bajar','mantener','subir')),
  meta_kcal   int,
  meta_prot   int,
  meta_carb   int,
  meta_grasa  int,
  color       text default '#5b5bd6',
  created_at  timestamptz not null default now()
);

create table if not exists public.comidas (
  id           uuid primary key default gen_random_uuid(),
  owner        uuid not null default auth.uid() references auth.users(id) on delete cascade,
  perfil_id    uuid not null references public.perfiles(id) on delete cascade,
  fecha        date not null,
  hora         timestamptz not null default now(),
  tipo         text not null default 'comida',
  nombre       text not null,
  porcion_g    numeric default 0,
  kcal         numeric not null default 0,
  proteina     numeric not null default 0,
  carbos       numeric not null default 0,
  grasa        numeric not null default 0,
  ingredientes jsonb default '[]'::jsonb,
  foto         text,
  nota         text,
  favorito     boolean not null default false,
  created_at   timestamptz not null default now()
);
create index if not exists comidas_perfil_fecha on public.comidas (perfil_id, fecha);

create table if not exists public.pesos (
  id         uuid primary key default gen_random_uuid(),
  owner      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  perfil_id  uuid not null references public.perfiles(id) on delete cascade,
  fecha      date not null,
  peso_kg    numeric not null,
  created_at timestamptz not null default now(),
  unique (perfil_id, fecha)
);

-- Seguridad: cada cuenta solo ve y toca lo suyo
alter table public.perfiles enable row level security;
alter table public.comidas  enable row level security;
alter table public.pesos    enable row level security;

drop policy if exists "dueno perfiles" on public.perfiles;
create policy "dueno perfiles" on public.perfiles for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));

drop policy if exists "dueno comidas" on public.comidas;
create policy "dueno comidas" on public.comidas for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));

drop policy if exists "dueno pesos" on public.pesos;
create policy "dueno pesos" on public.pesos for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
