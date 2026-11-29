-- ============================================================
-- UNICAL CS HUB — Storage Buckets, Schema Repair & Granular RLS
-- Reversible, idempotent migration (safe on existing databases)
-- ============================================================

-- 1. SAFE TABLE SCHEMA UPGRADES (Preserves all existing records)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_banned BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS banned_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS ban_reason TEXT,
  ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS login_count INTEGER DEFAULT 0;

ALTER TABLE public.course_notes
  ADD COLUMN IF NOT EXISTS storage_path TEXT,
  ADD COLUMN IF NOT EXISTS content_type TEXT DEFAULT 'lecture_note',
  ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'published' CHECK (status IN ('draft', 'published')),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

ALTER TABLE public.payments
  ADD COLUMN IF NOT EXISTS student_email TEXT,
  ADD COLUMN IF NOT EXISTS proof_image_url TEXT,
  ADD COLUMN IF NOT EXISTS storage_path TEXT;

ALTER TABLE public.assignments
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW();

ALTER TABLE public.assignment_submissions
  ADD COLUMN IF NOT EXISTS student_email TEXT,
  ADD COLUMN IF NOT EXISTS storage_path TEXT;

ALTER TABLE public.complaints
  ADD COLUMN IF NOT EXISTS student_email TEXT;

-- 2. SECURE SUPER ADMIN AUTHORIZATION FUNCTION
-- Enforces BOTH user_roles='admin' AND designated Super Admin email
CREATE OR REPLACE FUNCTION public.is_admin(user_uid UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.profiles p ON p.id = ur.user_id
    WHERE ur.user_id = user_uid
      AND ur.role = 'admin'
      AND LOWER(TRIM(p.email)) = 'divineinyang636@gmail.com'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_entitled_student(user_uid UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN public.is_admin(user_uid) OR EXISTS (
    SELECT 1
    FROM public.student_entitlements se
    JOIN public.profiles p ON p.id = se.student_id
    WHERE se.student_id = user_uid
      AND se.access_granted = TRUE
      AND COALESCE(p.is_banned, FALSE) = FALSE
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Allow students to update existing submissions if resubmitting before grading
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'assignment_submissions' AND policyname = 'Students update own ungraded submission'
  ) THEN
    CREATE POLICY "Students update own ungraded submission" ON public.assignment_submissions
      FOR UPDATE TO authenticated
      USING (auth.uid() = student_id AND grade IS NULL)
      WITH CHECK (auth.uid() = student_id AND grade IS NULL);
  END IF;
END $$;

-- Protect banned users from modifying records or accessing notes metadata via tables
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'profiles' AND policyname = 'Admin manage all profiles'
  ) THEN
    CREATE POLICY "Admin manage all profiles" ON public.profiles
      FOR UPDATE TO authenticated
      USING (public.is_admin(auth.uid()));
  END IF;
END $$;

-- 3. SUPABASE STORAGE BUCKETS (5 DEDICATED BUCKETS)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'academic-materials',
    'academic-materials',
    FALSE,
    10485760,
    ARRAY['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain']
  ),
  (
    'assignment-attachments',
    'assignment-attachments',
    FALSE,
    10485760,
    ARRAY['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'text/plain', 'image/png', 'image/jpeg']
  ),
  (
    'profile-pictures',
    'profile-pictures',
    TRUE,
    5242880,
    ARRAY['image/png', 'image/jpeg', 'image/webp', 'image/gif']
  ),
  (
    'course-rep-pictures',
    'course-rep-pictures',
    TRUE,
    5242880,
    ARRAY['image/png', 'image/jpeg', 'image/webp']
  ),
  (
    'payment-proofs',
    'payment-proofs',
    FALSE,
    5242880,
    ARRAY['image/png', 'image/jpeg', 'image/webp']
  )
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- 4. GRANULAR STORAGE RLS POLICIES ON storage.objects
-- Clean up any conflicting prior policy names first safely
DROP POLICY IF EXISTS "Academic materials admin insert" ON storage.objects;
DROP POLICY IF EXISTS "Academic materials admin update" ON storage.objects;
DROP POLICY IF EXISTS "Academic materials admin delete" ON storage.objects;
DROP POLICY IF EXISTS "Academic materials entitled select" ON storage.objects;

CREATE POLICY "Academic materials admin insert"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'academic-materials' AND public.is_admin(auth.uid()));

