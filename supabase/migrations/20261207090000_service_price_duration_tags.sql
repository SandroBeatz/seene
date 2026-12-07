-- Services for masters whose price and time depend on the work (tattoo first).
--
-- Price: price_type replaces the price_from switch.
--   fixed       price
--   from        "from <price>"
--   range       "<price>–<price_max>"
--   on_request  no amount shown ("по договорённости"); price is kept at 0
--
-- Duration: `duration` stays the time a visit takes in the calendar, so slots, buffers
-- and every booking path keep working unchanged. duration_type only changes what
-- clients see:
--   exact       "1 h"
--   approximate "<duration_min>–<duration>": the calendar holds the upper bound
--   individual  "set individually": `duration` is the time held, not shown
--
-- Tags: free labels ("Fine Line", "Blackwork") shown on the public page.

ALTER TABLE public.service
  ADD COLUMN price_type text NOT NULL DEFAULT 'fixed'
    CONSTRAINT service_price_type_valid
    CHECK (price_type IN ('fixed', 'from', 'range', 'on_request')),
  ADD COLUMN price_max numeric(10,2),
  ADD COLUMN duration_type text NOT NULL DEFAULT 'exact'
    CONSTRAINT service_duration_type_valid
    CHECK (duration_type IN ('exact', 'approximate', 'individual')),
  ADD COLUMN duration_min integer,
  ADD COLUMN tags text[] NOT NULL DEFAULT '{}'
    CONSTRAINT service_tags_limit CHECK (cardinality(tags) <= 10);

UPDATE public.service SET price_type = 'from' WHERE price_from;

ALTER TABLE public.service
  ADD CONSTRAINT service_price_max_valid CHECK (
    CASE WHEN price_type = 'range'
      THEN price_max IS NOT NULL AND price_max > price
      ELSE price_max IS NULL
    END
  ),
  ADD CONSTRAINT service_duration_min_valid CHECK (
    CASE WHEN duration_type = 'approximate'
      THEN duration_min IS NOT NULL AND duration_min > 0 AND duration_min < duration
      ELSE duration_min IS NULL
    END
  );

ALTER TABLE public.service DROP COLUMN price_from;

COMMENT ON COLUMN public.service.price_type IS
  'fixed | from | range (price..price_max) | on_request (no amount shown).';
COMMENT ON COLUMN public.service.duration_type IS
  'exact | approximate (duration_min..duration) | individual. duration is always the time held in the calendar.';
COMMENT ON COLUMN public.service.tags IS 'Labels shown to clients, at most 10.';

