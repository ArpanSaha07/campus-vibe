-- Three interests the profile design shows and the catalogue lacked.
-- sort_order continues after V27's, so each lands at the end of its group.
INSERT INTO interest_catalogue (slug, label, sort_order, parent_slug) VALUES
	('nightlife', 'Nightlife', 1160, 'social'),
	('comedy', 'Comedy', 1170, 'arts-culture'),
	('festivals', 'Festivals', 1180, 'arts-culture')
ON CONFLICT (slug) DO NOTHING;
