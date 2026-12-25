-- The people the reader expects in a chapter, besides the players, who are always there. One in the trash keeps its place.
ALTER TABLE chapters ADD COLUMN creature_ids uuid[] NOT NULL DEFAULT '{}';
