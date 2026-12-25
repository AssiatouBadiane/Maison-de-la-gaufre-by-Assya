create table profils(id uuid primary key references auth.users on delete cascade, nom text, tel text);
create table produits(id int primary key, nom text, prix int not null);
create table commandes(
  id bigint generated always as identity primary key,
  client uuid not null references auth.users,
  articles jsonb not null, adresse text not null, date_livraison date not null,
  total int not null, statut text not null default 'en_attente', cree timestamptz default now());

insert into produits select i, n, p from unnest(
  array['Chantilly','Chocolat','Chocolat chantilly','Jambon fromage','Banane chocolat','Banane chantilly','Chantilly','Chocolat','Chocolat chantilly','Jambon fromage','Jambon fromage'],
  array[1500,1500,2000,2000,2000,2000,1500,1500,2000,2000,2000]) with ordinality t(n,p,i);

alter table profils enable row level security;
alter table produits enable row level security;
alter table commandes enable row level security;
create policy "mon profil" on profils for select using (id = auth.uid());
create policy "mes commandes" on commandes for select using (client = auth.uid());

create function nouveau_client() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profils values (new.id, new.raw_user_meta_data->>'nom', new.raw_user_meta_data->>'tel');
  return new;
end $$;
create trigger apres_inscription after insert on auth.users for each row execute function nouveau_client();

-- Le prix est calculé ici : le client ne peut pas le modifier
create function commander(articles jsonb, adresse text, jour date) returns bigint
language plpgsql security definer set search_path = public as $$
declare somme int; num bigint;
begin
  if auth.uid() is null then raise exception 'Connectez-vous'; end if;
  if jour <= current_date or trim(adresse) = '' then raise exception 'Adresse ou date invalide'; end if;
  if exists (select 1 from jsonb_array_elements(articles) a
    where coalesce((a->>'q')::int,0) not between 1 and 50
       or not exists (select 1 from produits p where p.id = (a->>'id')::int))
  then raise exception 'Article invalide'; end if;
  select sum(p.prix * (a->>'q')::int) into somme
    from jsonb_array_elements(articles) a join produits p on p.id = (a->>'id')::int;
  if somme is null then raise exception 'Panier vide'; end if;
  insert into commandes(client, articles, adresse, date_livraison, total)
    values (auth.uid(), articles, adresse, jour, somme) returning id into num;
  return num;
end $$;
