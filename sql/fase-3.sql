-- Fòrum de problemes. Base de dades de la fase 3: la IA es diu Maryam.
-- S'executa sencer al SQL Editor, amb fase-2.sql ja executat. Es pot repetir sense fer mal.
-- És la mateixa funció de la fase 2; només canvia com se la crida en un comentari: «@Maryam» (també val «@Mariam»).
-- Els permisos que ja tenia es conserven.
create or replace function public.pendents_ia(p_maxim int default 10) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare r record; v_lectura uuid; v_problemes jsonb := '[]'; v_comentaris jsonb;
  v_persones uuid[] := (select coalesce(array_agg(id order by creat, id), '{}') from public.persones);
begin
  if not (select encesa from public.ia) then return jsonb_build_object('encesa', false, 'problemes', v_problemes); end if;
  with velles as (delete from public.lectures_ia where tancada is null and quan < now() - interval '1 day')
  update public.ia set darrera_passada = now() where unica;
  for r in
    select p.*, x.peces, x.vistos, exists (select 1 from public.missatges m where m.problema_id = p.id and not m.es_ia and m.tret is null
        and m.text ~* '@mar[iy]am\y' and 'm:' || m.id || ':' || md5(m.text) <> all (x.vistos)) as esment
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
