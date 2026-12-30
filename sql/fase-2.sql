-- Fòrum de problemes. Base de dades de la fase 2: la IA («Cunyat») i les novetats de cadascú.
-- S'executa sencer i una sola vegada, al SQL Editor, amb fase-1.sql ja executat.
begin;

-- ---------- Taules ----------
-- Una sola fila: l'interruptor de la IA i quan ha mirat el fòrum per darrer cop
create table public.ia (
  unica boolean primary key default true check (unica),
  encesa boolean not null default true,
  darrera_passada timestamptz
);
insert into public.ia default values;

-- Cada cop que la IA llegeix un problema se n'apunta què ha vist. La IA només pot contestar a una lectura d'aquestes:
-- no tria on escriu, ni pot contestar dues vegades el mateix
create table public.lectures_ia (
  id uuid primary key default gen_random_uuid(),
  problema_id bigint not null references public.problemes(id) on delete cascade,
  vistos text[] not null,                            -- l'enunciat i els comentaris que hi havia (peces_ia)
  persones uuid[] not null,                          -- qui és «Persona 1», «Persona 2»…
  quan timestamptz not null default now(),
  tancada timestamptz,
  ha_parlat boolean,
  motiu text
);
create index on public.lectures_ia (problema_id, tancada);

-- Quan va obrir cadascú cada problema per darrer cop, per marcar-li les novetats
create table public.visites (
  persona_id uuid references public.persones(id) on delete cascade,
  problema_id bigint references public.problemes(id) on delete cascade,
  vist timestamptz not null default now(),
  primary key (persona_id, problema_id)
);
create index on public.visites (problema_id);

-- ---------- Els noms no surten d'aquí ----------
-- «Marta Puig» → «Marta», però «M. Carme Puig» → «M. Carme», com a la barra del fòrum
create function public.nom_curt(nom text) returns text language sql immutable set search_path = '' as
$$ select (regexp_match(nom, '^\S{3,}|^\S+ \S+|^.+'))[1] $$;

-- Els noms de la gent del fòrum passen a ser «Persona 1»…, i els correus, «[correu]». De cadascú es busquen el nom que es veu al
-- fòrum, el de Google i el que diu el correu, sencers i curts. Un sobrenom o un cognom sol no els pot reconèixer. En un enunciat només es canvien els noms
-- sencers: «En Pere té 3 pomes» no parla de cap docent
create function public.amaga_noms(p_text text, p_persones uuid[], p_curts boolean) returns text
language plpgsql stable set search_path = '' as $$
declare r record; v text := regexp_replace(p_text, '[[:alnum:]._%+-]+@[[:alnum:]-]+(\.[[:alnum:]-]+)+', '[correu]', 'g');
begin
  for r in select x.nom, min(array_position(p_persones, p.id)) as num from public.persones p join auth.users u on u.id = p.id,
        lateral (values (p.nom), (public.nom_inicial(u.raw_user_meta_data, u.email)), (public.nom_inicial('{}', u.email))) s(sencer),
        lateral (select s.sencer union select public.nom_curt(s.sencer) where p_curts) x(nom)
      where p.id = any (p_persones) and length(x.nom) >= 3 and (p_curts or x.nom ~ '\s')
      group by x.nom order by length(x.nom) desc, num loop
    v := regexp_replace(v, '(?<![[:alnum:]])' || regexp_replace(r.nom, '([^[:alnum:][:space:]])', '\\\1', 'g') || '(?![[:alnum:]])', 'Persona ' || r.num, 'gi');
  end loop;
  return v;
end $$;

-- El camí invers, amb el que ha escrit la IA. Si dues persones es diuen igual, amb el nom sencer
create function public.torna_noms(p_text text, p_persones uuid[]) returns text
language plpgsql stable set search_path = '' as $$
declare v text := p_text; i int; v_nom text;
begin
  for i in reverse coalesce(array_length(p_persones, 1), 0)..1 loop
    select case when exists (select 1 from public.persones q where q.id <> p.id and lower(public.nom_curt(q.nom)) = lower(public.nom_curt(p.nom)))
                then p.nom else public.nom_curt(p.nom) end into v_nom from public.persones p where p.id = p_persones[i];
    v := replace(v, 'Persona ' || i, coalesce(v_nom, 'algú'));
  end loop;
  return v;
