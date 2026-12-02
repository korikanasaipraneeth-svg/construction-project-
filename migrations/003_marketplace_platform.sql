-- Migration 003: Complete Role-Based Real Estate Marketplace Platform Schema
-- Preserves all existing tables and extends RBAC, Vendor Approval, Property Listings,
-- Wishlists, Enquiries, Leads, Appointments, Bookings, Support Queries, and Platform Settings.

-- 1. Extend users table with profile fields
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS avatar_url TEXT,
  ADD COLUMN IF NOT EXISTS address TEXT,
  ADD COLUMN IF NOT EXISTS city VARCHAR(100),
  ADD COLUMN IF NOT EXISTS state VARCHAR(100),
  ADD COLUMN IF NOT EXISTS pincode VARCHAR(20);

-- 2. Extend vendor_profiles with complete Admin approval workflow & real-estate vendor metadata
ALTER TABLE vendor_profiles
  ADD COLUMN IF NOT EXISTS approval_status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
  ADD COLUMN IF NOT EXISTS business_address TEXT,
  ADD COLUMN IF NOT EXISTS rera_registration VARCHAR(80),
  ADD COLUMN IF NOT EXISTS vendor_type VARCHAR(80) NOT NULL DEFAULT 'Property Developer / Owner',
  ADD COLUMN IF NOT EXISTS logo_url TEXT,
  ADD COLUMN IF NOT EXISTS identity_verified BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS rejection_reason TEXT,
  ADD COLUMN IF NOT EXISTS requested_documents JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS rejected_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS rejected_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS suspended_by UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ;

ALTER TABLE vendor_profiles
  DROP CONSTRAINT IF EXISTS chk_vendor_approval_status;
ALTER TABLE vendor_profiles
  ADD CONSTRAINT chk_vendor_approval_status
  CHECK (approval_status IN ('PENDING', 'APPROVED', 'REJECTED', 'DOCUMENTS_REQUIRED', 'SUSPENDED'));

-- Sync existing approved/suspended vendors into new approval_status column
UPDATE vendor_profiles
SET approval_status = CASE
  WHEN compliance_status = 'approved' THEN 'APPROVED'
  WHEN compliance_status = 'suspended' THEN 'SUSPENDED'
  ELSE 'PENDING'
END
WHERE approval_status = 'PENDING' AND compliance_status <> 'pending_review';

-- Relax vendor_category check/enum flexibility and widen gstin constraint if needed
ALTER TABLE vendor_profiles
  DROP CONSTRAINT IF EXISTS chk_vendor_profiles_gstin;

CREATE INDEX IF NOT EXISTS idx_vendor_approval_status ON vendor_profiles (approval_status);

-- 3. Expand documents.category allowed values while keeping existing categories intact
ALTER TABLE documents DROP CONSTRAINT IF EXISTS documents_category_check;
ALTER TABLE documents
  ADD CONSTRAINT documents_category_check CHECK (
    category IN (
      'kyc_id',
      'vendor_gst',
      'vendor_cin',
      'architectural_brief',
      'vendor_identity',
      'vendor_license',
      'property_ownership',
      'property_legal',
      'property_approval',
      'property_supporting',
      'property_media',
      'query_attachment',
      'booking_receipt',
      'avatar'
    )
  );

-- 4. Expand notifications.type and add link_url + metadata
ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notifications_type_check;
ALTER TABLE notifications
  ADD CONSTRAINT notifications_type_check CHECK (
    type IN (
      'info',
      'security',
      'consultation',
      'compliance',
      'enquiry',
      'appointment',
      'booking',
      'property',
      'vendor',
      'announcement',
      'query'
    )
  );
ALTER TABLE notifications
  ADD COLUMN IF NOT EXISTS link_url TEXT,
  ADD COLUMN IF NOT EXISTS metadata JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 5. Vendor Documents & Approval History
CREATE TABLE IF NOT EXISTS vendor_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  document_id UUID REFERENCES documents(id) ON DELETE SET NULL,
  doc_type VARCHAR(60) NOT NULL,
  title VARCHAR(200) NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'VERIFIED', 'REJECTED', 'RESUBMIT_REQUIRED')),
  reviewer_notes TEXT,
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vendor_documents_vendor ON vendor_documents (vendor_user_id);

