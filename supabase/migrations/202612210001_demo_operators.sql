-- Explicit operator grants stay independent when sharing synthetic profiles.
alter table kaya_private.demo_profiles
  drop constraint demo_profiles_pkey,
  add primary key (lender, operator_id, profile_id);
