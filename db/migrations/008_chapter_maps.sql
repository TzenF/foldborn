-- The maps of a chapter, in the order the reader linked them. A map in the trash keeps its place.
ALTER TABLE chapters ADD COLUMN map_ids uuid[] NOT NULL DEFAULT '{}';

-- Until now each passage could name one map: they go to the chapter, once each.
UPDATE chapters SET map_ids = coalesce(
  (SELECT array_agg(linked.id ORDER BY linked.first)
     FROM (SELECT (p.passage->>'mapId')::uuid AS id, min(p.at) AS first
             FROM jsonb_array_elements(passages) WITH ORDINALITY AS p (passage, at)
            WHERE p.passage->>'mapId' IS NOT NULL GROUP BY 1) AS linked),
  '{}');
UPDATE chapters SET passages = coalesce(
  (SELECT jsonb_agg(p.passage - 'mapId' ORDER BY p.at)
     FROM jsonb_array_elements(passages) WITH ORDINALITY AS p (passage, at)),
  '[]');
