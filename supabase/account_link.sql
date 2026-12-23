create table if not exists public.account_links (
  user_id uuid primary key references auth.users(id) on delete cascade,
  chat_id bigint not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.link_codes (
  code text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  expires_at timestamptz not null
);

-- الوصول من السيرفر فقط (service role)
alter table public.account_links enable row level security;
alter table public.link_codes enable row level security;
