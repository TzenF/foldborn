# Architecture

```
web/     Angular. Shows and edits. Asks the server for everything.
server/  Fastify. Checks what it receives, then reads and writes PostgreSQL.
rules/   Pure functions shared by both: the board, the pawns, what is allowed.
db/      Migrations, applied in order when the server starts.
```

## A map

A map has two layers of the same size: the **ground**, which every cell has, and the **things** that stand on it. Each is
a list of rows, one character per cell (`.` in the second for nothing), so a map can be read as it is in the database and
in a test. `rules/src/elements.ts` lists the characters, and what each element does to a creature: walk, slow down, open,
fall, or stop. `effectAt` combines the two layers of a cell: a bridge saves from lava, a chair does not.

- Drawing a ground leaves what stands there, except what hides the whole cell (`full`: walls, doors, bridges).
- The eraser only takes away the thing. Its ground was there all along.

A map also has a **place**, one of sixteen (`rules/src/places.ts`): it decides which elements come first, and the ground
added when the map grows. It never hides anything. `placeOf` finds the one that suits the landscape of a campaign.

The ready-made maps are in `rules/src/models.ts`, loaded by the page of a new map only. Taking one copies it, like taking
an empty ground or another map: the server receives a complete map in the three cases. A test walks through each model
and fails if a free cell is out of reach.

To add an element: `elements.ts` (its character is stored, so it never changes), `drawings.ts`, and its name and search
words in `texts.ts`. The compiler and the tests ask for each of them. A drawing becomes one SVG pattern and the cells that
use it one path, so a map of 40 by 40 stays light (`shared/areas.ts`).

A **creature** belongs to a campaign: a character or a planned enemy. A **pawn** is that creature on one map. The three
skeletons of a crypt are one creature and three pawns, numbered 1 to 3. A character has one pawn at most per map. A
creature is a player (`hero`), an enemy (`foe`) or a neutral character (`other`).

## A fight

A fight belongs to its map: `fight` holds the round, the order, whose turn it is, how many cells they have crossed, and
the map as it was before, so that it can be put back. The enemies' hit points and states are on their pawns. The players'
hit points are only on their sheets, never copied: saving a fight sends the map and the sheets that changed in one
request, and the server writes all of it or nothing.

Everything that happens is a pure function from one `Scene` to the next (`rules/src/fight.ts`): hurt, heal, walk, next
turn. That is why one undo gives back a spell that hit six skeletons. `rules/src/moves.ts` finds where a pawn can go:
diagonals cost one cell, difficult ground two, nobody cuts the corner of a wall, and a large creature needs its whole
width. The game master is never held back: they drop any pawn anywhere, and only a move inside the gold cells is counted.

### What the players see

`playersView` (`rules/src/players-view.ts`) builds what the players may know **from nothing**, field by field. The page
uses it for the view turned towards them, and the server for `GET /api/maps/:id/players`, the only thing the second
window (`/table/:mapId`) reads. A new field is therefore secret until someone adds it there. A hidden enemy changes
nothing in it: not the gold cells, not the frame, not the numbers of the others. When a pawn cannot stop because of one,
or stops on a trap, the page keeps the message for the game master and only shows a dot on their button.

The second window asks what is new every 400 ms. It is simple, it recovers by itself when the computer sleeps, and it
is enough for one table.

### The copy at the end

Ending a fight copies the database into `backups/fight-….dump`. PostgreSQL's own `pg_dump` lives in the database
container only, so the server asks the database to run it (`COPY … TO PROGRAM`), into a folder both containers share. The
last thirty are kept; those made by `make backup` are never deleted.

## The story

A campaign has **chapters**, usually one per session. A chapter holds passages (a title, a text, a map or none), dates,
a summary, a **question** and **choices**. The question is what the players have to decide at the end; each choice has a
text and the id of the chapter it leads to, or nothing yet. A single choice without any word is no decision: the story
simply goes on (`decides`, in `rules/src/story.ts`). The tree is never stored. `treeOf` works it out from the choices each
time: a chapter stands one step after the last chapter that leads to it, so two paths can meet again, and a loop does
not break it.

When a choice is taken, the chapters that can no longer be reached recede; nothing is deleted. A choice towards a chapter
that is in the trash, or a passage whose map is, keeps its id: everything is linked again if it is restored.

