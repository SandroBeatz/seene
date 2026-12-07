-- Directions: the narrower lines of work inside a master's professions ("Тату" →
-- "Fine line", "Blackwork"). Several per profession; shown on the profile.
--
-- Each value names its profession first, so a direction can be dropped together
-- with the profession it belongs to:
--   tattoo.fine_line       an entry of the app's catalog (label from i18n)
--   tattoo:Dotwork вручную a direction the master typed (label as typed)

ALTER TABLE public.master_profile
  ADD COLUMN directions text[] NOT NULL DEFAULT '{}'
    CONSTRAINT master_profile_directions_limit CHECK (cardinality(directions) <= 30);

COMMENT ON COLUMN public.master_profile.directions IS
  'Narrower lines of work: "<profession>.<catalog key>" or "<profession>:<own label>", at most 30.';
