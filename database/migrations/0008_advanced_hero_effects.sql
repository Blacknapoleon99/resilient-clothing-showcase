-- Migration 0008: Advanced Hero Effects
-- Multi-layer backgrounds, split effects, random intervals

ALTER TABLE hero_content ADD COLUMN layer_effect TEXT DEFAULT 'none';
ALTER TABLE hero_content ADD COLUMN split_effect TEXT DEFAULT 'none';
ALTER TABLE hero_content ADD COLUMN transition_interval INTEGER DEFAULT 5;
ALTER TABLE hero_content ADD COLUMN blend_mode TEXT DEFAULT 'normal';
ALTER TABLE hero_content ADD COLUMN overlay_opacity REAL DEFAULT 0.5;

-- Update default hero with new fields
UPDATE hero_content 
SET layer_effect = 'random-fade',
    split_effect = 'none',
    transition_interval = 5,
    blend_mode = 'normal',
    overlay_opacity = 0.5
WHERE id = 'hero-default';
