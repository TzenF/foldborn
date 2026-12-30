-- How many spell slots an enemy spent, from level 1 up. Those of a player are on their sheet.
ALTER TABLE pawns
    ADD COLUMN spent jsonb NOT NULL DEFAULT '[]';

-- The fights under way remember the pawns as they were before: they learn it too.
UPDATE maps
   SET fight = jsonb_set(fight, '{before,pawns}',
         (SELECT coalesce(jsonb_agg('{"spent": []}'::jsonb || pawn ORDER BY at), '[]')
            FROM jsonb_array_elements(fight -> 'before' -> 'pawns') WITH ORDINALITY AS p (pawn, at)))
 WHERE fight IS NOT NULL;
