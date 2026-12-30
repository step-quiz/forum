-- Fòrum de problemes. Base de dades de la fase 5: un problema pot tenir diversos cursos i diversos temes.
-- S'executa sencer al SQL Editor, amb fase-1.sql ja executat. Es pot repetir sense fer mal. Els problemes que ja hi ha no canvien.
-- «curs» i «tema» continuen sent un text: «2n ESO, 3r ESO», «Teorema de Pitàgores, Semblança».
do $$ declare c text; begin
  foreach c in array array['problemes_curs_check', 'problemes_tema_check'] loop
    if exists (select 1 from pg_constraint where conname = c and conrelid = 'public.problemes'::regclass) then
      execute format('alter table public.problemes drop constraint %I', c);
    end if;
  end loop;
  alter table public.problemes
    add constraint problemes_curs_check check (curs = '' or curs ~ '^(ESO|Batxillerat|[1-4][rnt] ESO|[12][rn] Batx)(, (ESO|Batxillerat|[1-4][rnt] ESO|[12][rn] Batx))*$'),
    add constraint problemes_tema_check check (length(tema) <= 220);
end $$;
