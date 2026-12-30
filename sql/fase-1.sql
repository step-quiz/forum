-- Fòrum de problemes. Base de dades de la fase 1: entrada, problemes i comentaris.
-- S'executa sencer i una sola vegada, al SQL Editor d'un projecte nou de Supabase.
begin;

-- ---------- Taules ----------
-- Una fila per a cada docent registrat. La crea el disparador «crea_persona»
create table public.persones (
  id uuid primary key references auth.users(id) on delete cascade,
  nom text not null check (length(trim(nom)) between 1 and 80),
  nom_triat boolean not null default false,          -- si l'ha escrit la mateixa persona
  rol text not null default 'docent' check (rol in ('admin','docent')),
  actiu boolean not null default true,
  creat timestamptz not null default now()
);

create table public.problemes (
  id bigint generated always as identity primary key,
  titol text not null check (length(trim(titol)) between 1 and 150),
  curs text not null default '' check (curs in ('','1r ESO','2n ESO','3r ESO','4t ESO','1r Batx','2n Batx')),
  tema text not null default '' check (length(tema) <= 60),
  enunciat text not null check (length(trim(enunciat)) between 1 and 8000),
  resposta text not null default '' check (length(resposta) <= 2000),
  resolucio text not null default '' check (length(resolucio) <= 8000),
  autor_id uuid references public.persones(id) on delete set null,
  versio int not null default 1,                     -- puja amb cada edició: evita que dues persones es trepitgin
  comentaris int not null default 0,
  creat timestamptz not null default now(),
  editat timestamptz,
  tocat timestamptz not null default now(),          -- darrer canvi o comentari: ordena la llista
  tret timestamptz                                   -- a la paperera des de quan
);
create index on public.problemes (tocat desc);
create index on public.problemes (autor_id);

create table public.missatges (
  id bigint generated always as identity primary key,
  problema_id bigint not null references public.problemes(id) on delete cascade,
  autor_id uuid references public.persones(id) on delete set null,
  es_ia boolean not null default false,
  text text not null check (length(text) <= 4000),
  creat timestamptz not null default now(),
  editat timestamptz,
  tret timestamptz,                                  -- un comentari tret es queda buit, amb la data
  check (not (es_ia and autor_id is not null)),
  check (tret is not null or length(trim(text)) > 0)
);
create index on public.missatges (problema_id, id);
create index on public.missatges (autor_id);

-- El text dels comentaris trets, per poder-los recuperar. No es veu des de la web
create table public.paperera (
  missatge_id bigint primary key references public.missatges(id) on delete cascade,
  text text not null,
  tret_per uuid references public.persones(id) on delete set null,
  quan timestamptz not null default now()
);

-- ---------- Persones ----------
-- El nom que surt mentre no se'n posa cap: el de Google o, si no n'hi ha, el que diu el correu (marta.puig@… → Marta Puig)
create function public.nom_inicial(dades jsonb, correu text) returns text language sql immutable set search_path = '' as $$
  select left(coalesce(nullif(trim(dades->>'full_name'), ''),
                       nullif(trim(initcap(regexp_replace(split_part(correu, '@', 1), '[._-]+', ' ', 'g'))), ''), 'Docent'), 80) $$;

-- La primera persona registrada és l'administradora; les altres, docents
create function public.crea_persona() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.persones (id, nom, rol) values (new.id, public.nom_inicial(new.raw_user_meta_data, new.email),
    case when exists (select 1 from public.persones) then 'docent' else 'admin' end);
  return new;
end $$;
create trigger crea_persona after insert on auth.users for each row execute function public.crea_persona();
-- Qui ja hi fos registrat abans d'executar això
insert into public.persones (id, nom, rol)
  select id, public.nom_inicial(raw_user_meta_data, email), case when row_number() over (order by created_at, id) = 1 then 'admin' else 'docent' end
  from auth.users;

-- Quan algú entra amb Google per primer cop, agafa el nom que hi té, si no se n'ha posat cap
create function public.nom_de_google() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.persones set nom = left(trim(new.raw_user_meta_data->>'full_name'), 80) where id = new.id and not nom_triat;
  return null;
end $$;
create trigger nom_de_google after update of raw_user_meta_data on auth.users for each row
  when (length(trim(coalesce(new.raw_user_meta_data->>'full_name', ''))) > 0
        and new.raw_user_meta_data->>'full_name' is distinct from old.raw_user_meta_data->>'full_name')
  execute function public.nom_de_google();

create function public.soc_dins() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.persones where id = auth.uid() and actiu) $$;
create function public.soc_admin() returns boolean language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.persones where id = auth.uid() and actiu and rol = 'admin') $$;

