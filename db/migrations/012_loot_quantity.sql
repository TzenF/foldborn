-- How many of each thing the group found. For what was given, the sheet of the character says it, and nothing else does.
ALTER TABLE loot
    ADD COLUMN quantity integer NOT NULL DEFAULT 1 CHECK (quantity >= 0), -- 0: used up, kept only to undo it
    ADD COLUMN line     jsonb; -- the line taken off the sheet once used up, to put it back as it was

-- "3 potions" was a name: it becomes 3 of "potions".
UPDATE loot
   SET quantity = substring(name FROM '^[1-9][0-9]{0,4}')::integer,
       name     = regexp_replace(name, '^[1-9][0-9]{0,4} *[x×]? +', '')
 WHERE creature_id IS NULL AND name ~ '^[1-9][0-9]{0,4} *[x×]? +[^ ]';