DROP TRIGGER IF EXISTS trg_vendor_documents_updated_at ON vendor_documents;
CREATE TRIGGER trg_vendor_documents_updated_at
  BEFORE UPDATE ON vendor_documents
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS vendor_approval_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  previous_status VARCHAR(32),
  new_status VARCHAR(32) NOT NULL,
  action VARCHAR(40) NOT NULL,
  reason TEXT,
  requested_documents JSONB NOT NULL DEFAULT '[]'::jsonb,
  actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_vendor_approval_history_vendor ON vendor_approval_history (vendor_user_id, created_at DESC);

-- 6. Real Estate Marketplace Properties
CREATE TABLE IF NOT EXISTS properties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  property_code VARCHAR(32) NOT NULL UNIQUE,
  title VARCHAR(220) NOT NULL,
  slug VARCHAR(240) NOT NULL UNIQUE,
  category VARCHAR(64) NOT NULL CHECK (
    category IN (
      'Residential Lands',
      'Open Plots',
      'Apartments',
      'Flats',
      'Villas',
      'Residential Ventures',
      'Commercial Properties',
      'Agricultural Lands'
    )
  ),
  listing_purpose VARCHAR(32) NOT NULL DEFAULT 'SALE' CHECK (listing_purpose IN ('SALE', 'RENT', 'LEASE', 'JOINT_VENTURE')),
  property_type VARCHAR(80) NOT NULL,
  country VARCHAR(80) NOT NULL DEFAULT 'India',
  state VARCHAR(100) NOT NULL,
  district VARCHAR(100),
  city VARCHAR(100) NOT NULL,
  locality VARCHAR(150) NOT NULL,
  pincode VARCHAR(20),
  full_address TEXT NOT NULL,
  latitude DOUBLE PRECISION,
  longitude DOUBLE PRECISION,
  total_area NUMERIC(14, 2) NOT NULL CHECK (total_area > 0),
  area_unit VARCHAR(24) NOT NULL DEFAULT 'Sq.Ft',
  plot_dimensions VARCHAR(100),
  facing VARCHAR(40),
  bedrooms INTEGER CHECK (bedrooms IS NULL OR bedrooms >= 0),
  bathrooms INTEGER CHECK (bathrooms IS NULL OR bathrooms >= 0),
  floors VARCHAR(60),
  construction_status VARCHAR(80),
  specifications JSONB NOT NULL DEFAULT '{}'::jsonb,
  total_price NUMERIC(16, 2) NOT NULL CHECK (total_price >= 0),
  price_per_sqft NUMERIC(12, 2),
  negotiable BOOLEAN NOT NULL DEFAULT FALSE,
  maintenance_charges NUMERIC(12, 2),
  amenities JSONB NOT NULL DEFAULT '[]'::jsonb,
  description TEXT NOT NULL,
  highlights JSONB NOT NULL DEFAULT '[]'::jsonb,
  nearby_facilities JSONB NOT NULL DEFAULT '[]'::jsonb,
  status VARCHAR(32) NOT NULL DEFAULT 'DRAFT' CHECK (
    status IN (
      'DRAFT',
      'PENDING_APPROVAL',
      'APPROVED',
      'PUBLISHED',
      'REJECTED',
      'RESERVED',
      'SOLD',
      'RENTED',
      'SUSPENDED'
    )
  ),
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_reported BOOLEAN NOT NULL DEFAULT FALSE,
  report_reason TEXT,
  rejection_reason TEXT,
  requested_documents JSONB NOT NULL DEFAULT '[]'::jsonb,
  approved_by UUID REFERENCES users(id) ON DELETE SET NULL,
  approved_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  views_count INTEGER NOT NULL DEFAULT 0 CHECK (views_count >= 0),
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_properties_vendor_id ON properties (vendor_id);
CREATE INDEX IF NOT EXISTS idx_properties_status ON properties (status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_properties_category ON properties (category) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_properties_city ON properties (LOWER(city)) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_properties_price ON properties (total_price) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_properties_created_at ON properties (created_at DESC);

DROP TRIGGER IF EXISTS trg_properties_updated_at ON properties;
CREATE TRIGGER trg_properties_updated_at
  BEFORE UPDATE ON properties
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 7. Property Media, Documents, Approval History, and Recently Viewed
CREATE TABLE IF NOT EXISTS property_media (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  media_type VARCHAR(24) NOT NULL CHECK (media_type IN ('IMAGE', 'VIDEO', 'FLOOR_PLAN', 'BROCHURE')),
  url TEXT,
  document_id UUID REFERENCES documents(id) ON DELETE SET NULL,
  caption VARCHAR(200),
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  display_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_property_media_property ON property_media (property_id, display_order);

CREATE TABLE IF NOT EXISTS property_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  document_id UUID REFERENCES documents(id) ON DELETE CASCADE,
  doc_type VARCHAR(60) NOT NULL CHECK (doc_type IN ('OWNERSHIP', 'LEGAL', 'APPROVAL_CERTIFICATE', 'SUPPORTING')),
  title VARCHAR(200) NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'VERIFIED', 'REJECTED', 'RESUBMIT_REQUIRED')),
  reviewer_notes TEXT,
  reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_property_documents_property ON property_documents (property_id);

