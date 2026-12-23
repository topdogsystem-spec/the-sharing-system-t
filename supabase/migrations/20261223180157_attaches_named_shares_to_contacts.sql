DO $$
DECLARE
  r record;
  v_contact uuid;
  v_first text;
  v_last text;
BEGIN
  FOR r IN
    SELECT DISTINCT s.user_id, btrim(s.recipient_name) AS name
    FROM (
      SELECT user_id, recipient_name
      FROM public.share_tokens
      WHERE contact_id IS NULL
      UNION ALL
      SELECT user_id, recipient_name
      FROM public.share_bundles
      WHERE contact_id IS NULL
    ) s
    WHERE s.recipient_name IS NOT NULL
      AND btrim(s.recipient_name) <> ''
  LOOP
    SELECT c.id
      INTO v_contact
      FROM public.contacts c
     WHERE c.user_id = r.user_id
       AND lower(btrim(c.first_name || ' ' || btrim(c.last_name))) = lower(r.name)
     LIMIT 1;

    IF v_contact IS NULL THEN
      v_first := split_part(r.name, ' ', 1);
      v_last := NULLIF(btrim(substr(r.name, length(v_first) + 1)), '');
      INSERT INTO public.contacts (user_id, first_name, last_name)
      VALUES (r.user_id, v_first, COALESCE(v_last, ''))
      RETURNING id INTO v_contact;
    END IF;

    UPDATE public.share_tokens
       SET contact_id = v_contact
     WHERE user_id = r.user_id
       AND contact_id IS NULL
       AND recipient_name IS NOT NULL
       AND lower(btrim(recipient_name)) = lower(r.name);

    UPDATE public.share_bundles
       SET contact_id = v_contact
     WHERE user_id = r.user_id
       AND contact_id IS NULL
       AND recipient_name IS NOT NULL
       AND lower(btrim(recipient_name)) = lower(r.name);
  END LOOP;
END $$;