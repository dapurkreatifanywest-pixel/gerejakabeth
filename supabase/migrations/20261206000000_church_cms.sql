begin;

create table public.cms_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table public.cms_state (
  singleton boolean primary key default true check (singleton),
  version bigint not null default 0,
  settings jsonb not null default '{}'::jsonb check (jsonb_typeof(settings) = 'object'),
  updated_at timestamptz not null default now()
);
insert into public.cms_state(singleton) values (true);

create table public.cms_videos (
  id uuid primary key default gen_random_uuid(),
  path text not null unique check (path ~ '^[a-f0-9-]{36}\.(mp4|webm)$'),
  title text not null check (length(trim(title)) between 2 and 120),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.cms_admins enable row level security;
alter table public.cms_state enable row level security;
alter table public.cms_videos enable row level security;
revoke all on public.cms_admins, public.cms_state, public.cms_videos from anon, authenticated;
grant select on public.cms_state to authenticated;
grant select (id, path, title, hidden, created_at) on public.cms_videos to anon, authenticated;

create function public.is_cms_admin()
returns boolean language sql stable security definer set search_path = ''
as $$ select exists(select from public.cms_admins where user_id = (select auth.uid())) $$;

create policy "Admin reads CMS revision" on public.cms_state
for select to authenticated using ((select public.is_cms_admin()));
create policy "Read visible video records" on public.cms_videos
for select to anon, authenticated using (not hidden or (select public.is_cms_admin()));

create function public.cms_public_content()
returns jsonb language sql stable security definer set search_path = ''
as $$ select settings from public.cms_state where singleton $$;

create function public.cms_publish(p_key text, p_page jsonb, p_version bigint)
returns bigint language plpgsql security definer set search_path = ''
as $$
declare
  revision bigint;
  video_id text;
  video_edit jsonb;
begin
  if not public.is_cms_admin() then raise exception 'Akses admin diperlukan.' using errcode = '42501'; end if;
  if p_key is null or p_key not in ('beranda','tentang-kami','sejarah','galeri','video','hari-besar','ibadah-sektor','direktori','jadwal-ibadah','tata-ibadah','pelayanan','pelayanan-khusus','warta-jemaat','arsip-warta','renungan','kegiatan-gereja','pemeriksaan-kesehatan','kontak','legal','privasi','identitas')
    or p_page is null or jsonb_typeof(p_page) is distinct from 'object'
    or octet_length(p_page::text) > 262144
    or length(trim(coalesce(p_page->>'title',''))) not between 1 and 130
    or jsonb_typeof(p_page->'description') is distinct from 'string'
    or length(p_page->>'description') > 1200
    or jsonb_typeof(p_page->'fields') is distinct from 'object'
    or jsonb_typeof(p_page->'lists') is distinct from 'object'
    or jsonb_typeof(p_page->'videos') is distinct from 'object'
    or exists (select from jsonb_each(p_page->'fields') as f where jsonb_typeof(f.value) <> 'string' or length(f.value #>> '{}') > 8000)
  then raise exception 'Data halaman tidak valid.' using errcode = '22023'; end if;

  if exists (select from jsonb_each(p_page->'lists') as l where l.key !~ '^[a-z0-9-]{1,40}$' or jsonb_typeof(l.value) <> 'array')
  then raise exception 'Data daftar tidak valid.' using errcode = '22023'; end if;
  if exists (select from jsonb_each(p_page->'lists') as l where jsonb_array_length(l.value) > 80)
    or exists (
      select from jsonb_each(p_page->'lists') as l
        cross join lateral jsonb_array_elements(l.value) as item(value)
      where case when jsonb_typeof(item.value) <> 'array' then true else
        jsonb_array_length(item.value) <> 2
        or jsonb_typeof(item.value->0) <> 'string' or jsonb_typeof(item.value->1) <> 'string'
        or length(trim(item.value->>0)) not between 1 and 240
        or length(item.value->>1) > case when l.key = 'extra' then 8000 else 2048 end
        or (l.key <> 'extra' and item.value->>1 <> '' and item.value->>1 !~ '^(https://[^[:space:]]+|/assets/[a-zA-Z0-9.-]+|/api/assets/[a-f0-9-]{36}\.(jpg|png|webp|pdf))$')
      end
    )
  then raise exception 'Periksa isi daftar atau tautan HTTPS.' using errcode = '22023'; end if;

  if p_key <> 'video' and p_page->'videos' <> '{}'::jsonb
  then raise exception 'Pengaturan video hanya tersedia pada halaman Video.' using errcode = '22023'; end if;
  update public.cms_state set
    version = version + 1, updated_at = now(),
    settings = jsonb_set(settings, array[p_key], p_page - 'videos', true)
    where singleton and version = p_version returning version into revision;
  if revision is null then
    raise exception 'Konten telah diperbarui di sesi lain. Salin perubahan sebelum memuat ulang.' using errcode = '40001';
  end if;

  for video_id, video_edit in select key, value from jsonb_each(p_page->'videos') loop
    if video_id !~ '^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$'
      or length(trim(coalesce(video_edit->>'title',''))) not between 2 and 120
      or jsonb_typeof(video_edit->'hidden') is distinct from 'boolean'
    then raise exception 'Judul atau status video tidak valid.' using errcode = '22023'; end if;
    update public.cms_videos set title = trim(video_edit->>'title'), hidden = (video_edit->>'hidden')::boolean
      where id = video_id::uuid;
  end loop;
  return revision;
end;
$$;

create function public.cms_register_video(p_path text, p_title text)
returns public.cms_videos language plpgsql security definer set search_path = ''
as $$
declare result public.cms_videos;
begin
  if not public.is_cms_admin() then raise exception 'Akses admin diperlukan.' using errcode = '42501'; end if;
  if not exists (select from storage.objects where bucket_id = 'cms-videos' and name = p_path)
  then raise exception 'File video belum tersedia.' using errcode = '22023'; end if;
  insert into public.cms_videos(path, title) values (p_path, trim(p_title))
  on conflict (path) do nothing returning * into result;
  if result.id is null then select * into result from public.cms_videos where path = p_path; end if;
  return result;
end;
$$;

create function public.cms_asset_published(p_name text)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (select from public.cms_state where singleton and jsonb_path_exists(
    settings, '$.** ? (@ == $ref)'::jsonpath, jsonb_build_object('ref','/api/assets/' || p_name)
  ))
$$;

create function public.cms_video_published(p_name text)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists(select from public.cms_videos where path = p_name and not hidden) $$;

create function public.cms_video_registered(p_name text)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists(select from public.cms_videos where path = p_name) $$;

revoke all on function public.is_cms_admin(), public.cms_public_content(), public.cms_publish(text,jsonb,bigint),
  public.cms_register_video(text,text), public.cms_asset_published(text), public.cms_video_published(text), public.cms_video_registered(text)
from public, anon, authenticated;
grant execute on function public.is_cms_admin(), public.cms_public_content(),
  public.cms_asset_published(text), public.cms_video_published(text) to anon, authenticated;
grant execute on function public.cms_publish(text,jsonb,bigint), public.cms_register_video(text,text),
  public.cms_video_registered(text) to authenticated;

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types) values
  ('cms-media','cms-media',false,8388608,array['image/jpeg','image/png','image/webp','application/pdf']),
  ('cms-videos','cms-videos',false,26214400,array['video/mp4','video/webm']);

create policy "Read published CMS assets" on storage.objects for select to anon, authenticated
using ((bucket_id = 'cms-media' and (public.cms_asset_published(name) or (select public.is_cms_admin())))
    or (bucket_id = 'cms-videos' and (public.cms_video_published(name) or (select public.is_cms_admin()))));

create policy "Admins upload CMS files" on storage.objects for insert to authenticated
with check ((select public.is_cms_admin()) and (
  (bucket_id = 'cms-media' and name ~ '^[a-f0-9-]{36}\.(jpg|png|webp|pdf)$')
  or (bucket_id = 'cms-videos' and name ~ '^[a-f0-9-]{36}\.(mp4|webm)$')
));

create policy "Admins can clean uploads without a video record" on storage.objects for delete to authenticated
using (bucket_id = 'cms-videos' and (select public.is_cms_admin()) and not public.cms_video_registered(name));

commit;
