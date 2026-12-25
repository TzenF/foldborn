-- What the players have to decide at the end of a chapter; its choices are the answers.
ALTER TABLE chapters ADD COLUMN question text NOT NULL DEFAULT '';
