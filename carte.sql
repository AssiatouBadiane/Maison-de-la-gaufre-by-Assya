alter table produits
  add column type text not null default 'sucre' check (type in ('sucre','sale')),
  add column photo text,
  add column actif boolean not null default true,
  add constraint prix_positif check (prix > 0);
update produits set type = 'sale' where nom like 'Jambon%';
update produits set photo = 'images/' || id || '.jpg';

create sequence produits_id_seq owned by produits.id;
select setval('produits_id_seq', (select max(id) from produits));
alter table produits alter column id set default nextval('produits_id_seq');
grant usage on sequence produits_id_seq to authenticated;

create policy "carte visible" on produits for select using (true);
create policy "admin ajoute" on produits for insert with check (est_admin());
create policy "admin modifie" on produits for update using (est_admin()) with check (est_admin());

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('plats', 'plats', true, 2097152, array['image/jpeg']);
create policy "admin photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'plats' and public.est_admin());

-- Refuse la commande d'un plat masqué
create function verifier_disponible() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from jsonb_array_elements(new.articles) a
    join produits p on p.id = (a->>'id')::int where not p.actif)
  then raise exception 'Un plat de votre panier n''est plus disponible'; end if;
  return new;
end $$;
create trigger avant_commande before insert on commandes for each row execute function verifier_disponible();
