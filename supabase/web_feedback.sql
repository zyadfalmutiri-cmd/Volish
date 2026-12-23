create table if not exists public.web_feedback (
  id bigint generated always as identity primary key,
  level text not null,
  accurate boolean not null,
  created_at timestamptz not null default now()
);

-- الوصول من السيرفر فقط (service role)
alter table public.web_feedback enable row level security;
