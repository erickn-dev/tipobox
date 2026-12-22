-- Tabelas da central do TipoBox (Supabase do Erick).
-- Rode no SQL Editor do Supabase (ou com a CLI). Segredos (chaves SSH, chave de assinatura, tokens) NÃO vão para cá.

create table if not exists public.admins (
  email text primary key
);

-- Função de checagem fica num schema que a API não expõe (não vira /rest/v1/rpc).
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

create or replace function private.eh_admin() returns boolean
language sql stable security definer set search_path = '' as $
  select exists (select 1 from public.admins where email = lower(auth.jwt() ->> 'email'));
$;
revoke all on function private.eh_admin() from public, anon;
grant execute on function private.eh_admin() to authenticated;

create table if not exists public.sites (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9][a-z0-9-]{1,40}$'),
  nome text not null,
  dominio text,
  versao_tipobox text,
  hospedagem text not null default 'zip' check (hospedagem in ('zip', 'ssh')),
  ssh_host text,
  ssh_porta int default 65002,
  ssh_usuario text,
  notas text,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);

create table if not exists public.deploys (
  id uuid primary key default gen_random_uuid(),
  site_id uuid not null references public.sites(id) on delete cascade,
  tipo text not null check (tipo in ('novo-site', 'pacote', 'ssh', 'tema', 'atualizacao')),
  status text not null default 'ok' check (status in ('rodando', 'ok', 'erro')),
  versao text,
  log text,
  criado_por text,
  criado_em timestamptz not null default now()
);

create table if not exists public.versoes (
  versao text primary key,
  changelog text not null default '',
  publicada_em timestamptz
);

alter table public.admins enable row level security;
alter table public.sites enable row level security;
alter table public.deploys enable row level security;
alter table public.versoes enable row level security;

create policy "admins leem a si mesmos" on public.admins for select using (email = lower(auth.jwt() ->> 'email'));
create policy "admin total" on public.sites for all to authenticated using (private.eh_admin()) with check (private.eh_admin());
create policy "admin total" on public.deploys for all to authenticated using (private.eh_admin()) with check (private.eh_admin());
create policy "admin total" on public.versoes for all to authenticated using (private.eh_admin()) with check (private.eh_admin());

-- Quem pode usar a central:
insert into public.admins (email) values ('voce@exemplo.com') on conflict do nothing;
