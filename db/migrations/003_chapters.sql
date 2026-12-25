-- The story of a campaign, in chapters. A chapter is one session; its choices lead to other chapters.
CREATE TABLE chapters (
    id          uuid PRIMARY KEY,      -- chosen by the page, so that chapters added together can lead to each other
    campaign_id uuid NOT NULL REFERENCES campaigns ON DELETE CASCADE,
    name        text NOT NULL CHECK (name <> ''),
    passages    jsonb NOT NULL,        -- the texts and the maps they happen on (rules/src/story.ts)
    dates       text[] NOT NULL DEFAULT '{}', -- YYYY-MM-DD: a day at the table, without any time zone
    summary     text NOT NULL DEFAULT '',
    choices     jsonb NOT NULL DEFAULT '[]',  -- a chapter or a map that no longer exists is ignored when read
    ending      boolean NOT NULL DEFAULT false,
    position    integer GENERATED ALWAYS AS IDENTITY, -- chapters imported together share one date: this keeps their order
    version     integer NOT NULL DEFAULT 1,
    created_at  timestamptz NOT NULL DEFAULT now(),
    deleted_at  timestamptz
);
CREATE INDEX ON chapters (campaign_id);

-- The story written so far becomes a first chapter, word for word.
INSERT INTO chapters (id, campaign_id, name, passages)
SELECT gen_random_uuid(), id, 'Chapitre 1',
       jsonb_build_array(jsonb_build_object('title', '', 'text', story, 'mapId', NULL))
  FROM campaigns WHERE story <> '';
ALTER TABLE campaigns DROP COLUMN story;
