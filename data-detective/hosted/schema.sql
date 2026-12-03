create table public.memoria_detective_sessions (
    id uuid primary key,
    version integer not null default 0 check (version >= 0),
    payload jsonb not null check (jsonb_typeof(payload) = 'object')
);

alter table public.memoria_detective_sessions enable row level security;
revoke all on table public.memoria_detective_sessions from public, anon, authenticated;
grant select, insert, update on table public.memoria_detective_sessions to service_role;
