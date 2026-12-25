-- 1) Crée d'abord ton compte sur le site. 2) Mets ton numéro ci-dessous. 3) Run.
create table admins(id uuid primary key references auth.users);
alter table admins enable row level security;
insert into admins select id from auth.users where email = '771234567@clients.maisongaufre.app';

create function est_admin() returns boolean language sql security definer set search_path = public
as $$ select exists(select 1 from admins where id = auth.uid()) $$;

create policy "admin commandes" on commandes for select using (est_admin());
create policy "admin profils" on profils for select using (est_admin());
create policy "admin statut" on commandes for update using (est_admin()) with check (est_admin());
