-- For databases made before teacher grades. Safe while the previous version of the site still runs.
begin;
-- Every grading is a new row; the newest one counts. The first row of an attempt was given without seeing the
-- system's scores, so it is the one to use when the two are compared.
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

-- The teacher's approval, all three set together. Null: only the system has issued the certificate.
alter table certificates
  add column approved_at timestamptz,
  add column approved_by text,
  add column teacher_score smallint check (teacher_score between 0 and 100);
commit;
