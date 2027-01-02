-- The magic items that the reader invents are choices like the others: they serve in all the campaigns.
ALTER TABLE choices
    DROP CONSTRAINT choices_kind_check,
    ADD CONSTRAINT choices_kind_check
        CHECK (kind IN ('species', 'role', 'subclass', 'background', 'spell', 'item'));

-- What something found really is, and whether the players know it. Nothing for what was found before: it stays as it is.
-- On a sheet, each line says it itself.
ALTER TABLE loot
    ADD COLUMN truth jsonb;

-- Where the group buys and sells. The shop stays when its keeper leaves the campaign.
CREATE TABLE shops (
    id          uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id uuid        NOT NULL REFERENCES campaigns ON DELETE CASCADE,
    name        text        NOT NULL,
    keeper_id   uuid,
    wares       jsonb       NOT NULL DEFAULT '[]', -- what it sells: names, prices in copper pieces, how many are left
    version     integer     NOT NULL DEFAULT 1,
    position    integer     GENERATED ALWAYS AS IDENTITY,
    deleted_at  timestamptz,
    FOREIGN KEY (keeper_id, campaign_id) REFERENCES creatures (id, campaign_id) ON DELETE SET NULL (keeper_id)
);
CREATE INDEX ON shops (campaign_id);
-- Someone keeps one shop at most.
CREATE UNIQUE INDEX ON shops (keeper_id) WHERE deleted_at IS NULL;

-- The last thing bought or sold, with all it takes to undo it.
ALTER TABLE campaigns
    ADD COLUMN trade jsonb;

-- The screens of the players show a handout or a shop, one at a time.
ALTER TABLE showing
    ALTER COLUMN handout_id DROP NOT NULL,
    ADD COLUMN shop_id uuid REFERENCES shops ON DELETE CASCADE,
    ADD CHECK (num_nonnulls(handout_id, shop_id) = 1);

-- A campaign that left out the species, the classes and the spells of D&D does not play D&D: its magic items neither.
UPDATE campaigns SET hidden = array_append(hidden, 'items')
 WHERE hidden @> '{species,roles,spells}';