DROP TRIGGER IF EXISTS trg_property_documents_updated_at ON property_documents;
CREATE TRIGGER trg_property_documents_updated_at
  BEFORE UPDATE ON property_documents
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS property_approval_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  previous_status VARCHAR(32),
  new_status VARCHAR(32) NOT NULL,
  action VARCHAR(40) NOT NULL,
  reason TEXT,
  requested_documents JSONB NOT NULL DEFAULT '[]'::jsonb,
  actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_property_approval_history_prop ON property_approval_history (property_id, created_at DESC);

CREATE TABLE IF NOT EXISTS property_views (
  id BIGSERIAL PRIMARY KEY,
  property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  viewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_property_views_user ON property_views (user_id, viewed_at DESC);
CREATE INDEX IF NOT EXISTS idx_property_views_property ON property_views (property_id, viewed_at DESC);

-- 8. Wishlists
CREATE TABLE IF NOT EXISTS wishlists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  last_known_status VARCHAR(32),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, property_id)
);

CREATE INDEX IF NOT EXISTS idx_wishlists_user ON wishlists (user_id, created_at DESC);

-- 9. Enquiries, Messages, and Vendor Leads
CREATE TABLE IF NOT EXISTS enquiries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_code VARCHAR(32) NOT NULL UNIQUE,
  property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  vendor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject VARCHAR(200) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'RESPONDED', 'CLOSED', 'WITHDRAWN')),
  last_response_at TIMESTAMPTZ,
  last_response_preview TEXT,
  is_reported BOOLEAN NOT NULL DEFAULT FALSE,
  report_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_enquiries_user ON enquiries (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_enquiries_vendor ON enquiries (vendor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_enquiries_property ON enquiries (property_id);

DROP TRIGGER IF EXISTS trg_enquiries_updated_at ON enquiries;
CREATE TRIGGER trg_enquiries_updated_at
  BEFORE UPDATE ON enquiries
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS enquiry_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  enquiry_id UUID NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_role VARCHAR(24) NOT NULL,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_enquiry_messages_enquiry ON enquiry_messages (enquiry_id, created_at ASC);

CREATE TABLE IF NOT EXISTS leads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_code VARCHAR(32) NOT NULL UNIQUE,
  enquiry_id UUID UNIQUE REFERENCES enquiries(id) ON DELETE SET NULL,
  property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  vendor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  customer_name VARCHAR(150) NOT NULL,
  customer_email VARCHAR(255) NOT NULL,
  customer_phone VARCHAR(30),
  priority VARCHAR(16) NOT NULL DEFAULT 'MEDIUM' CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'URGENT')),
  status VARCHAR(24) NOT NULL DEFAULT 'NEW' CHECK (status IN ('NEW', 'CONTACTED', 'INTERESTED', 'NEGOTIATION', 'CONVERTED', 'LOST')),
  follow_up_date TIMESTAMPTZ,
  internal_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_leads_vendor ON leads (vendor_id, status, created_at DESC);

