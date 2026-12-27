-- Tarihte Bugün: günlük bildirim için iki tablo, üç fonksiyon ve her saat başı çalışan bir iş.
-- Hepsinin adı tb_ ile başlar, aynı Supabase projesindeki öteki tablolara dokunmaz.
-- Tablolara dışarıdan (anon, authenticated) erişim yoktur; yalnızca sunucu fonksiyonu okuyup yazar.

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

create table public.tb_aboneler (
  adres text primary key check (length(adres) between 20 and 1000),
  p256dh text not null check (length(p256dh) between 80 and 100),
  auth text not null check (length(auth) between 16 and 40),
  saat smallint not null check (saat between 0 and 23),
  dilim text not null,          -- telefonun saat dilimi, "Europe/Istanbul" gibi
  son_gun date,                 -- en son hangi günün bildirimi gitti (telefonun saatine göre)
  son_deneme timestamptz,
  eklendi timestamptz not null default now()
);
create table public.tb_ayar (ad text primary key, deger text not null);

alter table public.tb_aboneler enable row level security;
alter table public.tb_ayar enable row level security;
revoke all on public.tb_aboneler, public.tb_ayar from anon, authenticated;
grant select, insert, update, delete on public.tb_aboneler, public.tb_ayar to service_role;

-- Zamanlayıcının kendini tanıttığı gizli kelime
insert into public.tb_ayar (ad, deger) values ('gonder-gizli', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''));

-- Aboneliği yazar. Seçilen saat bugün için geçtiyse ilk bildirim yarın gelir.
create function public.tb_abone_yaz(p_adres text, p_p256dh text, p_auth text, p_saat int, p_dilim text)
returns text language plpgsql security invoker set search_path = '' as $$
declare
  v_dilim text;
  v_yerel timestamp;
begin
  select z.name into v_dilim from pg_catalog.pg_timezone_names z where z.name = p_dilim;
  v_dilim := coalesce(v_dilim, 'Europe/Istanbul');
  v_yerel := now() at time zone v_dilim;
  if not exists (select 1 from public.tb_aboneler where adres = p_adres) and (select count(*) from public.tb_aboneler) >= 5000 then
    return 'dolu';
  end if;
  insert into public.tb_aboneler (adres, p256dh, auth, saat, dilim, son_gun)
  values (p_adres, p_p256dh, p_auth, p_saat, v_dilim, case when p_saat <= extract(hour from v_yerel) then v_yerel::date end)
  on conflict (adres) do update
    set p256dh = excluded.p256dh, auth = excluded.auth, saat = excluded.saat, dilim = excluded.dilim, son_gun = excluded.son_gun;
  return 'tamam';
end $$;

-- Saati gelmiş ve bugün henüz bildirim almamış olanları verir, aynı anda "bugün aldı" diye işaretler.
-- İşaret önce konduğu için iş iki kez çalışsa bile kimseye iki bildirim gitmez.
-- Saat başı bir aksilik olursa sonraki iki saatte telafi edilir.
create function public.tb_sirasi_gelenler(en_fazla int)
returns table (adres text, p256dh text, auth text, gun text) language sql security invoker set search_path = '' as $$
  update public.tb_aboneler a
  set son_gun = (now() at time zone a.dilim)::date
  where a.adres in (
    select b.adres from public.tb_aboneler b
    where b.son_gun is distinct from (now() at time zone b.dilim)::date
      and extract(hour from now() at time zone b.dilim) between b.saat and b.saat + 2
    limit en_fazla
    for update skip locked
  )
  returning a.adres, a.p256dh, a.auth, to_char(a.son_gun, 'MM-DD');
$$;

-- Deneme bildirimi: kayıtlı aboneyi verir, ama 15 saniyede en çok bir kez.
create function public.tb_deneme_hakki(p_adres text)
returns table (adres text, p256dh text, auth text, gun text) language sql security invoker set search_path = '' as $$
  update public.tb_aboneler a
  set son_deneme = now()
  where a.adres = p_adres and (a.son_deneme is null or a.son_deneme < now() - interval '15 seconds')
  returning a.adres, a.p256dh, a.auth, to_char(now() at time zone a.dilim, 'MM-DD');
$$;

revoke execute on function public.tb_abone_yaz(text, text, text, int, text), public.tb_sirasi_gelenler(int), public.tb_deneme_hakki(text) from public, anon, authenticated;
grant execute on function public.tb_abone_yaz(text, text, text, int, text), public.tb_sirasi_gelenler(int), public.tb_deneme_hakki(text) to service_role;

-- Her saat başı sunucuyu dürt
select cron.schedule('tarihte-bugun-bildirim', '0 * * * *', $$
  select net.http_post(
    url := 'https://ncjisnkgqdhjefdgghwy.supabase.co/functions/v1/tarihte-bugun/gonder',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-gizli', (select deger from public.tb_ayar where ad = 'gonder-gizli')),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  );
$$);
