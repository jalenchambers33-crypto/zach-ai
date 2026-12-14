-- Postgres / Supabase schema. Run once, then set DATABASE_URL. Without DATABASE_URL the app uses local files in .data/.
create table if not exists leads (
  id            text primary key,
  created_at    timestamptz not null default now(),
  email         text not null,
  lead_type     text not null,
  primary_label text not null,
  is_test       boolean not null default false,
  data          jsonb not null   -- answers, profile, output, judge scores, similarity, attempts, PDF location, SMS consent + timestamp
);
create index if not exists leads_created_at_idx on leads (created_at desc);
create index if not exists leads_email_idx on leads (email);

create table if not exists guide_pdfs (
  lead_id text primary key references leads (id) on delete cascade,
  pdf     bytea not null
);

-- Row level security with no policies: Supabase's public API can read nothing. The app connects directly as the table owner.
alter table leads enable row level security;
alter table guide_pdfs enable row level security;
