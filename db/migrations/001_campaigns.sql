-- A campaign holds everything: its maps, its creatures (characters and planned enemies) and where they stand.
CREATE TABLE campaigns (
    id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    name       text NOT NULL CHECK (name <> ''),
    world      text NOT NULL,          -- the server knows the list, so a new world needs no migration
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE maps (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id uuid NOT NULL REFERENCES campaigns ON DELETE CASCADE,
    name        text NOT NULL CHECK (name <> ''),
    rows        text[] NOT NULL,       -- one line of text per row of cells (rules/src/board.ts)
    version     integer NOT NULL DEFAULT 1,
    created_at  timestamptz NOT NULL DEFAULT now(),
    UNIQUE (id, campaign_id)
);

CREATE TABLE creatures (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id uuid NOT NULL REFERENCES campaigns ON DELETE CASCADE,
    side        text NOT NULL CHECK (side IN ('hero', 'foe')),
    name        text NOT NULL CHECK (name <> ''),
    figure      text NOT NULL,
    created_at  timestamptz NOT NULL DEFAULT now(),
    UNIQUE (id, campaign_id)
);

-- A pawn is a creature on a map. The campaign is repeated so that both always belong to the same one.
CREATE TABLE pawns (
    id          uuid PRIMARY KEY,
    campaign_id uuid NOT NULL,
    map_id      uuid NOT NULL,
    creature_id uuid NOT NULL,
    number      integer NOT NULL CHECK (number > 0),
    x           integer NOT NULL CHECK (x >= 0),
    y           integer NOT NULL CHECK (y >= 0),
    FOREIGN KEY (map_id, campaign_id) REFERENCES maps (id, campaign_id) ON DELETE CASCADE,
    FOREIGN KEY (creature_id, campaign_id) REFERENCES creatures (id, campaign_id) ON DELETE CASCADE,
    UNIQUE (map_id, x, y),
    UNIQUE (map_id, creature_id, number)
);

CREATE INDEX ON maps (campaign_id);
CREATE INDEX ON creatures (campaign_id);
CREATE INDEX ON pawns (creature_id);
