-- Where a paid event sells its tickets. CampusVibe sells none itself: clubs keep
-- the tool they already use, such as Showpass or Zeffy.

ALTER TABLE events ADD COLUMN ticket_url TEXT;
