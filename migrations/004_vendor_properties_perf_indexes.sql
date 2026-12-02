-- Migration 004: Performance Indexes for Vendor Properties & Marketplace Lookups

CREATE INDEX IF NOT EXISTS idx_properties_vendor_active_created
  ON properties (vendor_id, created_at DESC)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_appointments_property_id
  ON appointments (property_id);

CREATE INDEX IF NOT EXISTS idx_property_media_image_lookup
  ON property_media (property_id, is_primary DESC, display_order ASC)
  WHERE media_type = 'IMAGE';
