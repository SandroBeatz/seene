-- complete_onboarding: the step-4 service sheet now sets everything the app's service
-- sheet does: any price type (a range with its "to" amount), approximate or individual
-- duration, and tags. A bad value is answered with invalid_payload, not a CHECK error.
--
-- Payload service shape:
--   { name, duration, price?, price_type?, price_max?, duration_type?, duration_min?,
--     tags?, price_from?, description?, color, specialization?, category?,
--     is_active?, show_online? }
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
  v_price_max numeric;
  v_duration_type text;
  v_duration_min integer;
  v_tags text[];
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
    v_price_type := coalesce(
      v_service->>'price_type',
      CASE WHEN (v_service->>'price_from')::boolean THEN 'from' END,
      'fixed'
    );
    v_price_max := CASE WHEN v_price_type = 'range'
      THEN nullif(v_service->>'price_max', '')::numeric END;
    v_duration_type := coalesce(v_service->>'duration_type', 'exact');
    v_duration_min := CASE WHEN v_duration_type = 'approximate'
      THEN (v_service->>'duration_min')::integer END;
    -- Trimmed, blanks and repeats (any case) dropped, in the master's order.
    v_tags := ARRAY(
      SELECT d.tag FROM (
        SELECT DISTINCT ON (lower(btrim(t.value))) btrim(t.value) AS tag, t.ord
        FROM jsonb_array_elements_text(coalesce(v_service->'tags', '[]'::jsonb))
          WITH ORDINALITY AS t(value, ord)
        WHERE btrim(t.value) <> ''
        ORDER BY lower(btrim(t.value)), t.ord
      ) d
      ORDER BY d.ord
    );

    IF v_price_type NOT IN ('fixed', 'from', 'range', 'on_request')
      OR (v_price_type = 'range'
        AND (v_price IS NULL OR v_price_max IS NULL OR v_price_max <= v_price))
      OR v_duration_type NOT IN ('exact', 'approximate', 'individual')
      OR (v_duration_type = 'approximate'
        AND (v_duration_min IS NULL OR v_duration_min < 5 OR v_duration_min >= v_duration))
      OR cardinality(v_tags) > 10
      OR EXISTS (SELECT 1 FROM unnest(v_tags) AS tag WHERE length(tag) > 40)
    THEN
      RAISE EXCEPTION 'invalid_payload' USING ERRCODE = '22023';
    END IF;

    INSERT INTO service (
      user_id, category_id, specialization, name, description,
      duration, duration_type, duration_min,
      price, price_type, price_max, tags, is_active, show_online, color, sort_order
    )
    VALUES (
      v_uid,
      v_category_id,
      v_service->>'specialization',
      btrim(v_service->>'name'),
      nullif(btrim(coalesce(v_service->>'description', '')), ''),
      v_duration,
      v_duration_type,
      v_duration_min,
      CASE WHEN v_price_type = 'on_request' THEN 0 ELSE coalesce(v_price, 0) END,
      v_price_type,
      v_price_max,
      v_tags,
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
