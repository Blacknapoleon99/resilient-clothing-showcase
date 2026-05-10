-- Fix media URLs to use local API endpoint
UPDATE media_library 
SET url = 'http://localhost:8787/media/' || filename
WHERE url LIKE 'https://images.resilientclothing.com/%';