DROP TRIGGER IF EXISTS trg_leads_updated_at ON leads;
CREATE TRIGGER trg_leads_updated_at
  BEFORE UPDATE ON leads
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 10. Appointments & Slots
CREATE TABLE IF NOT EXISTS appointment_slots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  property_id UUID REFERENCES properties(id) ON DELETE CASCADE,
  slot_date DATE NOT NULL,
  time_slot VARCHAR(40) NOT NULL,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_appointment_slots_unique
  ON appointment_slots (vendor_id, COALESCE(property_id, '00000000-0000-0000-0000-000000000000'::uuid), slot_date, time_slot);

CREATE TABLE IF NOT EXISTS appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  appointment_code VARCHAR(32) NOT NULL UNIQUE,
  property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  vendor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  scheduled_date DATE NOT NULL,
  time_slot VARCHAR(40) NOT NULL,
  visit_message TEXT,
  status VARCHAR(24) NOT NULL DEFAULT 'REQUESTED' CHECK (
    status IN ('REQUESTED', 'CONFIRMED', 'RESCHEDULED', 'COMPLETED', 'CANCELLED', 'NO_SHOW')
  ),
  vendor_response_note TEXT,
  suggested_date DATE,
  suggested_time_slot VARCHAR(40),
  cancelled_by UUID REFERENCES users(id) ON DELETE SET NULL,
  cancel_reason TEXT,
  has_complaint BOOLEAN NOT NULL DEFAULT FALSE,
  complaint_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_appointments_user ON appointments (user_id, scheduled_date DESC);
CREATE INDEX IF NOT EXISTS idx_appointments_vendor ON appointments (vendor_id, scheduled_date DESC);
CREATE INDEX IF NOT EXISTS idx_appointments_status ON appointments (status);

-- Prevent double-booking of active time slots on the same property
CREATE UNIQUE INDEX IF NOT EXISTS idx_appointments_no_double_booking
  ON appointments (property_id, scheduled_date, time_slot)
  WHERE status IN ('REQUESTED', 'CONFIRMED', 'RESCHEDULED');

