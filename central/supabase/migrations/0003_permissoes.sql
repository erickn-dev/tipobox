-- O Supabase não libera mais tabela nova sozinho para a API: sem isto dá "permission denied for table sites".
-- Só para quem está logado; quem entra de fato continua decidido pelas policies (private.eh_admin).
grant select on public.admins to authenticated;
grant select, insert, update, delete on public.sites, public.deploys, public.versoes to authenticated;
