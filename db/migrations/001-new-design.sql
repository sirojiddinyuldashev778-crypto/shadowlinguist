-- For databases created before the new design. Only widens the tables; no data changes.
begin;
alter table participants add column if not exists email text check (char_length(email) between 3 and 254);
alter table attempts add column if not exists listen_count integer check (listen_count >= 0);
alter table attempts alter column pronunciation drop not null;
alter table attempts alter column fluency drop not null;
alter table attempts alter column overall drop not null;
commit;