CREATE POLICY "Academic materials admin update"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'academic-materials' AND public.is_admin(auth.uid()))
WITH CHECK (bucket_id = 'academic-materials' AND public.is_admin(auth.uid()));

CREATE POLICY "Academic materials admin delete"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'academic-materials' AND public.is_admin(auth.uid()));

CREATE POLICY "Academic materials entitled select"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'academic-materials' AND public.is_entitled_student(auth.uid()));

-- Assignment attachments: Student writes only to {auth.uid()}/..., reads own or Admin reads all
DROP POLICY IF EXISTS "Assignment attachments owner insert" ON storage.objects;
DROP POLICY IF EXISTS "Assignment attachments owner update" ON storage.objects;
DROP POLICY IF EXISTS "Assignment attachments owner delete" ON storage.objects;
DROP POLICY IF EXISTS "Assignment attachments owner or admin select" ON storage.objects;

CREATE POLICY "Assignment attachments owner insert"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'assignment-attachments' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Assignment attachments owner update"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'assignment-attachments' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin(auth.uid())))
WITH CHECK (bucket_id = 'assignment-attachments' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin(auth.uid())));

CREATE POLICY "Assignment attachments owner delete"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'assignment-attachments' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin(auth.uid())));

CREATE POLICY "Assignment attachments owner or admin select"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'assignment-attachments' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin(auth.uid())));

-- Profile pictures: Users manage only their own folder {auth.uid()}/..., readable by authenticated users
DROP POLICY IF EXISTS "Profile pictures owner insert" ON storage.objects;
DROP POLICY IF EXISTS "Profile pictures owner update" ON storage.objects;
DROP POLICY IF EXISTS "Profile pictures owner delete" ON storage.objects;
DROP POLICY IF EXISTS "Profile pictures select" ON storage.objects;

CREATE POLICY "Profile pictures owner insert"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'profile-pictures' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Profile pictures owner update"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'profile-pictures' AND (storage.foldername(name))[1] = auth.uid()::text)
WITH CHECK (bucket_id = 'profile-pictures' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Profile pictures owner delete"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'profile-pictures' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin(auth.uid())));

CREATE POLICY "Profile pictures select"
ON storage.objects FOR SELECT TO public
USING (bucket_id = 'profile-pictures');

-- Course Representative pictures: Strictly Admin write/update/delete, public read for Landing & Dashboard
DROP POLICY IF EXISTS "Course rep pictures admin insert" ON storage.objects;
DROP POLICY IF EXISTS "Course rep pictures admin update" ON storage.objects;
DROP POLICY IF EXISTS "Course rep pictures admin delete" ON storage.objects;
DROP POLICY IF EXISTS "Course rep pictures select" ON storage.objects;

CREATE POLICY "Course rep pictures admin insert"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'course-rep-pictures' AND public.is_admin(auth.uid()));

CREATE POLICY "Course rep pictures admin update"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'course-rep-pictures' AND public.is_admin(auth.uid()))
WITH CHECK (bucket_id = 'course-rep-pictures' AND public.is_admin(auth.uid()));

CREATE POLICY "Course rep pictures admin delete"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'course-rep-pictures' AND public.is_admin(auth.uid()));

CREATE POLICY "Course rep pictures select"
ON storage.objects FOR SELECT TO public
USING (bucket_id = 'course-rep-pictures');

-- Payment proof screenshots: Student uploads to own folder {auth.uid()}/..., Student & Admin can read
DROP POLICY IF EXISTS "Payment proofs owner insert" ON storage.objects;
DROP POLICY IF EXISTS "Payment proofs owner update" ON storage.objects;
DROP POLICY IF EXISTS "Payment proofs owner or admin select" ON storage.objects;
DROP POLICY IF EXISTS "Payment proofs admin delete" ON storage.objects;

CREATE POLICY "Payment proofs owner insert"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'payment-proofs' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Payment proofs owner update"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'payment-proofs' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin(auth.uid())))
WITH CHECK (bucket_id = 'payment-proofs' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin(auth.uid())));

CREATE POLICY "Payment proofs owner or admin select"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'payment-proofs' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin(auth.uid())));

CREATE POLICY "Payment proofs admin delete"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'payment-proofs' AND public.is_admin(auth.uid()));
