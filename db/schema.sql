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
  token_hash text not null,
  -- Set when the address was confirmed with a code. Null for registrations made before codes existed.
  email_verified_at timestamptz
);

create index participants_created_at_idx on participants (created_at);
-- One account per confirmed address.
create unique index participants_verified_email_idx on participants (email) where email_verified_at is not null;

-- Devices the participant signed in on later; participants.token_hash is the one they registered on.
create table participant_devices (
  token_hash text primary key,
  participant_id uuid not null references participants (id) on delete cascade,
  created_at timestamptz not null default now()
);

-- Codes sent by email. Rows older than two days are deleted.
create table email_codes (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  email text not null,
  code_hash text not null,
  source_hash text not null,
  tries integer not null default 0,
  used_at timestamptz
);
create index email_codes_email_idx on email_codes (email, created_at);
create index email_codes_created_at_idx on email_codes (created_at);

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
  -- [{ index, word, accuracy, error, start, duration }]; index is the word's place in the lesson.
  words jsonb not null
);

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

-- Every grading by the teacher is a new row; the newest one counts. The first row of an attempt was given without seeing
-- the system's scores, so it is the one to use when the two are compared.
create table grades (
  id bigint generated always as identity primary key,
  attempt_id uuid not null references attempts (id) on delete cascade,
  created_at timestamptz not null default now(),
  graded_by text not null,
  pronunciation smallint not null check (pronunciation between 1 and 5),
  intonation smallint not null check (intonation between 1 and 5),
  fluency smallint not null check (fluency between 1 and 5)
);
create index grades_attempt_idx on grades (attempt_id, id);

-- Failed teacher sign-ins, to slow down password guessing.
create table teacher_login_failures (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  source_hash text not null
);
create index teacher_login_failures_idx on teacher_login_failures (source_hash, created_at);

-- A snapshot: the system's scores do not change after it is issued. The teacher's approval is added later.
create table certificates (
  code text primary key check (code ~ '^[A-Z2-7]{16}$'),
  participant_id uuid not null unique references participants (id) on delete cascade,
  issued_at timestamptz not null default now(),
  full_name text not null,
  accuracy smallint check (accuracy between 0 and 100),
  rhythm smallint not null check (rhythm between 0 and 100),
  listen_count integer not null check (listen_count >= 0),
  -- The teacher's approval, all three set together. Null: only the system has issued the certificate.
  approved_at timestamptz,
  approved_by text,
  teacher_score smallint check (teacher_score between 0 and 100)
);

commit;
