-- What hides from the players the part of a map that they have not explored: whether it does, how far their characters see,
-- and the cells explored. Nothing as long as the game master never asked for it: the maps drawn before stay as they are.
ALTER TABLE maps
    ADD COLUMN fog jsonb;

-- The pictures that the game master plays on. The players only receive the cells they have explored: each picture is kept
-- in pieces, one per cell, and never whole.
CREATE TABLE pictures (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id uuid NOT NULL REFERENCES campaigns ON DELETE CASCADE,
    width       integer NOT NULL,
    height      integer NOT NULL,
    -- From where the cells are counted, at random: the address of a piece says nothing of the size.
    corner_x    integer NOT NULL,
    corner_y    integer NOT NULL,
    UNIQUE (id, campaign_id)
);
CREATE TABLE pieces (
    picture_id uuid NOT NULL REFERENCES pictures ON DELETE CASCADE,
    name       text NOT NULL,
    type       text NOT NULL,
    content    bytea NOT NULL,
    PRIMARY KEY (picture_id, name)
);
-- They are already compressed.
ALTER TABLE pieces ALTER COLUMN content SET STORAGE EXTERNAL;

ALTER TABLE maps
    ADD COLUMN picture_id uuid,
    ADD FOREIGN KEY (picture_id, campaign_id) REFERENCES pictures (id, campaign_id);
CREATE INDEX ON maps (picture_id);
