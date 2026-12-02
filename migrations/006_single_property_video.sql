-- Migration 006: Enforce strict single-video-per-property constraint
-- Guarantees at most ONE VIDEO media record per property_id in property_media.
-- Reversible via: DROP INDEX IF EXISTS idx_property_media_single_video;

CREATE UNIQUE INDEX IF NOT EXISTS idx_property_media_single_video
  ON property_media (property_id)
  WHERE media_type = 'VIDEO';
