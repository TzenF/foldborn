-- A fight happens on a map: whose turn it is, who is hidden, who is hurt, and the marks only the game master sees.

-- People who are neither players nor enemies.
ALTER TABLE creatures
    DROP CONSTRAINT creatures_side_check,
    ADD CONSTRAINT creatures_side_check CHECK (side IN ('hero', 'foe', 'other'));

ALTER TABLE pawns
    ADD COLUMN size   integer NOT NULL DEFAULT 1 CHECK (size BETWEEN 1 AND 4), -- cells on a side
    ADD COLUMN hidden boolean NOT NULL DEFAULT false,
    ADD COLUMN hp     integer CHECK (hp >= 0),        -- null: unhurt. Those of a player are on the sheet
    ADD COLUMN states jsonb   NOT NULL DEFAULT '[]',
    ADD COLUMN word   text    NOT NULL DEFAULT '',    -- what the players read, when it is not worked out
    DROP CONSTRAINT pawns_map_id_x_y_key;             -- one can stand where an enemy fell (rules/src/map-state.ts)

ALTER TABLE maps
    ADD COLUMN marks jsonb NOT NULL DEFAULT '[]',
    ADD COLUMN fight jsonb;                           -- null: nobody is fighting here
