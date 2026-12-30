-- Fòrum de problemes. Base de dades de la fase 4: imatges als enunciats i als comentaris.
-- S'executa sencer al SQL Editor, amb fase-1.sql ja executat. Es pot repetir sense fer mal.

-- Una carpeta privada a Storage. La pàgina hi puja les imatges ja reduïdes; el límit de 3 MB és per si algú se la salta
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('imatges', 'imatges', false, 3145728, array['image/webp', 'image/png', 'image/jpeg'])
  on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- Qui és al fòrum les pot veure totes i n'hi pot posar. Ningú no en pot canviar ni esborrar cap: només des del tauler de Supabase
do $$ begin
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'forum: veure les imatges') then
    create policy "forum: veure les imatges" on storage.objects for select to authenticated
      using (bucket_id = 'imatges' and (select public.soc_dins()));
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'forum: posar imatges') then
    create policy "forum: posar imatges" on storage.objects for insert to authenticated
      with check (bucket_id = 'imatges' and name ~ '^[a-z2-7]{12}$' and (select public.soc_dins()));
  end if;
end $$;
