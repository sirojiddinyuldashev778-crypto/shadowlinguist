-- Pronunciation assessment, teacher comments, certificates. Only adds tables; no data changes.
begin;

-- One speech-recognition result per attempt. Kept apart from attempts: an attempt is saved even when scoring fails.
create table assessments (
  attempt_id uuid primary key references attempts (id) on delete cascade,
  created_at timestamptz not null default now(),
  provider text not null,
  accuracy smallint not null check (accuracy between 0 and 100),
  fluency smallint check (fluency between 0 and 100),
  completeness smallint check (completeness between 0 and 100),
  prosody smallint check (prosody between 0 and 100),
  overall smallint check (overall between 0 and 100),
  -- [{ index, word, accuracy, error, start, duration, phonemes: [[name, score]] }]; index is the word's place in the lesson.
  words jsonb not null
);

-- Single-word exercises. The audio is scored and not kept.
create table drill_attempts (
  id bigint generated always as identity primary key,
  participant_id uuid not null references participants (id) on delete cascade,
  created_at timestamptz not null default now(),
  word text not null check (char_length(word) between 1 and 40),
  accuracy smallint not null check (accuracy between 0 and 100),
  -- Lowest score among the sounds this word practises. Null when the service did not return them.
  sound_score smallint check (sound_score between 0 and 100)
);
create index drill_attempts_participant_idx on drill_attempts (participant_id, created_at);

-- Every request sent for scoring, to stay inside the monthly allowance.
create table scoring_usage (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  participant_id uuid references participants (id) on delete set null,
  seconds numeric(5, 1) not null check (seconds > 0)
);
create index scoring_usage_created_at_idx on scoring_usage (created_at);

create table comments (
  attempt_id uuid primary key references attempts (id) on delete cascade,
  updated_at timestamptz not null default now(),
  body text not null check (char_length(body) between 1 and 1000)
);

-- Failed teacher sign-ins, to slow down password guessing.
create table teacher_login_failures (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  source_hash text not null
);
create index teacher_login_failures_idx on teacher_login_failures (source_hash, created_at);

-- A snapshot: what the certificate says does not change after it is issued.
create table certificates (
  code text primary key check (code ~ '^[A-Z2-7]{16}$'),
  participant_id uuid not null unique references participants (id) on delete cascade,
  issued_at timestamptz not null default now(),
  full_name text not null,
  accuracy smallint check (accuracy between 0 and 100),
  rhythm smallint not null check (rhythm between 0 and 100),
  listen_count integer not null check (listen_count >= 0)
);

commit;
