create table if not exists public.telegram_daily (
  chat_id bigint not null,
  day date not null,
  choice smallint not null,
  correct boolean not null,
  created_at timestamptz not null default now(),
  primary key (chat_id, day)
);

create table if not exists public.telegram_feedback (
  chat_id bigint not null,
  message_id bigint not null,
  level text,
  accurate boolean not null,
  created_at timestamptz not null default now(),
  primary key (chat_id, message_id)
);

-- الوصول من السيرفر فقط (service role)
alter table public.telegram_daily enable row level security;
alter table public.telegram_feedback enable row level security;
