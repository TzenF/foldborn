-- What the reader invented to choose from: species, classes, subclasses, backgrounds and spells. It belongs to no
-- campaign: it serves in all of them. A sheet only keeps names, so that deleting a choice changes no character.
CREATE TABLE choices (
    id       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    kind     text NOT NULL CHECK (kind IN ('species', 'role', 'subclass', 'background', 'spell')),
    content  jsonb NOT NULL,
    position integer GENERATED ALWAYS AS IDENTITY
);

-- What this campaign does not offer: groups of the free rules, everything the reader invented, or one of those choices.
ALTER TABLE campaigns
    ADD COLUMN hidden text[] NOT NULL DEFAULT '{}';