`features/story/layout.ts` places the decision tree, as a pure function: chapters and the room there is, in; cards,
labels and lines, out. A branch that passes a row takes a place in it, so it goes around the chapters. The order of each
row is the one that crosses the fewest branches, then each card moves as close as it can to what it is tied to. The sizes
are written there and in `tree.scss`: change both. If the tree overflows, it shrinks to 85 %, then shows the names only,
down to 80 %: twenty chapters and their decisions fit in the window of a laptop. Beyond that, it scrolls.

A decision is written beside the tree (`draft.ts`, `decision.ts`). It is a draft: the tree grows on the page, and nothing
is saved before the reader accepts it or leaves the page. The page chooses the ids of the new chapters, so they are all
added in one request; the chapter that leads to them is saved after. If that second request fails, the new chapters are
there without any link, and trying again only sends the link.

**Import** happens in the page (`core/documents.ts`), without a package: a `.docx` is a zip of XML files, which the
browser can unpack and read. The highest title style becomes the chapters, the next ones the passages. Without any title
style, short lines written larger than the rest count as titles. Nothing is saved before the reader agrees.

## A sheet

A sheet is one JSON document in the creature's row, described by `rules/src/sheet.ts`. Only what someone typed is
stored. Bonuses are computed each time they are shown (`computed`); a correction made by hand is kept apart, in
`corrected`, so the calculation is never lost. A sheet saved before a field existed is completed when it is read
(`completeSheet`): adding a field needs no migration.

An enemy has the same sheet as a player and a shorter page (`features/hero/foe`). The enemies ready to use are in
`rules/src/foes.ts`; starting from one copies it, so the model never changes.

The icon (`figure`, `color`, `image_id`) lives beside the sheet, never in it: changing a class never changes a face.

## Files

Pictures and PDFs are stored in the `files` table, so one backup holds everything. The server recognises a file by its
first bytes, not by its name. The page cuts and shrinks pictures before sending them.

## The trash

Deleting writes a date in `deleted_at`. What a campaign holds is not touched, so it comes back whole. After 30 days
(`TRASH_DAYS`) the server really deletes it.

## Saving

Each finished action (a stroke, a move, a few letters) sends the whole state of the map, the campaign or the creature.
It is a few kilobytes, and it removes any doubt about what is saved. `core/autosave.ts` does it for all, chapters
included.

- Saves go one after the other. If actions come faster than the server, only the latest state is sent.
- Each save carries the version it started from. If another window saved in between, the server answers 409 and nothing
  is overwritten: the page offers to reload.
- If the server does not answer, the page says so and tries again every two seconds. Closing the page then asks first.
- Undo is kept in memory, for as long as the page stays open.

The server checks every state with the same rules as the page (`isMapState`), and the database adds its own limits: one
pawn per cell, and no creature from another campaign.

## Landscapes

A campaign's universe is free text; its landscape is only an ambience. There are two kinds (`rules/src/worlds.ts`):

- **Drawn** (`DRAWN`), one by one: `web/public/worlds/<name>.svg`, its door in `shared/worlds.ts`, its colours in
  `styles.scss`.
- **Composed**, named `place-building-light`, such as `desert-palace-dusk`. `shared/landscape.ts` draws them from the
  three parts, and `styles/_worlds.scss` works out their colours. The build stops if a text would be hard to read on one
  of them. A new place, building or light needs a drawing in the first file, and a colour in the second for the first
  and the last; it is then combined with all the others.

`READY` lists the composed landscapes that have a name of their own.

## Docker

The image installs the packages in `/foldborn/node_modules` and the source is mounted beside them, in `/foldborn/app`.
Node finds packages in parent folders, so no volume is needed: an anonymous one was copied again at each start, and left
behind. Ports: 4301 for the page, 5434 for the database, both on this computer only.

## Known limits

- The PDF is shown by the browser itself. Safari on iPad shows its first page only and Chrome on Android none: a link
  opens it in a tab.
- `crypto.randomUUID()`, which names new pawns, only exists on `localhost` or over HTTPS. The ports are also closed
  to other devices: using a real tablet will need another way.
- If the answer to a save is lost on the way, the next save is refused as if another window had written: reloading shows
  what was saved, and the last action may have to be done again.
- While a hidden enemy plays, the players' view names nobody and only says who comes next: they can guess that someone
  is there. The question is open in the requirements.
- There is no restore command yet. A backup is a standard PostgreSQL dump, read by `pg_restore`.
