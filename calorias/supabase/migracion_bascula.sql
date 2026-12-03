-- Calorías Familia — datos de la báscula en la tabla pesos
alter table public.pesos
  add column if not exists imc numeric,
  add column if not exists grasa_pct numeric,
  add column if not exists grasa_kg numeric,
  add column if not exists masa_magra_kg numeric,
  add column if not exists musculo_kg numeric,
  add column if not exists musculo_esq_kg numeric,
  add column if not exists agua_pct numeric,
  add column if not exists grasa_visceral numeric,
  add column if not exists hueso_kg numeric,
  add column if not exists proteina_pct numeric,
  add column if not exists metabolismo_kcal numeric,
  add column if not exists edad_metabolica numeric;