DROP TRIGGER IF EXISTS trg_appointments_updated_at ON appointments;
CREATE TRIGGER trg_appointments_updated_at
  BEFORE UPDATE ON appointments
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 11. Bookings
CREATE TABLE IF NOT EXISTS bookings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_code VARCHAR(32) NOT NULL UNIQUE,
  property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  vendor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  booking_amount NUMERIC(16, 2) NOT NULL CHECK (booking_amount >= 0),
  token_amount NUMERIC(16, 2) CHECK (token_amount IS NULL OR token_amount >= 0),
  status VARCHAR(32) NOT NULL DEFAULT 'REQUESTED' CHECK (
    status IN (
      'REQUESTED',
      'CONFIRMED',
      'PAYMENT_PENDING',
      'PAYMENT_COMPLETED',
      'DOCUMENTATION',
      'COMPLETED',
      'CANCELLED',
      'REFUND_PROCESSING'
    )
  ),
  payment_status VARCHAR(32) NOT NULL DEFAULT 'NOT_APPLICABLE' CHECK (
    payment_status IN ('NOT_APPLICABLE', 'PENDING', 'PARTIAL', 'PAID', 'REFUND_INITIATED', 'REFUNDED')
  ),
  buyer_notes TEXT,
  vendor_notes TEXT,
  cancellation_reason TEXT,
  dispute_flag BOOLEAN NOT NULL DEFAULT FALSE,
  dispute_notes TEXT,
  receipt_number VARCHAR(64),
  documents_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_vendor ON bookings (vendor_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_bookings_property ON bookings (property_id);

DROP TRIGGER IF EXISTS trg_bookings_updated_at ON bookings;
CREATE TRIGGER trg_bookings_updated_at
  BEFORE UPDATE ON bookings
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 12. Centralized Queries & Complaints
CREATE TABLE IF NOT EXISTS support_queries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  query_code VARCHAR(32) NOT NULL UNIQUE,
  created_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category VARCHAR(60) NOT NULL CHECK (
    category IN (
      'Property Complaint',
      'Vendor Complaint',
      'User Support',
      'Appointment Issue',
      'Booking Issue',
      'Payment Issue',
      'Technical Issue',
      'Account Verification Issue'
    )
  ),
  related_property_id UUID REFERENCES properties(id) ON DELETE SET NULL,
  related_booking_id UUID REFERENCES bookings(id) ON DELETE SET NULL,
  subject VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  priority VARCHAR(16) NOT NULL DEFAULT 'MEDIUM' CHECK (priority IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  status VARCHAR(24) NOT NULL DEFAULT 'OPEN' CHECK (
    status IN ('OPEN', 'ASSIGNED', 'IN_PROGRESS', 'AWAITING_RESPONSE', 'ESCALATED', 'RESOLVED', 'CLOSED')
  ),
  assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
  internal_notes TEXT,
  resolution_details TEXT,
  resolved_at TIMESTAMPTZ,
  closed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_support_queries_creator ON support_queries (created_by, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_support_queries_status ON support_queries (status, priority);

DROP TRIGGER IF EXISTS trg_support_queries_updated_at ON support_queries;
CREATE TRIGGER trg_support_queries_updated_at
  BEFORE UPDATE ON support_queries
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE IF NOT EXISTS query_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  query_id UUID NOT NULL REFERENCES support_queries(id) ON DELETE CASCADE,
  sender_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  sender_role VARCHAR(24) NOT NULL,
  message TEXT NOT NULL,
  is_internal BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_query_messages_query ON query_messages (query_id, created_at ASC);

-- 13. Platform Settings (Admin configurable)
CREATE TABLE IF NOT EXISTS platform_settings (
  key VARCHAR(80) PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO platform_settings (key, value)
VALUES
  ('platform_profile', '{"platformName": "Anuradha Construction Real Estate Marketplace", "supportEmail": "concierge@anuradhaconstruction.com", "supportPhone": "+91 40 2300 9000", "city": "Hyderabad", "country": "India", "reraAuthority": "TS-RERA"}'),
  ('security_config', '{"requireMfaForAdmins": true, "requireVendorApproval": true, "requirePropertyApproval": true, "sessionTimeoutMinutes": 30, "maxLoginAttempts": 5}'),
  ('notification_preferences', '{"notifyAdminsOnVendorSignup": true, "notifyAdminsOnPropertySubmit": true, "notifyUsersOnPropertyStatusChange": true, "sendEmailDigests": false}')
ON CONFLICT (key) DO NOTHING;

-- 14. Seed additional RBAC permissions for marketplace operations
INSERT INTO permissions (code, description)
VALUES
  ('properties:browse', 'Browse published properties'),
  ('properties:manage_own', 'Create and manage own property listings (requires approved vendor)'),
  ('properties:manage_all', 'Approve, reject, feature, suspend any property'),
  ('vendors:manage', 'Approve, reject, suspend, and review vendors'),
  ('enquiries:use', 'Create and manage own property enquiries'),
  ('appointments:use', 'Schedule and manage own site visit appointments'),
  ('bookings:use', 'Request and manage property bookings'),
  ('queries:use', 'Submit and view own support queries'),
  ('queries:manage', 'Manage all platform support queries and complaints'),
  ('settings:manage', 'Manage platform configuration settings')
ON CONFLICT (code) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'customer' AND p.code IN (
  'properties:browse', 'enquiries:use', 'appointments:use', 'bookings:use', 'queries:use'
)
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'vendor' AND p.code IN (
  'properties:browse', 'properties:manage_own', 'enquiries:use', 'appointments:use', 'bookings:use', 'queries:use'
)
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.name = 'admin'
ON CONFLICT DO NOTHING;

-- 15. Least-Privilege Grants for Application Role (anuradha_app)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anuradha_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
      vendor_documents,
      vendor_approval_history,
      properties,
      property_media,
      property_documents,
      property_approval_history,
      property_views,
      wishlists,
      enquiries,
      enquiry_messages,
      leads,
      appointment_slots,
      appointments,
      bookings,
      support_queries,
      query_messages,
      platform_settings
    TO anuradha_app;

    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anuradha_app;
  END IF;
END
$$;
