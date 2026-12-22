alter table public.telegram_sessions add column if not exists last_report jsonb;

create table if not exists public.telegram_referrals (
  referred_chat_id bigint primary key,
  referrer_chat_id bigint not null,
  created_at timestamptz not null default now()
);

-- الوصول من السيرفر فقط (service role)
alter table public.telegram_referrals enable row level security;