end $$;

-- ---------- Què ha de mirar la IA ----------
-- El que han escrit les persones, peça per peça. Un problema queda pendent quan hi ha alguna peça que la IA no havia vist:
-- un comentari nou o editat, o un canvi a l'enunciat. Treure'n un no la desperta, ni el que escriu ella mateixa
create function public.peces_ia(p_problema bigint) returns text[] language sql stable set search_path = '' as $$
  select array_agg(x.peca) from (
    select 'p:' || md5(concat_ws(chr(31), titol, enunciat, resposta, resolucio)) from public.problemes where id = p_problema
    union all
    select 'm:' || id || ':' || md5(text) from public.missatges where problema_id = p_problema and not es_ia and tret is null) x(peca) $$;

create function public.pendents_ia(p_maxim int default 10) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r record; v_lectura uuid; v_problemes jsonb := '[]'; v_comentaris jsonb;
  v_persones uuid[] := (select coalesce(array_agg(id order by creat, id), '{}') from public.persones);
begin
  if not (select encesa from public.ia) then return jsonb_build_object('encesa', false, 'problemes', v_problemes); end if;
  with velles as (delete from public.lectures_ia where tancada is null and quan < now() - interval '1 day')
  update public.ia set darrera_passada = now() where unica;
  for r in
    select p.*, x.peces, x.vistos, exists (select 1 from public.missatges m where m.problema_id = p.id and not m.es_ia and m.tret is null
        and m.text ~* '@cunyat\y' and 'm:' || m.id || ':' || md5(m.text) <> all (x.vistos)) as esment
    from public.problemes p, lateral (select public.peces_ia(p.id) as peces, coalesce((select l.vistos from public.lectures_ia l
        where l.problema_id = p.id and l.tancada is not null order by l.tancada desc limit 1), '{}') as vistos) x
    where p.tret is null and not x.peces <@ x.vistos
    order by esment desc, p.tocat limit least(greatest(p_maxim, 1), 20)
  loop
    insert into public.lectures_ia (problema_id, vistos, persones) values (r.id, r.peces, v_persones) returning id into v_lectura;
    select coalesce(jsonb_agg(jsonb_build_object(
        'qui', case when m.es_ia then 'Tu' else coalesce('Persona ' || array_position(v_persones, m.autor_id), 'Algú') end,
        'nou', not m.es_ia and 'm:' || m.id || ':' || md5(m.text) <> all (r.vistos),
        'text', public.amaga_noms(m.text, v_persones, true)) order by m.id), '[]')
      into v_comentaris
      from (select * from public.missatges where problema_id = r.id and tret is null order by id desc limit 80) m;
    v_problemes := v_problemes || jsonb_build_object('lectura', v_lectura, 'primer_cop', r.vistos = '{}', 'et_criden', r.esment,
      'autoria', coalesce('Persona ' || array_position(v_persones, r.autor_id), 'Algú'),
      'titol', public.amaga_noms(r.titol, v_persones, false), 'curs', r.curs, 'tema', r.tema,
      'enunciat', public.amaga_noms(r.enunciat, v_persones, false), 'resposta', public.amaga_noms(r.resposta, v_persones, false),
      'resolucio', public.amaga_noms(r.resolucio, v_persones, false), 'comentaris', v_comentaris);
  end loop;
  return jsonb_build_object('encesa', true, 'problemes', v_problemes);
end $$;

