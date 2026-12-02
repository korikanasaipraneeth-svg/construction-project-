-- Migration 005: Mediator Network, Structured Locations, Connections & Property Collaboration
-- Strictly additive migration preserving all existing tables, data, auth, and RBAC.

-- 1. Extend vendor_profiles with additive Mediator Network profile & privacy fields
ALTER TABLE vendor_profiles
  ADD COLUMN IF NOT EXISTS mediator_code VARCHAR(32),
  ADD COLUMN IF NOT EXISTS bio TEXT,
  ADD COLUMN IF NOT EXISTS experience_years INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS specializations JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS profile_visibility VARCHAR(24) NOT NULL DEFAULT 'MEDIATORS_ONLY',
  ADD COLUMN IF NOT EXISTS connection_visibility VARCHAR(24) NOT NULL DEFAULT 'CONNECTIONS_ONLY',
  ADD COLUMN IF NOT EXISTS contact_privacy VARCHAR(32) NOT NULL DEFAULT 'CONNECTIONS_ONLY';

UPDATE vendor_profiles
SET mediator_code = 'MED-' || UPPER(SUBSTRING(REPLACE(user_id::text, '-', '') FROM 1 FOR 8))
WHERE mediator_code IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_vendor_profiles_mediator_code
  ON vendor_profiles (mediator_code)
  WHERE mediator_code IS NOT NULL;

ALTER TABLE vendor_profiles DROP CONSTRAINT IF EXISTS chk_vendor_experience_years;
ALTER TABLE vendor_profiles
  ADD CONSTRAINT chk_vendor_experience_years
  CHECK (experience_years >= 0 AND experience_years <= 80);

ALTER TABLE vendor_profiles DROP CONSTRAINT IF EXISTS chk_vendor_profile_visibility;
ALTER TABLE vendor_profiles
  ADD CONSTRAINT chk_vendor_profile_visibility
  CHECK (profile_visibility IN ('PUBLIC_MEDIATORS', 'MEDIATORS_ONLY', 'HIDDEN'));

ALTER TABLE vendor_profiles DROP CONSTRAINT IF EXISTS chk_vendor_connection_visibility;
ALTER TABLE vendor_profiles
  ADD CONSTRAINT chk_vendor_connection_visibility
  CHECK (connection_visibility IN ('PUBLIC', 'CONNECTIONS_ONLY', 'PRIVATE'));

ALTER TABLE vendor_profiles DROP CONSTRAINT IF EXISTS chk_vendor_contact_privacy;
ALTER TABLE vendor_profiles
  ADD CONSTRAINT chk_vendor_contact_privacy
  CHECK (contact_privacy IN ('HIDDEN', 'CONNECTIONS_ONLY', 'COLLABORATION_ONLY'));

-- 2. Structured Location Hierarchy (Country -> State -> District -> City -> Area -> Locality -> PIN)
CREATE TABLE IF NOT EXISTS locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  country VARCHAR(80) NOT NULL DEFAULT 'India',
  state VARCHAR(100) NOT NULL,
  district VARCHAR(100) NOT NULL,
  city VARCHAR(100) NOT NULL,
  area VARCHAR(120) NOT NULL,
  locality VARCHAR(150) NOT NULL,
  pincode VARCHAR(20),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_locations_hierarchy_unique
  ON locations (
    LOWER(country),
    LOWER(state),
    LOWER(district),
    LOWER(city),
    LOWER(area),
    LOWER(locality)
  );
CREATE INDEX IF NOT EXISTS idx_locations_state_district_city
  ON locations (LOWER(state), LOWER(district), LOWER(city))
  WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_locations_pincode
  ON locations (pincode)
  WHERE pincode IS NOT NULL;

