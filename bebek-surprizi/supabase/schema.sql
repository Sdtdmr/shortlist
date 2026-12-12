-- ═══════════════════════════════════════════════════════════════════════
--  Bebek Sürprizi — Supabase şeması
--  Supabase Dashboard → SQL Editor → bu dosyanın tamamını yapıştırıp "Run".
--
--  GÜVENLİK MODELİ
--  • Üç tabloda da Row Level Security AÇIK ve anon/authenticated için HİÇBİR
--    politika yok → tarayıcıdaki herhangi bir Supabase anahtarıyla okunamaz,
--    yazılamaz. Ayrıca bu rollerin tablo yetkileri tamamen geri alınır.
--  • Tablolara yalnızca Vercel fonksiyonları, service_role / secret anahtarla
--    erişir (bu anahtar RLS'yi aşar ve sadece sunucuda durur).
--  • Cinsiyet düz metin olarak HİÇBİR yerde tutulmaz: gender_enc sütunu
--    AES-256-GCM ile şifrelidir, anahtar Vercel'deki GENDER_ENC_KEY'dir.
--    Kız/Erkek kayıtlarının şifreli metin uzunlukları birebir aynıdır.
--  • guests tablosunda "tahmini doğru mu" sütunu bilerek YOK: olsaydı
--    veritabanına bakan biri cinsiyeti oradan çıkarabilirdi.
-- ═══════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;

-- ─── Etkinlik (tek bebek = tek satır; ileride çoklu etkinlik için id) ───
create table if not exists public.events (
  id               text primary key default 'main',
  display_name     text,
  gender_enc       text,                                 -- şifreli; asla düz metin değil
  pin_hash         text,                                 -- scrypt
  reveal_mode      text not null default 'instant'
                   check (reveal_mode in ('instant', 'scheduled')),
  reveal_at        timestamptz,
  pin_fail_count   integer not null default 0,
  pin_locked_until timestamptz,
  session_version  integer not null default 1,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- ─── Ebeveynin kendi bilgi yarışması soruları ───
create table if not exists public.quiz_questions (
  id            uuid primary key default gen_random_uuid(),
  event_id      text not null references public.events(id) on delete cascade,
  question      text not null check (char_length(question) between 1 and 160),
  options       jsonb not null check (jsonb_typeof(options) = 'array' and jsonb_array_length(options) = 4),
  correct_index smallint not null check (correct_index between 0 and 3),
  position      smallint not null default 0,
  created_at    timestamptz not null default now()
);
create index if not exists quiz_questions_event_idx on public.quiz_questions (event_id, position);

-- ─── Misafirler ve tahminleri ───
create table if not exists public.guests (
  id          uuid primary key,
  event_id    text not null references public.events(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 40),
  guess       char(1) not null check (guess in ('K', 'E')),   -- misafirin TAHMİNİ (sır değil)
  started_at  timestamptz not null default now(),
  finished_at timestamptz,
  revealed_at timestamptz
);
create index if not exists guests_event_idx on public.guests (event_id, started_at desc);

-- ─── Row Level Security: açık, politika yok = istemciden erişim yok ───
alter table public.events         enable row level security;
alter table public.quiz_questions enable row level security;
alter table public.guests         enable row level security;

alter table public.events         force row level security;
alter table public.quiz_questions force row level security;
alter table public.guests         force row level security;

-- Ek önlem: anon/authenticated rollerinin tüm tablo yetkilerini kaldır.
revoke all on table public.events         from anon, authenticated;
revoke all on table public.quiz_questions from anon, authenticated;
revoke all on table public.guests         from anon, authenticated;

-- service_role (yalnızca sunucu) tam yetkili kalır. RLS'yi zaten aşar;
-- "force row level security" tablo sahibini etkiler, service_role'ü etkilemez (BYPASSRLS).
grant all on table public.events         to service_role;
grant all on table public.quiz_questions to service_role;
grant all on table public.guests         to service_role;

-- Not: Kurulumu sıfırlamak isterseniz (dikkat, tüm tahminler silinir):
--   delete from public.events where id = 'main';
