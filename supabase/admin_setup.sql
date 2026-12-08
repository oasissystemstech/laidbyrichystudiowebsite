-- ============================================================================
-- LAIDBY RICHY STUDIO - SUPABASE ADMIN AUTH & RLS SETUP (RUN ONCE IN SQL EDITOR)
-- ============================================================================
-- Steps:
-- 1. In Supabase Dashboard -> Authentication -> Users -> "Add user" -> "Create new user",
--    create your admin user with email: laidbyrichystudio@gmail.com
--    (keep "Auto Confirm User" toggled ON).
-- 2. Paste and run this script in Supabase Dashboard -> SQL Editor.
-- 3. Sign in at /admin on your deployed Vercel site.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.is_studio_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_profiles
    WHERE auth_user_id = auth.uid()
      AND is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_profiles
    WHERE auth_user_id = auth.uid()
      AND role = 'super_admin'
      AND is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.studio_has_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_profiles
    WHERE is_active = TRUE
  );
$$;

CREATE OR REPLACE FUNCTION public.sync_my_admin_profile()
RETURNS TABLE (
  id BIGINT,
  email TEXT,
  full_name TEXT,
  role TEXT,
  is_active BOOLEAN,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_email TEXT;
  v_confirmed BOOLEAN := FALSE;
BEGIN
  IF v_uid IS NULL THEN
    RETURN;
  END IF;

  SELECT u.email, (u.email_confirmed_at IS NOT NULL OR u.confirmed_at IS NOT NULL)
  INTO v_email, v_confirmed
  FROM auth.users u
  WHERE u.id = v_uid;

  IF NOT COALESCE(v_confirmed, FALSE) OR v_email IS NULL THEN
    RETURN;
  END IF;

  UPDATE public.admin_profiles ap
  SET auth_user_id = v_uid,
      last_login_at = NOW()
  WHERE ap.is_active = TRUE
    AND (
      ap.auth_user_id = v_uid
      OR (ap.auth_user_id IS NULL AND LOWER(ap.email) = LOWER(v_email))
    );

  RETURN QUERY
  SELECT ap.id, ap.email, ap.full_name, ap.role, ap.is_active, ap.last_login_at, ap.created_at
  FROM public.admin_profiles ap
  WHERE ap.auth_user_id = v_uid
  LIMIT 1;
END;
$$;

CREATE OR REPLACE FUNCTION public.claim_initial_studio_admin(full_name_input TEXT DEFAULT 'Studio Owner')
RETURNS TABLE (
  id BIGINT,
  email TEXT,
  full_name TEXT,
  role TEXT,
  is_active BOOLEAN,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_email TEXT;
  v_confirmed BOOLEAN := FALSE;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  SELECT u.email, (u.email_confirmed_at IS NOT NULL OR u.confirmed_at IS NOT NULL)
  INTO v_email, v_confirmed
  FROM auth.users u
  WHERE u.id = v_uid;

  IF NOT COALESCE(v_confirmed, FALSE) OR v_email IS NULL THEN
    RAISE EXCEPTION 'Confirmed email authentication required';
  END IF;

  IF EXISTS (SELECT 1 FROM public.admin_profiles WHERE is_active = TRUE) THEN
    RETURN QUERY SELECT * FROM public.sync_my_admin_profile();
    RETURN;
  END IF;

  INSERT INTO public.admin_profiles (
    auth_user_id, email, full_name, password_hash, role, is_active, last_login_at
  ) VALUES (
    v_uid,
    LOWER(v_email),
    COALESCE(NULLIF(TRIM(full_name_input), ''), 'Studio Owner'),
    '',
    'super_admin',
    TRUE,
    NOW()
  )
  ON CONFLICT (email) DO UPDATE
    SET auth_user_id = v_uid,
        role = 'super_admin',
        is_active = TRUE,
        last_login_at = NOW();

  RETURN QUERY
  SELECT ap.id, ap.email, ap.full_name, ap.role, ap.is_active, ap.last_login_at, ap.created_at
  FROM public.admin_profiles ap
  WHERE ap.auth_user_id = v_uid
  LIMIT 1;
END;
$$;

REVOKE ALL ON FUNCTION public.studio_has_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.studio_has_admin() TO anon, authenticated;

REVOKE ALL ON FUNCTION public.sync_my_admin_profile() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.sync_my_admin_profile() TO authenticated;

REVOKE ALL ON FUNCTION public.claim_initial_studio_admin(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_initial_studio_admin(TEXT) TO authenticated;

-- Missing admin RLS policies for activity logs & super_admin management
DROP POLICY IF EXISTS "Admins read own or manage profiles" ON public.admin_profiles;
CREATE POLICY "Admins read own or manage profiles" ON public.admin_profiles
  FOR SELECT TO authenticated USING (public.is_studio_admin());

DROP POLICY IF EXISTS "Super admins manage admin_profiles" ON public.admin_profiles;
CREATE POLICY "Super admins manage admin_profiles" ON public.admin_profiles
  FOR ALL TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "Admins read activity_logs" ON public.activity_logs;
CREATE POLICY "Admins read activity_logs" ON public.activity_logs
  FOR SELECT TO authenticated USING (public.is_studio_admin());

DROP POLICY IF EXISTS "Admins insert activity_logs" ON public.activity_logs;
CREATE POLICY "Admins insert activity_logs" ON public.activity_logs
  FOR INSERT TO authenticated WITH CHECK (public.is_studio_admin());

-- Authorize Super Admin profile and automatically link matching Supabase Auth user if present
INSERT INTO public.admin_profiles (
  auth_user_id,
  email,
  full_name,
  password_hash,
  role,
  is_active
)
SELECT
  (SELECT id FROM auth.users WHERE LOWER(email) = 'laidbyrichystudio@gmail.com' LIMIT 1),
  'laidbyrichystudio@gmail.com',
  'Laidby Richy Studio Admin',
  '',
  'super_admin',
  TRUE
ON CONFLICT (email) DO UPDATE
  SET auth_user_id = COALESCE(
        public.admin_profiles.auth_user_id,
        (SELECT id FROM auth.users WHERE LOWER(email) = 'laidbyrichystudio@gmail.com' LIMIT 1)
      ),
      role = 'super_admin',
      is_active = TRUE;