-- Seed structured Indian real-estate locations (idempotent)
INSERT INTO locations (country, state, district, city, area, locality, pincode)
VALUES
  ('India', 'Andhra Pradesh', 'Visakhapatnam', 'Visakhapatnam', 'Madhurawada', 'PM Palem', '530041'),
  ('India', 'Andhra Pradesh', 'Visakhapatnam', 'Visakhapatnam', 'Madhurawada', 'Kommadi', '530048'),
  ('India', 'Andhra Pradesh', 'Visakhapatnam', 'Visakhapatnam', 'MVP Colony', 'Sector 1-12', '530017'),
  ('India', 'Andhra Pradesh', 'Visakhapatnam', 'Visakhapatnam', 'Seethammadhara', 'HB Colony', '530013'),
  ('India', 'Andhra Pradesh', 'Visakhapatnam', 'Visakhapatnam', 'Gajuwaka', 'Auto Nagar', '530026'),
  ('India', 'Andhra Pradesh', 'Visakhapatnam', 'Visakhapatnam', 'Rushikonda', 'IT Park Hill', '530045'),
  ('India', 'Andhra Pradesh', 'Anakapalli', 'Anakapalli', 'Anakapalli Town', 'Ring Road', '531001'),
  ('India', 'Andhra Pradesh', 'Anakapalli', 'Anakapalli', 'Atchutapuram', 'SEZ Corridor', '531011'),
  ('India', 'Andhra Pradesh', 'Vizianagaram', 'Vizianagaram', 'Bhogapuram', 'Airport Corridor', '535216'),
  ('India', 'Andhra Pradesh', 'Vizianagaram', 'Vizianagaram', 'Vizianagaram Town', 'Cantonment', '535003'),
  ('India', 'Andhra Pradesh', 'NTR', 'Vijayawada', 'Benz Circle', 'MG Road', '520010'),
  ('India', 'Andhra Pradesh', 'Guntur', 'Guntur', 'Amaravati', 'Seed Capital', '522020'),
  ('India', 'Telangana', 'Hyderabad', 'Hyderabad', 'Jubilee Hills', 'Road No 45', '500033'),
  ('India', 'Telangana', 'Hyderabad', 'Hyderabad', 'Banjara Hills', 'Road No 12', '500034'),
  ('India', 'Telangana', 'Rangareddy', 'Hyderabad', 'Gachibowli', 'Financial District', '500032'),
  ('India', 'Telangana', 'Rangareddy', 'Hyderabad', 'Kokapet', 'Neopolis', '500075'),
  ('India', 'Telangana', 'Rangareddy', 'Hyderabad', 'Madhapur', 'HITEC City', '500081'),
  ('India', 'Telangana', 'Medchal-Malkajgiri', 'Hyderabad', 'Kompally', 'NH 44 Corridor', '500100'),
  ('India', 'Karnataka', 'Bengaluru Urban', 'Bengaluru', 'Whitefield', 'ITPL Main Road', '560066'),
  ('India', 'Karnataka', 'Bengaluru Urban', 'Bengaluru', 'Indiranagar', '100 Feet Road', '560038'),
  ('India', 'Maharashtra', 'Mumbai Suburban', 'Mumbai', 'Bandra', 'Bandra Kurla Complex', '400051'),
  ('India', 'Maharashtra', 'Pune', 'Pune', 'Hinjewadi', 'Phase 1', '411057'),
  ('India', 'Tamil Nadu', 'Chennai', 'Chennai', 'OMR', 'Sholinganallur', '600119')
ON CONFLICT DO NOTHING;

-- 3. Mediator Working Locations (persistent many-to-many)
CREATE TABLE IF NOT EXISTS mediator_working_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  location_id UUID NOT NULL REFERENCES locations(id) ON DELETE CASCADE,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (vendor_user_id, location_id)
);

CREATE INDEX IF NOT EXISTS idx_mediator_working_locations_vendor
  ON mediator_working_locations (vendor_user_id);
CREATE INDEX IF NOT EXISTS idx_mediator_working_locations_location
  ON mediator_working_locations (location_id, vendor_user_id);

