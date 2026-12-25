-- Universes in the reader's own words, character sheets, pictures and PDF files, and a trash.

-- Pictures and PDF sheets live in the database, so that one backup holds everything.
CREATE TABLE files (
    id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id uuid NOT NULL REFERENCES campaigns ON DELETE CASCADE,
    name        text NOT NULL,
    type        text NOT NULL CHECK (type IN ('image/png', 'image/jpeg', 'image/webp', 'application/pdf')),
    content     bytea NOT NULL,
    created_at  timestamptz NOT NULL DEFAULT now(),
    UNIQUE (id, campaign_id)
);
CREATE INDEX ON files (campaign_id);

-- `world` stays as it is: it now only names a landscape and its colours.
ALTER TABLE campaigns
    ADD COLUMN universe   text NOT NULL DEFAULT '',
    ADD COLUMN story      text NOT NULL DEFAULT '',
    ADD COLUMN image_id   uuid,
    ADD COLUMN use_image  boolean NOT NULL DEFAULT false,
    ADD COLUMN ready      boolean NOT NULL DEFAULT true, -- false while its creation is not finished
    ADD COLUMN version    integer NOT NULL DEFAULT 1,
    ADD COLUMN deleted_at timestamptz,
    ADD FOREIGN KEY (image_id, id) REFERENCES files (id, campaign_id) ON DELETE SET NULL (image_id);

ALTER TABLE maps ADD COLUMN deleted_at timestamptz;

-- How a creature looks has nothing to do with its sheet.
ALTER TABLE creatures
    ADD COLUMN player     text NOT NULL DEFAULT '',
    ADD COLUMN color      text NOT NULL DEFAULT 'rust',
    ADD COLUMN image_id   uuid,
    ADD COLUMN pdf_id     uuid,
    ADD COLUMN sheet      jsonb NOT NULL DEFAULT '{}', -- what is missing is empty (rules/src/sheet.ts)
    ADD COLUMN version    integer NOT NULL DEFAULT 1,
    ADD COLUMN deleted_at timestamptz,
    ADD FOREIGN KEY (image_id, campaign_id) REFERENCES files (id, campaign_id) ON DELETE SET NULL (image_id),
    ADD FOREIGN KEY (pdf_id, campaign_id) REFERENCES files (id, campaign_id) ON DELETE SET NULL (pdf_id);

-- Until now the colour of a player came from their rank in the campaign: they all keep the one they had.
UPDATE creatures
   SET color = (ARRAY['rust', 'moss', 'blue', 'violet', 'plum', 'olive'])[1 + ranked.rank % 6]
  FROM (SELECT id, row_number() OVER (PARTITION BY campaign_id ORDER BY created_at, id) - 1 AS rank
          FROM creatures WHERE side = 'hero') AS ranked
 WHERE ranked.id = creatures.id;
