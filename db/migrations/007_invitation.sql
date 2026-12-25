-- The invitation to follow the game on other devices. There is one at most: while it is here, whoever knows its code can
-- see the map on the table, and nothing else.
CREATE TABLE invitation (
    id          integer     PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    code        text        NOT NULL CHECK (code ~ '^[0-9]{4}$'),
    token       uuid        NOT NULL DEFAULT gen_random_uuid(), -- what a screen shows once it has given the code
    opened_at   timestamptz NOT NULL DEFAULT now(),
    campaign_id uuid        NOT NULL REFERENCES campaigns ON DELETE CASCADE,
    map_id      uuid        REFERENCES maps ON DELETE SET NULL, -- null: nothing is on the table
    hidden      boolean     NOT NULL DEFAULT false
);