-- 4. Mediator Connection Requests & Connections
CREATE TABLE IF NOT EXISTS mediator_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  recipient_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  status VARCHAR(24) NOT NULL DEFAULT 'PENDING' CHECK (
    status IN ('PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'REMOVED')
  ),
  message TEXT,
  responded_at TIMESTAMPTZ,
  removed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  removed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (requester_id <> recipient_id)
);

-- Guarantees at DB level that no duplicate or simultaneous reverse PENDING/ACCEPTED pair exists
CREATE UNIQUE INDEX IF NOT EXISTS idx_mediator_connections_active_pair
  ON mediator_connections (LEAST(requester_id, recipient_id), GREATEST(requester_id, recipient_id))
  WHERE status IN ('PENDING', 'ACCEPTED');

CREATE INDEX IF NOT EXISTS idx_mediator_connections_requester
  ON mediator_connections (requester_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_mediator_connections_recipient
  ON mediator_connections (recipient_id, status, created_at DESC);

DROP TRIGGER IF EXISTS trg_mediator_connections_updated_at ON mediator_connections;
CREATE TRIGGER trg_mediator_connections_updated_at
  BEFORE UPDATE ON mediator_connections
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 5. Property-Specific Collaborations
CREATE TABLE IF NOT EXISTS property_collaborations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collaboration_code VARCHAR(32) NOT NULL UNIQUE,
  property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
  owner_vendor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  requester_vendor_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  connection_id UUID REFERENCES mediator_connections(id) ON DELETE SET NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'PENDING' CHECK (
    status IN ('PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'ACTIVE', 'COMPLETED', 'CLOSED')
  ),
  purpose VARCHAR(120) NOT NULL DEFAULT 'Buyer Match',
  buyer_requirement TEXT NOT NULL,
  buyer_budget_range VARCHAR(100),
  required_property_type VARCHAR(80),
  preferred_location VARCHAR(150),
  message TEXT,
  response_note TEXT,
  share_owner_contact BOOLEAN NOT NULL DEFAULT FALSE,
  responded_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  closed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (owner_vendor_id <> requester_vendor_id)
);

-- Prevent duplicate active/pending collaboration requests by the same requester on the same property
CREATE UNIQUE INDEX IF NOT EXISTS idx_property_collaborations_active_req
  ON property_collaborations (property_id, requester_vendor_id)
  WHERE status IN ('PENDING', 'ACCEPTED', 'ACTIVE');

CREATE INDEX IF NOT EXISTS idx_property_collaborations_owner
  ON property_collaborations (owner_vendor_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_property_collaborations_requester
  ON property_collaborations (requester_vendor_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_property_collaborations_property
  ON property_collaborations (property_id);

DROP TRIGGER IF EXISTS trg_property_collaborations_updated_at ON property_collaborations;
CREATE TRIGGER trg_property_collaborations_updated_at
  BEFORE UPDATE ON property_collaborations
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- 6. Collaboration Workspace Activity Timeline & Messages
CREATE TABLE IF NOT EXISTS collaboration_activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collaboration_id UUID NOT NULL REFERENCES property_collaborations(id) ON DELETE CASCADE,
  actor_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  activity_type VARCHAR(24) NOT NULL DEFAULT 'MESSAGE' CHECK (
    activity_type IN ('MESSAGE', 'STATUS_CHANGE', 'NOTE', 'DOCUMENT_SHARE')
  ),
  content TEXT NOT NULL,
  document_id UUID REFERENCES documents(id) ON DELETE SET NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_collaboration_activities_collab
  ON collaboration_activities (collaboration_id, created_at ASC);

-- 7. Expand notifications.type check constraint additively for connection & collaboration events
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
      'query',
      'connection',
      'collaboration'
    )
  );

-- 8. Least-Privilege Grants for Application Role (anuradha_app)
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anuradha_app') THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
      locations,
      mediator_working_locations,
      mediator_connections,
      property_collaborations,
      collaboration_activities
    TO anuradha_app;

    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO anuradha_app;
  END IF;
END
$$;
