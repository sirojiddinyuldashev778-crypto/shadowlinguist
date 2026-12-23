-- ShadowLinguist study data. Plain PostgreSQL 13+, no provider-specific features.
-- Run once on an empty database: psql "$DATABASE_URL" -f db/schema.sql

begin;

create table participants (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  full_name text not null check (char_length(full_name) between 1 and 120),
  academic_group text not null check (char_length(academic_group) between 1 and 60),
  language_level text not null check (language_level in ('Intermediate', 'Upper Intermediate')),
  gender text not null check (gender in ('male', 'female')),
  email text check (char_length(email) between 3 and 254),
  consent_at timestamptz not null default now(),
  token_hash text not null
);

create index participants_created_at_idx on participants (created_at);

create table attempts (
  id uuid primary key,
  participant_id uuid not null references participants (id) on delete cascade,
  created_at timestamptz not null default now(),
  lesson_id integer not null check (lesson_id between 1 and 1000),
  -- Null means that the scoring method does not measure it.
  pronunciation smallint check (pronunciation between 0 and 100),
  fluency smallint check (fluency between 0 and 100),
  rhythm smallint not null check (rhythm between 0 and 100),
  overall smallint check (overall between 0 and 100),
  -- How the scores were made. 'heuristic-v1' and 'rhythm-loudness-v1' do not recognise speech.
  scoring_method text not null,
  duration_seconds numeric(7, 1) check (duration_seconds >= 0),
  -- How many times the learner heard the lesson before this attempt.
  listen_count integer check (listen_count >= 0)
);

create index attempts_participant_idx on attempts (participant_id, lesson_id, created_at);

-- Kept apart from attempts so that listing scores never reads the audio.
create table recordings (
  attempt_id uuid primary key references attempts (id) on delete cascade,
  mime_type text not null check (mime_type in ('audio/webm', 'audio/mp4', 'audio/ogg')),
  audio bytea not null check (octet_length(audio) between 1 and 4194304)
);

commit;
