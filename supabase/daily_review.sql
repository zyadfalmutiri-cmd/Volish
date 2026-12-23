-- راجع أخطاءك: السؤال اللي انحل صح بالمراجعة ما يرجع
alter table public.telegram_daily add column if not exists mastered boolean not null default false;