-- Tanca una lectura: publica el comentari o, amb el text buit, apunta que la IA ha preferit callar.
-- El que retorna és per a la IA: sempre diu què ha passat
create function public.respon_ia(p_lectura uuid, p_text text, p_motiu text) returns text
language plpgsql security definer set search_path = '' as $$
declare l public.lectures_ia; v_text text := nullif(trim(p_text), ''); v_tret timestamptz;
begin
  if not (select encesa from public.ia) then return 'No publicat: la IA està aturada.'; end if;
  select * into l from public.lectures_ia where id = p_lectura for update;
  if not found then return 'No publicat: aquesta lectura no existeix.'; end if;
  if l.tancada is not null then return 'No publicat: aquesta lectura ja estava tancada.'; end if;
  if l.quan < now() - interval '6 hours' then return 'No publicat: aquesta lectura ha caducat. Torna a demanar els pendents.'; end if;
  select tret into v_tret from public.problemes where id = l.problema_id for update;
  if v_tret is not null then return 'No publicat: el problema és a la paperera.'; end if;
  if exists (select 1 from public.lectures_ia x where x.problema_id = l.problema_id and x.tancada is not null and l.vistos <@ x.vistos) then
    return 'No publicat: aquest problema ja estava revisat.'; end if;
  v_text := public.torna_noms(v_text, l.persones);
  if v_text ~ 'Persona [0-9]' then return 'No publicat: hi surt una «Persona» amb un número que no existeix.'; end if;
  if length(v_text) > 4000 then return 'No publicat: té ' || length(v_text) || ' caràcters i el màxim és 4000.'; end if;
  if v_text is not null then insert into public.missatges (problema_id, es_ia, text) values (l.problema_id, true, v_text); end if;
  update public.lectures_ia set tancada = clock_timestamp(), ha_parlat = v_text is not null,
    motiu = left(public.torna_noms(trim(p_motiu), l.persones), 500) where id = l.id;
  return case when v_text is not null then 'Publicat.' else 'Apuntat: no hi dius res.' end;
end $$;

-- ---------- Per a la pàgina ----------
create function public.encen_ia(p_encesa boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.soc_admin() then raise exception 'Només ho pot fer l''administració' using errcode = '42501'; end if;
  update public.ia set encesa = p_encesa where unica;
end $$;

-- Què ha fet la IA darrerament i per què, també quan ha callat
create function public.darreres_ia()
returns table (problema_id bigint, titol text, ha_parlat boolean, motiu text, tancada timestamptz)
language sql stable security definer set search_path = '' as $$
  select l.problema_id, p.titol, l.ha_parlat, l.motiu, l.tancada from public.lectures_ia l join public.problemes p on p.id = l.problema_id
  where l.tancada is not null and public.soc_admin() order by l.tancada desc limit 15 $$;

create function public.he_vist(p_problema bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.soc_dins() then raise exception 'Cal entrar' using errcode = '42501'; end if;
  insert into public.visites (persona_id, problema_id) select auth.uid(), id from public.problemes where id = p_problema
    on conflict (persona_id, problema_id) do update set vist = now();
end $$;

-- ---------- Permisos ----------
revoke all on public.ia, public.lectures_ia, public.visites from public, anon, authenticated;
revoke all on function public.nom_curt(text), public.amaga_noms(text, uuid[], boolean), public.torna_noms(text, uuid[]), public.peces_ia(bigint),
  public.pendents_ia(int), public.respon_ia(uuid, text, text), public.encen_ia(boolean), public.darreres_ia(), public.he_vist(bigint) from public, anon, authenticated;
alter table public.ia enable row level security;
alter table public.lectures_ia enable row level security;      -- sense cap permís: no s'hi arriba des de la web
alter table public.visites enable row level security;
grant select on public.ia, public.visites to authenticated;
create policy llegir on public.ia for select to authenticated using ((select public.soc_dins()));
create policy llegir on public.visites for select to authenticated using (persona_id = (select auth.uid()) and (select public.soc_dins()));
grant execute on function public.encen_ia(boolean), public.darreres_ia(), public.he_vist(bigint) to authenticated;
-- Les dues úniques coses que pot fer la connexió de la IA
grant execute on function public.pendents_ia(int), public.respon_ia(uuid, text, text) to service_role;

commit;