-- complete_onboarding: services take price_type (price_from still read, for app
-- builds sent before this change).
--
-- Payload service shape:
--   { name, duration, price?, price_type?, price_from?, description?, color,
--     specialization?, category?, is_active?, show_online? }
CREATE OR REPLACE FUNCTION public.complete_onboarding(p_payload jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_profile_id uuid;
  v_first_name text := btrim(coalesce(p_payload->>'first_name', ''));
  v_schedule jsonb := p_payload->'schedule';
  v_service jsonb;
  v_category text;
  v_category_id uuid;
  v_category_ids jsonb := '{}'::jsonb;
  v_duration integer;
  v_price numeric;
  v_price_type text;
  v_index integer := 0;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'unauthorized' USING ERRCODE = '42501';
  END IF;

  IF EXISTS (SELECT 1 FROM master_profile WHERE user_id = v_uid) THEN
    RAISE EXCEPTION 'already_completed';
  END IF;

  IF v_first_name = ''
    OR jsonb_typeof(v_schedule) IS DISTINCT FROM 'object'
    OR coalesce(v_schedule->>'timezone', '') = ''
  THEN
    RAISE EXCEPTION 'invalid_payload' USING ERRCODE = '22023';
  END IF;

  INSERT INTO master_profile (user_id, first_name, last_name, username, specializations, schedule)
  VALUES (
    v_uid,
    v_first_name,
    btrim(coalesce(p_payload->>'last_name', '')),
    lower(btrim(coalesce(p_payload->>'username', ''))),
    ARRAY(SELECT jsonb_array_elements_text(coalesce(p_payload->'specializations', '[]'::jsonb))),
    v_schedule
  )
  RETURNING id INTO v_profile_id;

  INSERT INTO master_settings (
    user_id, currency, language, time_format, theme,
    online_booking_enabled, booking_default_status
  )
  VALUES (
    v_uid,
    upper(coalesce(p_payload->>'currency', 'USD')),
    coalesce(p_payload->>'language', 'en'),
    coalesce((p_payload->>'time_format')::smallint, 24),
    coalesce(p_payload->>'theme', 'auto'),
    coalesce((p_payload->>'online_booking_enabled')::boolean, true),
    coalesce(p_payload->>'booking_default_status', 'pending')
  )
  ON CONFLICT (user_id) DO UPDATE SET
    currency = EXCLUDED.currency,
    language = EXCLUDED.language,
    time_format = EXCLUDED.time_format,
    theme = EXCLUDED.theme,
    online_booking_enabled = EXCLUDED.online_booking_enabled,
    booking_default_status = EXCLUDED.booking_default_status;

  FOR v_service IN
    SELECT value FROM jsonb_array_elements(coalesce(p_payload->'services', '[]'::jsonb))
  LOOP
    v_duration := (v_service->>'duration')::integer;
    IF coalesce(btrim(v_service->>'name'), '') = '' OR v_duration IS NULL
      OR v_duration < 5 OR v_duration > 1440
    THEN
      RAISE EXCEPTION 'invalid_payload' USING ERRCODE = '22023';
    END IF;

    -- Categories are created once per distinct name in this payload.
    v_category := nullif(btrim(coalesce(v_service->>'category', '')), '');
    v_category_id := NULL;
    IF v_category IS NOT NULL THEN
      v_category_id := (v_category_ids->>v_category)::uuid;
      IF v_category_id IS NULL THEN
        INSERT INTO service_category (user_id, name, sort_order)
        VALUES (v_uid, v_category, (SELECT count(*) FROM jsonb_object_keys(v_category_ids)))
        RETURNING id INTO v_category_id;
        v_category_ids := v_category_ids || jsonb_build_object(v_category, v_category_id);
      END IF;
    END IF;

    v_price := nullif(v_service->>'price', '')::numeric;
    -- Onboarding has no "to" amount, so a range can't come from here.
    v_price_type := coalesce(
      v_service->>'price_type',
      CASE WHEN (v_service->>'price_from')::boolean THEN 'from' END,
      'fixed'
    );
    IF v_price_type NOT IN ('fixed', 'from', 'on_request') THEN
      RAISE EXCEPTION 'invalid_payload' USING ERRCODE = '22023';
    END IF;

    INSERT INTO service (
      user_id, category_id, specialization, name, description, duration,
      price, price_type, is_active, show_online, color, sort_order
    )
    VALUES (
      v_uid,
      v_category_id,
      v_service->>'specialization',
      btrim(v_service->>'name'),
      nullif(btrim(coalesce(v_service->>'description', '')), ''),
      v_duration,
      CASE WHEN v_price_type = 'on_request' THEN 0 ELSE coalesce(v_price, 0) END,
      v_price_type,
      coalesce((v_service->>'is_active')::boolean, true),
      (v_price IS NOT NULL OR v_price_type = 'on_request')
        AND coalesce((v_service->>'show_online')::boolean, true),
      v_service->>'color',
      v_index
    );
    v_index := v_index + 1;
  END LOOP;

  RETURN v_profile_id;
END;
$$;

REVOKE ALL ON FUNCTION public.complete_onboarding(jsonb) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.complete_onboarding(jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.complete_onboarding(jsonb) TO authenticated;
