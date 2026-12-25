-- What the players can find out, one sentence at a time. A clue belongs to the chapter it was written in, and may be found
-- in a later one.
CREATE TABLE clues (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    chapter_id uuid NOT NULL REFERENCES chapters ON DELETE CASCADE,
    text       text NOT NULL CHECK (text <> ''),
    found      boolean NOT NULL DEFAULT false,
    found_in   uuid REFERENCES chapters ON DELETE SET NULL,
    position   integer GENERATED ALWAYS AS IDENTITY
);
CREATE INDEX ON clues (chapter_id);

-- What the game master can show to the players: a picture, or a letter when there is no picture.
CREATE TABLE handouts (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id uuid NOT NULL REFERENCES campaigns ON DELETE CASCADE,
    chapter_id  uuid NOT NULL REFERENCES chapters ON DELETE CASCADE,
    name        text NOT NULL CHECK (name <> ''), -- the players never receive it
    text        text NOT NULL DEFAULT '',
    image_id    uuid,
    position    integer GENERATED ALWAYS AS IDENTITY,
    CHECK (image_id IS NOT NULL OR text <> ''),
    FOREIGN KEY (image_id, campaign_id) REFERENCES files (id, campaign_id) ON DELETE CASCADE
);
CREATE INDEX ON handouts (chapter_id);

-- The one that every screen of the players shows right now, in place of the map. There is one at most.
CREATE TABLE showing (
    id         integer     PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    handout_id uuid        NOT NULL REFERENCES handouts ON DELETE CASCADE,
    since      timestamptz NOT NULL DEFAULT now()
);
