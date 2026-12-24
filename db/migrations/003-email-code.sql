-- For databases made before email codes. Safe while the previous version of the site still runs.
begin;
alter table participants add column email_verified_at timestamptz;
-- One account per confirmed address. Earlier, unconfirmed registrations stay as they are.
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
commit;
