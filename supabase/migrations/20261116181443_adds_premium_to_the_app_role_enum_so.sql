-- Add 'premium' to the app_role enum so the payments webhook can grant it
-- to paying members. Existing roles (admin, moderator, user) are unaffected.
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'premium';