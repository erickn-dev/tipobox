-- Publicação automática pela API da Hostinger
alter table public.deploys drop constraint if exists deploys_tipo_check;
alter table public.deploys add constraint deploys_tipo_check check (tipo in ('novo-site', 'pacote', 'ssh', 'tema', 'atualizacao', 'hostinger'));
alter table public.sites drop constraint if exists sites_hospedagem_check;
alter table public.sites add constraint sites_hospedagem_check check (hospedagem in ('zip', 'ssh', 'hostinger'));
