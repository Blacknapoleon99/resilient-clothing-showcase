-- Migration 0007: Logo Settings
-- Add logo customization to hero_content

ALTER TABLE hero_content ADD COLUMN show_geometric_logo INTEGER DEFAULT 1;
ALTER TABLE hero_content ADD COLUMN custom_logo_id TEXT;
ALTER TABLE hero_content ADD COLUMN logo_animation TEXT DEFAULT 'none';