create function public.posa_nom(p_nom text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.soc_dins() then raise exception 'Cal entrar' using errcode = '42501'; end if;
  update public.persones set nom = trim(p_nom), nom_triat = true where id = auth.uid();
end $$;

-- Només per a l'administració: la llista amb correus i qui encara no ha entrat mai
create function public.llista_docents()
returns table (id uuid, nom text, correu text, rol text, actiu boolean, darrera_entrada timestamptz)
language sql stable security definer set search_path = '' as $$
  select p.id, p.nom, u.email::text, p.rol, p.actiu, u.last_sign_in_at
  from public.persones p join auth.users u on u.id = p.id
  where public.soc_admin() order by lower(p.nom) $$;

create function public.canvia_docent(p_id uuid, p_rol text, p_actiu boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.soc_admin() then raise exception 'Només ho pot fer l''administració' using errcode = '42501'; end if;
  perform 1 from public.persones where rol = 'admin' for update;
  update public.persones set rol = p_rol, actiu = p_actiu where id = p_id;
  if not exists (select 1 from public.persones where rol = 'admin' and actiu) then
    raise exception 'Hi ha d''haver com a mínim una persona a l''administració' using errcode = '23514';
  end if;
end $$;

-- ---------- Problemes i comentaris ----------
create function public.abans_problema() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.titol, new.curs, new.tema, new.enunciat, new.resposta, new.resolucio)
     is distinct from (old.titol, old.curs, old.tema, old.enunciat, old.resposta, old.resolucio) then
    new.versio := old.versio + 1; new.editat := now(); new.tocat := now();
  end if;
  if (new.tret is null) <> (old.tret is null) then
    new.tret := case when new.tret is null then null else now() end; new.tocat := now();
  end if;
  return new;
end $$;
create trigger abans_problema before update on public.problemes for each row execute function public.abans_problema();

create function public.abans_missatge() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.tret is null and old.tret is null and new.text is distinct from old.text then new.editat := now(); end if;
  return new;
end $$;
create trigger abans_missatge before update on public.missatges for each row execute function public.abans_missatge();

-- Cada comentari nou, tret o recuperat posa al dia el problema: el recompte i l'ordre de la llista
create function public.despres_missatge() returns trigger
language plpgsql security definer set search_path = '' as $$
declare canvi int := case when tg_op = 'INSERT' then 1 when new.tret is null and old.tret is not null then 1
                          when new.tret is not null and old.tret is null then -1 else 0 end;
begin
  if canvi <> 0 then
    update public.problemes set comentaris = comentaris + canvi, tocat = case when canvi > 0 then now() else tocat end
    where id = new.problema_id;
  end if;
  return null;
end $$;
create trigger despres_missatge after insert or update of tret on public.missatges for each row execute function public.despres_missatge();

-- Treure un comentari en deixa la fila, buida: així tothom qui té el problema obert ho rep a l'instant
create function public.treu_missatge(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
declare m public.missatges;
begin
  select * into m from public.missatges where id = p_id for update;
  if not found or m.tret is not null then return; end if;
  if not public.soc_dins() or (m.autor_id is distinct from auth.uid() and not public.soc_admin()) then
    raise exception 'No pots treure aquest comentari' using errcode = '42501';
  end if;
  insert into public.paperera (missatge_id, text, tret_per) values (p_id, m.text, auth.uid())
    on conflict (missatge_id) do update set text = excluded.text, tret_per = excluded.tret_per, quan = now();
  update public.missatges set text = '', tret = now() where id = p_id;
end $$;

create function public.recupera_missatge(p_id bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  with desat as (
    delete from public.paperera p using public.missatges m
    where p.missatge_id = p_id and m.id = p_id and m.tret is not null
      and public.soc_dins() and (p.tret_per = auth.uid() or public.soc_admin())
    returning p.text)
  update public.missatges set text = desat.text, tret = null from desat where id = p_id;
  if not found then raise exception 'No es pot recuperar' using errcode = '42501'; end if;
end $$;

-- ---------- Permisos ----------
-- Tot tancat i, després, només el que cal. Ningú sense sessió no pot llegir res
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
grant all on all tables in schema public to service_role;
grant execute on all functions in schema public to service_role;

alter table public.persones enable row level security;
alter table public.problemes enable row level security;
alter table public.missatges enable row level security;
alter table public.paperera enable row level security;     -- sense cap permís: no s'hi arriba des de la web

grant select on public.persones, public.problemes, public.missatges to authenticated;
grant insert (titol, curs, tema, enunciat, resposta, resolucio, autor_id),
      update (titol, curs, tema, enunciat, resposta, resolucio, tret) on public.problemes to authenticated;
grant insert (problema_id, autor_id, text), update (text) on public.missatges to authenticated;
grant execute on function public.soc_dins(), public.soc_admin(), public.posa_nom(text), public.llista_docents(),
  public.canvia_docent(uuid, text, boolean), public.treu_missatge(bigint), public.recupera_missatge(bigint) to authenticated;

create policy llegir on public.persones for select to authenticated
  using (id = (select auth.uid()) or (select public.soc_dins()));
create policy llegir on public.problemes for select to authenticated using ((select public.soc_dins()));
create policy crear on public.problemes for insert to authenticated
  with check (autor_id = (select auth.uid()) and (select public.soc_dins()));
create policy editar on public.problemes for update to authenticated
  using ((autor_id = (select auth.uid()) and (select public.soc_dins())) or (select public.soc_admin()));
create policy llegir on public.missatges for select to authenticated using ((select public.soc_dins()));
create policy crear on public.missatges for insert to authenticated
  with check (autor_id = (select auth.uid()) and not es_ia and (select public.soc_dins())
              and exists (select 1 from public.problemes p where p.id = problema_id and p.tret is null));
create policy editar on public.missatges for update to authenticated
  using (autor_id = (select auth.uid()) and tret is null and (select public.soc_dins()));

-- Els canvis arriben a l'instant a qui té la pàgina oberta
do $$ begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then create publication supabase_realtime; end if;
end $$;
alter publication supabase_realtime add table public.problemes, public.missatges;

commit;
