-- Before departmental, off-campus and general, which are the catch-alls.
-- No existing club is moved into it.
INSERT INTO club_categories (slug, label, sort_order) VALUES
	('tech', 'Tech Clubs', 105)
ON CONFLICT (slug) DO NOTHING;
