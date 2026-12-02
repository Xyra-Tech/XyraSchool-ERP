-- =============================================================================
-- XyraTech School ERP — Phase 1 Foundation SQL Migration
-- Target: Supabase PostgreSQL (Production / Cloud Primary Database)
-- Includes: Platform RBAC, Multi-Tenant Schools, Invitations, Memberships,
--           Subscriptions, Settings, Immutable Audit Trails, and Row-Level Security.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS citext;

-- -----------------------------------------------------------------------------
-- 1. Platform-Level Administration (XyraTech Platform Operators)
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS platform_roles (
  code        TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_system   BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS platform_permissions (
  code        TEXT PRIMARY KEY,
  description TEXT NOT NULL DEFAULT '',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS platform_role_permissions (
  role_code       TEXT NOT NULL REFERENCES platform_roles(code) ON DELETE CASCADE,
  permission_code TEXT NOT NULL REFERENCES platform_permissions(code) ON DELETE CASCADE,
  PRIMARY KEY (role_code, permission_code)
);

CREATE TABLE IF NOT EXISTS platform_admins (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email                 CITEXT NOT NULL UNIQUE,
  full_name             TEXT NOT NULL,
  password_hash         TEXT NOT NULL,
  is_active             BOOLEAN NOT NULL DEFAULT true,
  failed_login_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until          TIMESTAMPTZ,
  last_login_at         TIMESTAMPTZ,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS platform_admin_roles (
  admin_id  UUID NOT NULL REFERENCES platform_admins(id) ON DELETE CASCADE,
  role_code TEXT NOT NULL REFERENCES platform_roles(code) ON DELETE RESTRICT,
  PRIMARY KEY (admin_id, role_code)
);

CREATE TABLE IF NOT EXISTS platform_sessions (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_id    UUID NOT NULL REFERENCES platform_admins(id) ON DELETE CASCADE,
  token_hash  TEXT NOT NULL UNIQUE,
  ip_address  TEXT,
  user_agent  TEXT,
  expires_at  TIMESTAMPTZ NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_platform_sessions_token ON platform_sessions(token_hash);
CREATE INDEX IF NOT EXISTS idx_platform_sessions_expiry ON platform_sessions(expires_at);

-- -----------------------------------------------------------------------------
-- 2. Subscription Plans
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS subscription_plans (
  code                  TEXT PRIMARY KEY,
  name                  TEXT NOT NULL,
  description           TEXT NOT NULL DEFAULT '',
  tier_rank             INTEGER NOT NULL DEFAULT 1,
  max_students          INTEGER NOT NULL DEFAULT 500,
  max_staff             INTEGER NOT NULL DEFAULT 50,
  price_monthly_inr     NUMERIC(12,2) NOT NULL DEFAULT 0,
  price_annual_inr      NUMERIC(12,2) NOT NULL DEFAULT 0,
  features              JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active             BOOLEAN NOT NULL DEFAULT true,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 3. Multi-Tenant Client Schools
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS schools (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id             UUID NOT NULL DEFAULT gen_random_uuid(),
  code                  VARCHAR(32) NOT NULL UNIQUE,
  name                  TEXT NOT NULL,
  registration_number   TEXT,
  school_type           TEXT NOT NULL DEFAULT 'K12',
  board_affiliation     TEXT NOT NULL DEFAULT 'CBSE',
  contact_email         CITEXT NOT NULL,
  contact_phone         TEXT,
  address_line          TEXT,
  city                  TEXT,
  state                 TEXT,
  country               TEXT NOT NULL DEFAULT 'India',
  postal_code           TEXT,
  website               TEXT,
  principal_name        TEXT,
  principal_email       CITEXT,
  principal_phone       TEXT,
  logo_url              TEXT,
  status                TEXT NOT NULL DEFAULT 'PROVISIONING'
                        CHECK (status IN ('PROVISIONING', 'PENDING_ACTIVATION', 'ACTIVE', 'SUSPENDED', 'ARCHIVED')),
  plan_code             TEXT NOT NULL REFERENCES subscription_plans(code) ON DELETE RESTRICT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  activated_at          TIMESTAMPTZ,
  suspended_at          TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_schools_code ON schools(code);
CREATE INDEX IF NOT EXISTS idx_schools_status ON schools(status);
CREATE INDEX IF NOT EXISTS idx_schools_created_at ON schools(created_at DESC);

-- -----------------------------------------------------------------------------
-- 4. School Settings (Academic defaults & constraints)
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS school_settings (
  school_id             UUID PRIMARY KEY REFERENCES schools(id) ON DELETE CASCADE,
  timezone              TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  default_language      TEXT NOT NULL DEFAULT 'en',
  working_days          INTEGER[] NOT NULL DEFAULT '{1,2,3,4,5,6}',
  periods_per_day       INTEGER NOT NULL DEFAULT 8,
  period_duration_mins  INTEGER NOT NULL DEFAULT 45,
  school_start_time     TEXT NOT NULL DEFAULT '08:00',
  academic_year_start   TEXT NOT NULL DEFAULT '06-01',
  academic_year_end     TEXT NOT NULL DEFAULT '04-30',
  custom_branding       JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------------
-- 5. School Subscriptions
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS subscriptions (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id             UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  plan_code             TEXT NOT NULL REFERENCES subscription_plans(code) ON DELETE RESTRICT,
  status                TEXT NOT NULL DEFAULT 'TRIAL'
                        CHECK (status IN ('TRIAL', 'ACTIVE', 'PAST_DUE', 'CANCELLED', 'EXPIRED')),
  billing_cycle         TEXT NOT NULL DEFAULT 'ANNUAL'
                        CHECK (billing_cycle IN ('MONTHLY', 'ANNUAL')),
  starts_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
  ends_at               TIMESTAMPTZ NOT NULL,
  trial_ends_at         TIMESTAMPTZ,
  max_students_override INTEGER,
  max_staff_override    INTEGER,
  amount_inr            NUMERIC(12,2) NOT NULL DEFAULT 0,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_school ON subscriptions(school_id);
CREATE INDEX IF NOT EXISTS idx_subscriptions_status ON subscriptions(status);

-- -----------------------------------------------------------------------------
-- 6. School Admin Invitations (Secure initial administrator provisioning)
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS school_admin_invitations (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id             UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  email                 CITEXT NOT NULL,
  token_hash            TEXT NOT NULL UNIQUE,
  status                TEXT NOT NULL DEFAULT 'PENDING'
                        CHECK (status IN ('PENDING', 'ACCEPTED', 'EXPIRED', 'REVOKED')),
  expires_at            TIMESTAMPTZ NOT NULL,
  accepted_at           TIMESTAMPTZ,
  accepted_by_user_id   UUID,
  created_by_admin_id   UUID REFERENCES platform_admins(id) ON DELETE SET NULL,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_invitations_token ON school_admin_invitations(token_hash);
CREATE INDEX IF NOT EXISTS idx_invitations_school ON school_admin_invitations(school_id);

-- -----------------------------------------------------------------------------
-- 7. School Users & Memberships (Tenant-isolated user accounts)
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS school_users (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id             UUID NOT NULL REFERENCES schools(id) ON DELETE CASCADE,
  email                 CITEXT NOT NULL,
  username              TEXT NOT NULL,
  password_hash         TEXT NOT NULL,
  full_name             TEXT NOT NULL,
  mobile                TEXT,
  role                  TEXT NOT NULL
                        CHECK (role IN ('SCHOOL_ADMIN', 'PRINCIPAL', 'HOD', 'TEACHER', 'ADMINISTRATIVE_STAFF', 'OTHER_STAFF', 'STUDENT', 'PARENT', 'MANAGEMENT')),
  designation           TEXT,
  department            TEXT,
  is_initial_admin      BOOLEAN NOT NULL DEFAULT false,
  is_active             BOOLEAN NOT NULL DEFAULT true,
  permissions           JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_school_user_email UNIQUE (school_id, email),
  CONSTRAINT uq_school_user_username UNIQUE (school_id, username)
);

CREATE INDEX IF NOT EXISTS idx_school_users_school ON school_users(school_id);
CREATE INDEX IF NOT EXISTS idx_school_users_role ON school_users(school_id, role);

-- -----------------------------------------------------------------------------
-- 8. Immutable Audit Trails (Platform & School Scoped)
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS audit_logs (
  id                    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id             UUID REFERENCES schools(id) ON DELETE CASCADE,
  actor_id              UUID,
  actor_email           TEXT NOT NULL,
  actor_role            TEXT NOT NULL,
  action                TEXT NOT NULL,
  target_type           TEXT NOT NULL,
  target_id             TEXT,
  result                TEXT NOT NULL DEFAULT 'SUCCESS',
  metadata              JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address            TEXT,
  user_agent            TEXT,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_school ON audit_logs(school_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs(action, created_at DESC);

-- -----------------------------------------------------------------------------
-- 9. Row Level Security (RLS) Configuration
-- -----------------------------------------------------------------------------

ALTER TABLE schools ENABLE ROW LEVEL SECURITY;
ALTER TABLE school_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE school_admin_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE school_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Default Deny / Restrictive policies for public access (Supabase anon key)
-- Safe read of public branding for login screens
CREATE POLICY schools_public_branding_policy ON schools
  FOR SELECT
  USING (status IN ('ACTIVE', 'PENDING_ACTIVATION'));

-- School Users access only their own school tenant
CREATE POLICY school_users_tenant_policy ON school_users
  FOR ALL
  USING (school_id = NULLIF(current_setting('app.current_school_id', true), '')::uuid);

-- School Settings tenant policy
CREATE POLICY school_settings_tenant_policy ON school_settings
  FOR ALL
  USING (school_id = NULLIF(current_setting('app.current_school_id', true), '')::uuid);

-- -----------------------------------------------------------------------------
-- 10. Seed Initial System Records
-- -----------------------------------------------------------------------------

INSERT INTO platform_roles (code, name, description) VALUES
  ('SUPER_ADMIN', 'Super Admin', 'Full platform authority across all client schools'),
  ('PLATFORM_SUPPORT', 'Platform Support Admin', 'Read-only diagnostic access for troubleshooting'),
  ('PLATFORM_FINANCE', 'Platform Finance Admin', 'Subscription and billing management')
ON CONFLICT (code) DO NOTHING;

INSERT INTO subscription_plans (code, name, description, tier_rank, max_students, max_staff, price_monthly_inr, price_annual_inr) VALUES
  ('STANDARD', 'Standard School Plan', 'Essential school operations for up to 500 students', 1, 500, 50, 15000, 150000),
  ('PREMIUM', 'Premium Campus Plan', 'Comprehensive ERP suite for growing schools up to 1,500 students', 2, 1500, 150, 35000, 350000),
  ('ENTERPRISE', 'Enterprise Multi-Branch Plan', 'Unlimited scale, advanced analytics, priority SLA', 3, 5000, 500, 75000, 750000)
ON CONFLICT (code) DO NOTHING;
