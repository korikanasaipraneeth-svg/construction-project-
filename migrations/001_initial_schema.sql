-- Migration 001: Initial Enterprise Schema for Anuradha Construction Portal
-- PostgreSQL 18+

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Automatic updated_at trigger function
CREATE OR REPLACE FUNCTION set_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 1. RBAC Roles & Permissions
CREATE TABLE IF NOT EXISTS roles (
  id SMALLSERIAL PRIMARY KEY,
  name VARCHAR(40) NOT NULL UNIQUE,
  description TEXT NOT NULL,
  is_system BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS permissions (
  id SMALLSERIAL PRIMARY KEY,
  code VARCHAR(80) NOT NULL UNIQUE,
  description TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id SMALLINT NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id SMALLINT NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

-- 2. Core Users Table
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL,
  password_hash TEXT NOT NULL,
  account_type VARCHAR(20) NOT NULL CHECK (account_type IN ('customer', 'vendor', 'staff')),
  role_id SMALLINT NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
  full_name VARCHAR(150) NOT NULL,
  phone VARCHAR(30),
  email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  mfa_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  mfa_method VARCHAR(20) NOT NULL DEFAULT 'email_otp' CHECK (mfa_method IN ('email_otp', 'none')),
  failed_login_attempts INTEGER NOT NULL DEFAULT 0 CHECK (failed_login_attempts >= 0),
  locked_until TIMESTAMPTZ,
  last_login_at TIMESTAMPTZ,
  last_login_ip VARCHAR(64),
  password_changed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email_lower ON users (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_users_role_id ON users (role_id);
CREATE INDEX IF NOT EXISTS idx_users_account_type ON users (account_type);

DROP TRIGGER IF EXISTS trg_users_updated_at ON users;
CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 3. Customer KYC Profile
CREATE TABLE IF NOT EXISTS customer_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  govt_id_masked VARCHAR(32),
  govt_id_hash CHAR(64),
  residence_type VARCHAR(80) NOT NULL DEFAULT 'Resident Indian (Domestic)',
  property_interest VARCHAR(100) NOT NULL DEFAULT 'Luxury Villas & Estates',
  kyc_status VARCHAR(24) NOT NULL DEFAULT 'pending' CHECK (kyc_status IN ('pending', 'verified', 'rejected')),
  consent_rera_terms BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_customer_govt_id_hash
  ON customer_profiles (govt_id_hash)
  WHERE govt_id_hash IS NOT NULL;

DROP TRIGGER IF EXISTS trg_customer_profiles_updated_at ON customer_profiles;
CREATE TRIGGER trg_customer_profiles_updated_at
  BEFORE UPDATE ON customer_profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 4. Vendor B2B Compliance Profile
CREATE TABLE IF NOT EXISTS vendor_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  company_name VARCHAR(200) NOT NULL,
  authorized_signatory VARCHAR(150) NOT NULL,
  gstin VARCHAR(15) NOT NULL,
  cin_msme VARCHAR(40),
  vendor_category VARCHAR(120) NOT NULL,
  annual_turnover VARCHAR(60) NOT NULL,
  compliance_status VARCHAR(24) NOT NULL DEFAULT 'pending_review' CHECK (compliance_status IN ('pending_review', 'approved', 'suspended')),
  consent_safety_code BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_vendor_gstin_upper ON vendor_profiles (UPPER(gstin));

DROP TRIGGER IF EXISTS trg_vendor_profiles_updated_at ON vendor_profiles;
CREATE TRIGGER trg_vendor_profiles_updated_at
  BEFORE UPDATE ON vendor_profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 5. Sessions & Refresh Token Rotation Table
CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  session_token_hash CHAR(64) NOT NULL UNIQUE,
  refresh_token_hash CHAR(64) NOT NULL UNIQUE,
  token_family_id UUID NOT NULL,
  csrf_token CHAR(64) NOT NULL,
  user_agent VARCHAR(512),
  ip_address VARCHAR(64),
  mfa_verified BOOLEAN NOT NULL DEFAULT FALSE,
  expires_at TIMESTAMPTZ NOT NULL,
  refresh_expires_at TIMESTAMPTZ NOT NULL,
  last_activity_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ,
  revoke_reason VARCHAR(120),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_family_id ON sessions (token_family_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions (expires_at);

-- 6. Single-Use Cryptographic OTP Tokens
CREATE TABLE IF NOT EXISTS otp_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  email VARCHAR(255) NOT NULL,
  purpose VARCHAR(32) NOT NULL CHECK (purpose IN ('password_reset', 'email_verification', 'login_mfa')),
  code_hash CHAR(64) NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 5 CHECK (max_attempts > 0),
  used_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  ip_address VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_otp_email_purpose_created ON otp_tokens (LOWER(email), purpose, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_otp_expires_at ON otp_tokens (expires_at);

-- 7. Architectural Projects Catalog
CREATE TABLE IF NOT EXISTS projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug VARCHAR(100) NOT NULL UNIQUE,
  category VARCHAR(64) NOT NULL,
  title VARCHAR(200) NOT NULL,
  tagline TEXT NOT NULL,
  location VARCHAR(150) NOT NULL,
  units VARCHAR(100) NOT NULL,
  area VARCHAR(100) NOT NULL,
  floors VARCHAR(100) NOT NULL,
  status VARCHAR(120) NOT NULL,
  badge VARCHAR(80) NOT NULL,
  image_url TEXT NOT NULL,
  blueprint TEXT NOT NULL,
  highlights JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_featured BOOLEAN NOT NULL DEFAULT TRUE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_projects_category ON projects (category);
CREATE INDEX IF NOT EXISTS idx_projects_display_order ON projects (display_order);

DROP TRIGGER IF EXISTS trg_projects_updated_at ON projects;
CREATE TRIGGER trg_projects_updated_at
  BEFORE UPDATE ON projects
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 8. 3D Masterplan Buildings
CREATE TABLE IF NOT EXISTS masterplan_buildings (
  id VARCHAR(64) PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  role_label VARCHAR(180) NOT NULL,
  floors VARCHAR(80) NOT NULL,
  units VARCHAR(120) NOT NULL,
  area VARCHAR(120) NOT NULL,
  status VARCHAR(120) NOT NULL,
  green_rating VARCHAR(120) NOT NULL,
  coords JSONB NOT NULL,
  camera_pos JSONB NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 0
);

-- 9. Private Consultation Inquiries
CREATE TABLE IF NOT EXISTS consultations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference_code VARCHAR(32) NOT NULL UNIQUE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(255) NOT NULL,
  phone VARCHAR(30),
  project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
  project_name VARCHAR(200) NOT NULL,
  consultation_type VARCHAR(80) NOT NULL,
  message TEXT,
  status VARCHAR(24) NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'scheduled', 'in_review', 'completed', 'cancelled')),
  assigned_advisor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_consultations_user_id ON consultations (user_id);
CREATE INDEX IF NOT EXISTS idx_consultations_email_lower ON consultations (LOWER(email));
CREATE INDEX IF NOT EXISTS idx_consultations_status ON consultations (status);
CREATE INDEX IF NOT EXISTS idx_consultations_created_at ON consultations (created_at DESC);

DROP TRIGGER IF EXISTS trg_consultations_updated_at ON consultations;
CREATE TRIGGER trg_consultations_updated_at
  BEFORE UPDATE ON consultations
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 10. KYC / Vendor / Architectural Document Uploads
CREATE TABLE IF NOT EXISTS documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  original_filename VARCHAR(255) NOT NULL,
  stored_filename VARCHAR(255) NOT NULL UNIQUE,
  mime_type VARCHAR(100) NOT NULL,
  size_bytes INTEGER NOT NULL CHECK (size_bytes > 0),
  sha256_checksum CHAR(64) NOT NULL,
  category VARCHAR(40) NOT NULL CHECK (category IN ('kyc_id', 'vendor_gst', 'vendor_cin', 'architectural_brief')),
  status VARCHAR(24) NOT NULL DEFAULT 'pending_review' CHECK (status IN ('pending_review', 'verified', 'rejected')),
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_documents_user_id ON documents (user_id);
CREATE INDEX IF NOT EXISTS idx_documents_status ON documents (status);

DROP TRIGGER IF EXISTS trg_documents_updated_at ON documents;
CREATE TRIGGER trg_documents_updated_at
  BEFORE UPDATE ON documents
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 11. User Notifications
CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title VARCHAR(180) NOT NULL,
  message TEXT NOT NULL,
  type VARCHAR(32) NOT NULL DEFAULT 'info' CHECK (type IN ('info', 'security', 'consultation', 'compliance')),
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON notifications (user_id, is_read, created_at DESC);

-- 12. Persistent Rate Limiting Buckets
CREATE TABLE IF NOT EXISTS rate_limit_buckets (
  bucket_key VARCHAR(255) PRIMARY KEY,
  count INTEGER NOT NULL DEFAULT 1 CHECK (count >= 0),
  reset_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_reset_at ON rate_limit_buckets (reset_at);

-- 13. Tamper-Resistant Security Audit Log (Append-Only for Application Role)
CREATE TABLE IF NOT EXISTS security_audit_logs (
  id BIGSERIAL PRIMARY KEY,
  event_type VARCHAR(80) NOT NULL,
  severity VARCHAR(16) NOT NULL DEFAULT 'info' CHECK (severity IN ('info', 'warning', 'critical')),
  actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  actor_email VARCHAR(255),
  target_resource VARCHAR(80),
  target_id VARCHAR(120),
  ip_address VARCHAR(64),
  user_agent VARCHAR(512),
  status VARCHAR(20) NOT NULL CHECK (status IN ('success', 'failure', 'blocked')),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_created_at ON security_audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_actor_user_id ON security_audit_logs (actor_user_id);
CREATE INDEX IF NOT EXISTS idx_audit_event_type ON security_audit_logs (event_type);
CREATE INDEX IF NOT EXISTS idx_audit_severity ON security_audit_logs (severity);

-- 14. Seed System Roles & Permissions
INSERT INTO roles (name, description, is_system)
VALUES
  ('customer', 'Verified private client / investor with KYC portal access', TRUE),
  ('vendor', 'B2B supplier or contracting firm with compliance & tender access', TRUE),
  ('advisor', 'Architectural advisor handling consultation assignments', TRUE),
  ('admin', 'System security & operations administrator', TRUE)
ON CONFLICT (name) DO NOTHING;

INSERT INTO permissions (code, description)
VALUES
  ('portal:read', 'Access authenticated client or vendor portal'),
  ('consultations:create', 'Create consultation requests'),
  ('consultations:read_own', 'View own consultation requests'),
  ('consultations:read_all', 'View all consultation requests across clients'),
  ('consultations:manage', 'Assign and update status of any consultation'),
  ('projects:read', 'Read architectural projects catalog'),
  ('projects:manage', 'Create and update architectural projects'),
  ('documents:upload', 'Upload KYC or compliance documents'),
  ('documents:read_own', 'View and download own uploaded documents'),
  ('documents:manage', 'Review and verify all user documents'),
  ('users:read_all', 'List registered user accounts and profiles'),
  ('users:manage_roles', 'Change user roles, active state, and lock status'),
  ('audit:read', 'View security audit logs and monitoring metrics')
ON CONFLICT (code) DO NOTHING;

-- Map permissions to roles
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'customer' AND p.code IN (
  'portal:read', 'consultations:create', 'consultations:read_own', 'projects:read', 'documents:upload', 'documents:read_own'
)
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'vendor' AND p.code IN (
  'portal:read', 'consultations:create', 'consultations:read_own', 'projects:read', 'documents:upload', 'documents:read_own'
)
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'advisor' AND p.code IN (
  'portal:read', 'consultations:create', 'consultations:read_own', 'consultations:read_all', 'consultations:manage', 'projects:read', 'documents:upload', 'documents:read_own'
)
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'admin'
ON CONFLICT DO NOTHING;
