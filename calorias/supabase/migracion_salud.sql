-- =====================================================
-- Calorías Familia — Salud: sueño, actividad, ejercicio del reloj, ECG y estudios
-- =====================================================

create table if not exists public.salud (
  id         uuid primary key default gen_random_uuid(),
  owner      uuid not null default auth.uid() references auth.users(id) on delete cascade,
  perfil_id  uuid not null references public.perfiles(id) on delete cascade,
  fecha      date not null,
  tipo       text not null check (tipo in ('sueno','actividad','ejercicio','ecg','estudio')),
  datos      jsonb not null default '{}'::jsonb,
  resumen    text,
  archivo    text,            -- ruta del PDF/imagen original en el bucket "estudios"
  created_at timestamptz not null default now()
);
create index if not exists salud_perfil_fecha on public.salud (perfil_id, tipo, fecha);
create index if not exists salud_owner on public.salud (owner);

alter table public.salud enable row level security;
drop policy if exists "dueno salud" on public.salud;
create policy "dueno salud" on public.salud for all to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));

-- Bucket privado para los PDF de ECG y estudios (cada cuenta en su carpeta)
insert into storage.buckets (id, name, public, file_size_limit)
values ('estudios', 'estudios', false, 20971520)
on conflict (id) do nothing;

drop policy if exists "estudios leer" on storage.objects;
create policy "estudios leer" on storage.objects for select to authenticated
  using (bucket_id = 'estudios' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "estudios subir" on storage.objects;
create policy "estudios subir" on storage.objects for insert to authenticated
  with check (bucket_id = 'estudios' and (storage.foldername(name))[1] = (select auth.uid())::text);
drop policy if exists "estudios borrar" on storage.objects;
create policy "estudios borrar" on storage.objects for delete to authenticated
  using (bucket_id = 'estudios' and (storage.foldername(name))[1] = (select auth.uid())::text);
