-- A map has two layers: a ground everywhere, and what stands on it (rules/src/elements.ts). It also remembers the
-- kind of place it shows.
ALTER TABLE maps
    ADD COLUMN place  text NOT NULL DEFAULT 'castle',  -- the server knows the list, as for the landscapes
    ADD COLUMN ground text[],
    ADD COLUMN things text[];

-- The six former elements, cell by cell: floor, wall, door, rock, water, and rough ground, which becomes tall grass.
-- Maps in the trash are converted too.
UPDATE maps SET
    ground = ARRAY(SELECT translate(line, '.#+o~:', 'ddddeh')
                     FROM unnest(rows) WITH ORDINALITY AS old (line, at) ORDER BY at),
    things = ARRAY(SELECT translate(line, '.#+o~:', '.#+o."')
                     FROM unnest(rows) WITH ORDINALITY AS old (line, at) ORDER BY at);

ALTER TABLE maps
    ALTER COLUMN place DROP DEFAULT,
    ALTER COLUMN ground SET NOT NULL,
    ALTER COLUMN things SET NOT NULL,
    DROP COLUMN rows;
