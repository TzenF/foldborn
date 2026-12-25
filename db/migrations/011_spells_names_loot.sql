-- The spell a creature keeps going by concentrating, and the blows that still ask for a roll to keep it.
ALTER TABLE pawns
    ADD COLUMN spell text NOT NULL DEFAULT '',
    ADD COLUMN blows jsonb NOT NULL DEFAULT '[]';

-- The fights under way learn the same words: their turns, and the pawns as they were before.
UPDATE maps
   SET fight = fight || jsonb_build_object(
         'order', (SELECT coalesce(jsonb_agg('{"freed": null}'::jsonb || turn ORDER BY at), '[]')
                     FROM jsonb_array_elements(fight -> 'order') WITH ORDINALITY AS o (turn, at)),
         'before', (fight -> 'before') || jsonb_build_object(
           'pawns', (SELECT coalesce(jsonb_agg('{"spell": "", "blows": []}'::jsonb || pawn ORDER BY at), '[]')
                       FROM jsonb_array_elements(fight -> 'before' -> 'pawns') WITH ORDINALITY AS p (pawn, at))))
 WHERE fight IS NOT NULL;

ALTER TABLE campaigns
    -- What the states invented by the reader change, by name.
    ADD COLUMN state_texts jsonb NOT NULL DEFAULT '{}',
    -- The lists where new names are found (none: those that suit the landscape), and the names added by the reader.
    ADD COLUMN name_lists text[] NOT NULL DEFAULT '{}',
    ADD COLUMN own_names text[] NOT NULL DEFAULT '{}',
    -- The coins that belong to the whole group, and the last time they were shared, to undo it.
    ADD COLUMN purse jsonb NOT NULL DEFAULT '{}',
    ADD COLUMN share jsonb;

-- What the group found. Once given, it is on the sheet of a player, and this line remembers whose.
CREATE TABLE loot (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id uuid NOT NULL REFERENCES campaigns ON DELETE CASCADE,
    chapter_id  uuid REFERENCES chapters ON DELETE SET NULL,
    creature_id uuid,
    name        text NOT NULL CHECK (name <> ''),
    hides       text NOT NULL DEFAULT '', -- the players never receive it
    position    integer GENERATED ALWAYS AS IDENTITY,
    FOREIGN KEY (creature_id, campaign_id) REFERENCES creatures (id, campaign_id) ON DELETE CASCADE
);
CREATE INDEX ON loot (campaign_id);
