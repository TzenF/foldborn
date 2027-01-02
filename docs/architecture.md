# Architecture

```
web/     Angular. Shows and edits. Asks the server for everything.
server/  Fastify. Checks what it receives, then reads and writes PostgreSQL.
rules/   Pure functions shared by both: the board, the pawns, what is allowed.
db/      Migrations, applied in order when the server starts.
demo/    The online demo: what replaces the server in a browser, and its small campaign.
```

## The pages

The first page is the die alone, as high as the window; the campaigns wait below. Every page of a campaign starts with
the same menu (`features/campaign/campaign-bar.ts`): session, story, characters, maps, loot, then the search and the
settings. A page that belongs to one of them (a chapter, a sheet, a new map) shows the menu too, with its own name for
the browser tab in `tab`. Only a map and a fight take the whole screen, with one button to leave. A page adds a button
to go back only when the reader comes from somewhere the menu does not know: the fight, the map or the chapter named in
the address (`map`, `fight`, `chapter`). `fight` is `explore` when that map was played without turns.

`/campaigns/:id` is the next session. `/campaigns/:id/universe` creates a campaign and `/campaigns/:id/settings` changes
it: it is the same page, which shows the menu once the campaign is ready. The campaign opened last is remembered by the
browser (`core/last-campaign.ts`), not by the database.

There are two kinds of buttons, in `styles.scss`: `button` for what a page can do, with `button-main` in gold for the one
to press first, and `link` for what matters less. Both take the shape of a face of the die from the mixin `facet`, whose
colour is `--face`: change that variable, never the background.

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

### A map on the reader's own picture

The page of a new map cuts the picture itself (`Files.cut`): one JPEG per cell, inside the frame the game master lined up.
The server keeps the pieces (`pictures`, `pieces`), never the whole: a player's browser can then receive exactly what
was explored, instead of hiding a part of a picture it already has. The name of a piece is its column and its row
counted from a corner drawn at random (`rules/src/picture.ts`), so an address says nothing of the size or the place.
Several maps can share one picture; its pieces go away with the last of them.

Such a map has the ground `picture` everywhere, and its size never changes. Five elements are **marks** (`MARKS`): wall,
door, open door, difficult ground and void. They act like the others and only the game master sees them:
`playersView` replaces them by the bare picture. The eraser gives the picture back. Walls are whole cells, as on
the other maps: two rooms parted by a thin line lose a row of cells.

### What is explored

`fog` on a map is nothing, or whether the rest is hidden, how far the characters see, and the explored cells, one
character per cell. Nothing is hidden until the game master ticks the box, so older maps do not change.

- `sight.ts` finds what one creature sees: a cell counts when a third of it, at least, is in a straight line of its
  own cells. Walls and closed doors stop the sight; a gate and furniture do not.
- `explore` (`fog.ts`) runs after each action, on a map and in a fight, and adds what the players' characters see from
  where they stand: the cell where a move ends counts, not the way there. It belongs to the same step of the undo
  history, so one undo gives back the move and what it uncovered.
- A cell hidden again by hand stays so until a character loses sight of it and sees it again: `explore` compares what
  they saw before the action with what they see after.
- `playersView` leaves out the dark cells and whoever stands there, then cuts the map one dark cell after the last
  explored one (`sharedPart`): neither its size nor the place of the group in it travels. The page for the game master
  draws the same view from the real coordinates.
- The gate gives a piece of the picture only if its cell is explored (`piecesOf`).

A **creature** belongs to a campaign: a character or a planned enemy. A **pawn** is that creature on one map. The three
skeletons of a crypt are one creature and three pawns, numbered 1 to 3. A character has one pawn at most per map. A
creature is a player (`hero`), an enemy (`foe`) or a neutral character (`other`).

## Exploring, then fighting

One page plays a map (`features/fight`), in two modes. **Exploring is the absence of a fight**: `fight` is null, so nothing
new is stored. Nobody has a turn, no cell is in gold, no distance is counted, and everything else works as in a fight:
hurting, hiding, uncovering the map, undoing. An area of effect starts from the one who plays, so it waits for a fight.

A fight begins with the players' characters only. The others **wait**: they are the pawns still standing that are not in
`fight.order` (`waitingPawns`), worked out each time and stored nowhere. `joinFight` lets one in where its dice put it,
and whoever plays keeps their turn; `joinAll` lets in everyone the players can see, in one step of the undo history. The
hidden ones, and those in the part of the map still in the dark, would give themselves away: they are let in one by one.
The players' view never says that someone waits. When the fight ends, the same page goes back to exploring.

On a phone, the map is framed around the one who plays, or around the group while exploring (`middleOfGroup`): when they
are too far apart, around the character who has the most of the others near them.

## A fight

A fight belongs to its map: `fight` holds the round, the order, whose turn it is, how many cells they have crossed, and
the map as it was before, so that it can be put back. The enemies' hit points and states are on their pawns. The players'
hit points are only on their sheets, never copied: saving a fight sends the map and the sheets that changed in one
request, and the server writes all of it or nothing.

Everything that happens is a pure function from one `Scene` to the next (`rules/src/fight.ts`): hurt, heal, walk, next
turn. That is why one undo gives back a spell that hit six skeletons. `rules/src/moves.ts` finds where a pawn can go:
diagonals cost one cell, difficult ground two, nobody cuts the corner of a wall, and a large creature needs its whole
width. The game master is never held back: they drop any pawn anywhere, and only a move inside the gold cells is counted.

The fifteen conditions of the 2024 rules are in `rules/src/conditions.ts`: which ones hold a pawn in place, and which ones
end a spell. A held pawn has no gold cell left, unless the game master gives some back (`freed`); its own number of cells is
never overwritten, so it returns with the condition gone. Their texts are in `core/state-texts.ts`; those of invented
states belong to the campaign (`state_texts`).

A pawn keeps the name of the **spell** its creature concentrates on, and the blows that still ask for a roll (`blows`): one
roll for each blow. Both live on the pawn, so undoing a wound also undoes the reminder. The players' view receives neither.

**Areas** (`rules/src/effect-area.ts`) are a circle, a cone, a line or a square. A cell is touched when its centre is inside
and nothing blocks the straight line from the origin of the area: full walls and closed doors do, furniture does not. The
game master has the last word, by clicking a pawn. `areaIn` reads the shape and the size in the text of a spell or of an
attack, in English and in French; when it finds nothing, the area is still there to be placed by hand. While it is aimed,
an area exists only in the page. Once placed, its cells are in `fight.area` until the turn ends, outside the undo history:
undoing a wound never brings an old area back. The players receive the cells, without the name of the spell or the list of
those it touches.

**Spell slots** are spent from the fight without ever being asked for: placing an area spends nothing, and a separate click
does (`castWith`). A player's slots stay on their sheet, like their hit points. An enemy's are on its pawn (`pawns.spent`):
two skeletons made from one sheet each have their own, and the sheet never changes. `slotsOf` reads either one. A slot is a
step of the undo history like any other. The players' view receives nothing about them.

### What the players see

`playersView` (`rules/src/players-view.ts`) builds what the players may know **from nothing**, field by field. The page
uses it for the view turned towards them, and the server for `GET /api/maps/:id/players`, the only thing the second
window (`/table/:mapId`) reads. A new field is therefore secret until someone adds it there. A hidden enemy changes
nothing in it: not the gold cells, not the frame, not the numbers of the others. When a pawn cannot stop because of one,
or stops on a trap, the page keeps the message for the game master and only shows a dot on their button.

The sheet of anyone can hold a **shown name** (`shownName`). `nameOf` gives the real name, for the game master's pages
only; `seenNameOf` gives the shown one, and it is the only one `playersView` uses. The few letters under a pawn
(`labelOf`) are the same on both maps, because one screen may show either: they follow the shown name. Tests check that
the real name is in no answer sent to the players, turn after turn.

What a character carries is sent in three lists (`weapons`, `spells`, `items`), each name once, without the secret
lines: a spell written among the attacks stays with the spells.

The second window asks what is new every 400 ms. It is simple, it recovers by itself when the computer sleeps, and it
is enough for one table.

### The players' own screens

Phones, tablets and other computers on the same Wi-Fi follow through **the gate** (`server/src/gate.ts`): a second server,
on port 4310, that listens only while an invitation is open. It is the only port open to other devices. It does not hide
the rest of Foldborn, it does not know it: its routes are the page of the players, the code, what is on the table, and
the pictures of the pawns and of the cells shown at that moment. `gate.test.ts` reads every route of `app.ts` and tries it at the gate, so
a route added tomorrow is tried too.

- **The invitation** is one row (`invitation`): a code of four digits, a secret token, the map on the table, hidden or not.
  The right code puts the token in a cookie, with a name for the screen. Since both are in the database, a restart of the
  computer asks nobody for the code again. Closing deletes the row; it is ignored after twelve hours.
- Four digits can be guessed, so five wrong codes in a row close the entrance to newcomers for a minute.
- **The table** shows one map, or the landscape of the campaign. A fight that begins puts its map there, in the same
  transaction as the fight. While a map is hidden or prepared, nothing of it is sent.
- **A picture, a letter** (`handouts`) **or a shop** can take the place of the map. What is shown is one row (`showing`), ignored
  after twelve hours. Of a handout, the gate sends its text or its picture and nothing else: never its name, and never one
  that is not shown. Of a shop, it sends what `seenShop` copies, built from nothing like the rest of the players' view.
  A map put on the table, a fight that begins or an invitation that closes takes it off. If no screen is connected, the
  page shows it on this computer, full screen (`features/handouts/shown-here.ts`). The second window counts as a screen
  while it keeps asking, and for three seconds after.
- All the screens share one answer, worked out five times a second at most, and an unchanged answer is not sent again
  (`ETag`): six screens cost hardly more than one.
- **The page** is a build of its own (`src/table.ts`, the `table` project of `angular.json`), made by `make up` and read
  from `web/dist/table`. The game master's pages are not inside. It adapts to the size of the screen, never to a model.
  `close-up.ts` decides what a small screen shows of the map. `table.html` holds a script for browsers of any age, that
  says when one is too old.
- **The address** of the computer cannot be known from inside Docker: `make up` writes it in `.wifi-address`
  (`scripts/addresses.sh`). After a change of Wi-Fi, run `make up` again.
- The QR code is drawn by `rules/src/qr.ts`.

The connection is plain HTTP: whoever listens to the same Wi-Fi could read the code and what the players see, never more.

### The copies

A copy is a standard PostgreSQL dump of the whole database, in `backups/`. The name of the file says why it was made:

| Name              | Made                                                                                         | Kept            |
| ----------------- | -------------------------------------------------------------------------------------------- | --------------- |
| `fight-….dump`    | when a fight ends                                                                            | the last thirty |
| `day-….dump`      | at the first start of the day, before the migrations, then at the first hour of each new day | the last thirty |
| `before-….dump`   | when `make restore` is about to replace everything                                           | always          |
| `foldborn-….dump` | by `make backup`                                                                             | always          |

PostgreSQL's own `pg_dump` and `pg_restore` live in the database container only, so the server asks the database to run
them (`COPY … PROGRAM`), in a folder both containers share. The name of a file goes into a command: `backups.ts` refuses
any name that holds more than letters, digits, spaces, dots, dashes and parentheses. On Linux, the database
may not create a file in that folder: the server creates it empty and lets it be filled, then closes it again.

`make restore` (`server/src/restore.ts`) is a conversation in the terminal, so that it works when the interface does not
open. It speaks French when the computer does. The copy is poured into a database beside the real one
(`foldborn_coming`), refused if it is damaged, foreign or made by a newer version, brought up to date by the migrations,
and its invitation is closed: an old code must not let anyone in. Only after a “yes” is the present state copied, and the
two databases exchange their names in one transaction. The server reconnects by itself. If the present state cannot be
copied, it is set aside as `foldborn_aside`, until the next return to a copy.

## The story

A campaign has **chapters**, usually one per session. A chapter holds passages (a title and a text), the maps it
happens on (`map_ids`, in the order they were linked), the characters expected there besides the players
(`creature_ids`), dates,
a summary, a **question** and **choices**. The question is what the players have to decide at the end; each choice has a
text and the id of the chapter it leads to, or nothing yet. A single choice without any word is no decision: the story
simply goes on (`decides`, in `rules/src/story.ts`). The tree is never stored. `treeOf` works it out from the choices each
time: a chapter stands one step after the last chapter that leads to it, so two paths can meet again, and a loop does
not break it.

When a choice is taken, the chapters that can no longer be reached recede; nothing is deleted. A choice towards a chapter
that is in the trash, or a chapter whose map is, keeps its id: everything is linked again if it is restored.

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

### Who the characters are

`castOf` (`rules/src/cast.ts`) lists the people of a chapter: the players, those the game master linked, and the
innkeepers standing on its maps. The portrait (`features/cast/portrait.ts`) is the same on the chapter, beside a map and
during a fight. What it shows lives on the sheet; `voice`, `wants` and `hides` are for those the game master plays.

A note is a request of its own, `POST /api/creatures/:id/notes`. The server adds it above the others, under its day, and
grows the version of the sheet: nothing is replaced, so the page needs no version, but an old window that still has the
sheet without the note is refused as usual. During a fight the hit points are saved on that same sheet, so `FightNotes`
makes notes and saves wait for each other.

**Someone unexpected** (`features/names/stranger.ts`) draws names from `rules/src/names.ts`: first names that really exist,
sorted by ambience, and those of the reader. The choice is kept in the campaign (`names`). A name already carried by
someone in the campaign, in the trash or not, is not offered again. From a map or a fight, one request creates the
character and links them to the chapter.

### What the players discover

A chapter also has **clues** (`clues`): one sentence each, tied to no place and nobody. A clue keeps the chapter it was
written in and, once found, the chapter it was found in (`found_in`). Nothing is copied from a chapter to the next:
`leftoversOf` (`rules/src/clues.ts`) works out, each time, the clues that remain from the chapters already played on the
path taken. Ticking one anywhere therefore ticks it everywhere.

Clues and handouts have requests of their own, outside the version of the chapter: ticking a clue during the game never
conflicts with a text being written.

**Last time** (`features/story/last-time.ts`) gathers the summary of the chapter before, the decision, the clues found and
the notes of that day. Nothing is stored for it. A note taken before five in the morning belongs to the day before. The
page also holds secrets, in a red frame: it is made to be read by the game master, not to be shown.

### What the group found

`loot` holds the items: a name, how many, what it hides, the chapter where it was found, and who carries it. The **common
purse** is on the campaign, with the last share. Giving an item writes a line in the equipment of the sheet, in the same
transaction, and taking it back removes that line. Coins go in and out as differences, never as a total, so two windows
cannot erase each other. What an item hides (`hides`) follows it on the sheet, and never reaches the players' view.

**One number.** While an item waits, `loot.quantity` says how many there are. Once given, only the sheet does: its line
carries the id of the item (`lootId`), and the page of the loot reads the name and the number there. A line taken off the
sheet is no longer among what was given. Items are given one by one or all together, and those already received are
counted with them when the name and the secret are the same (`areAlike`).

At zero, the item leaves the list but its row stays, with the line of the sheet (`loot.line`), so that it can be put back
as it was. Only the last one used up in a campaign is kept. “3 potions” is read as 3 of “potions” when it is noted
(`readFound`), never when it is corrected: “10 foot pole” can be written that way.

### What an object really is

Everything that has a name, in the loot, on a sheet or in a shop, can carry a **truth** (`rules/src/truth.ts`): its real
name, the one the players read until they know better, what it does, its kind, its price. The `name` beside it is always
what the players read today, so code that knows nothing of truths gives nothing away. `reveal` writes one of the two names
there, which is how a click takes it back. What an item hides, a curse for instance, stays apart in `hides` and is never
sent.

The 258 magic items of the free rules are in `magic-list.ts`, in the code like the spells. They weigh 375 kB: only the
pages that list them load them, when they open. A few pass for another item (`lies`): the players then know nothing unless
the game master says so, even for a potion or in a shop. What the game master invents is a choice of kind `item`. As with classes, a sheet receives a copy:
deleting the item changes nobody.

### Buying and selling

A **shop** is a name, a keeper or nobody, and its `wares` in one JSON document. Prices are whole numbers of copper pieces,
which leaves no crumbs to round. `gear.ts` holds the ordinary objects and `stocks.ts` the shelves a shop can start with;
once filled, the shop owes them nothing.

`buy` and `sell` (`rules/src/market.ts`) take the purse, the sheet and the shop, and answer what they become or why it
cannot be done. `payment` uses the coins of the right metal, then the smallest, then breaks a large one. The server locks
the campaign and writes the three in one transaction (`adapters/trades.ts`), so nothing is sold twice.

`campaigns.trade` remembers the last purchase or sale only, which one button undoes. It gives back what it still finds: an
item used or revealed since does not prevent it.

### Searching

The page already holds the whole campaign, so it searches by itself, without the server: `entriesOf` lists what can be
found, `prepare` cuts it into words once, `search` compares them (`rules/src/search.ts`). `words.ts` forgets accents,
capitals and plurals; the elements of a map are found the same way. Opening an answer leads to its page, and `[appPlace]`
scrolls to the exact spot. A new kind of text must be added to `entriesOf`, or it cannot be found.

## A sheet

A sheet is one JSON document in the creature's row, described by `rules/src/sheet.ts`. Only what someone typed is
stored. Bonuses are computed each time they are shown (`computed`); a correction made by hand is kept apart, in
`corrected`, so the calculation is never lost. A sheet saved before a field existed is completed when it is read
(`completeSheet`): adding a field needs no migration.

An enemy has the same sheet as a player and a shorter page (`features/hero/foe`). Its spells use the pages of the players,
under `foes/:heroId/spells` and `foes/:heroId/choices/spells`. An enemy has no level, so nothing can work out the
difficulty of its spells: the game master writes it, with the bonus to attack.

The icon (`figure`, `color`, `image_id`) lives beside the sheet, never in it: changing a class never changes a face.

On a phone the page folds everything below the hit points into rows, each with a summary (`features/hero/sheet/folded.ts`).
What is opened stays so until the page is left. `core/narrow.ts` says when the screen is a phone's. The parts are the same
templates placed in two layouts: what can be changed on a computer can be changed on a phone.

### The monsters of the rules

The 330 monsters of the SRD 5.2.1 are in `rules/src/monster-list.ts`: in the code, never in the database. Each one holds
its figures, its texts in both languages and the official English text, word for word. A test reads that text again and
compares every figure with the sheet, so a typing mistake cannot slip in. The list weighs 1 MB: only
`import('@rules/monster-list')` may load it, from the page that adds an enemy and from the sheet of an enemy without a
power.

`monsterSheet` turns a monster into a sheet in the language of the reader. The copy is independent: changing it never
changes the model, and a later correction of the list never changes a campaign. The demo keeps the three it uses in
`demo/src/lighthouse-foes.ts`, and a test compares them with the list.

The page that adds an enemy (`features/foes`) offers the monsters, the enemies of every campaign to copy, and an empty
sheet. It comes from a map (`?map=`), where the group is then ready to be placed, or from the characters.

### How hard a fight will be

`rules/src/difficulty.ts` follows the 2024 rules: each player's level gives a budget of experience points, each enemy's
power (the “challenge rating”) gives what it is worth, and the two are compared. Only `power` is stored, on the sheet; the
points and the words are worked out each time they are shown.

- The players who count are those placed on the map. When none is, the whole campaign counts.
- A player without a level, or an enemy without a power, does not count, and the gauge names them. When nobody has a
  level, there is no gauge, only the reason.
- Hidden enemies count, neutral characters do not. Wounds, spells already cast, ground and traps change nothing, and the
  page says so.
- The level of the group is the average, rounded down. An enemy whose power is above it gets a warning, and so do more
  than two enemies per player. Nothing is ever refused.
- The gauge prepares a fight. It leaves when the fight starts.

`twinOf` recognizes an enemy made before powers existed, by its name or by the start of its name with the same hit points.
Its sheet then offers the power of the rules, and waits for a click. Neither the power nor the gauge is ever sent to the
players: a test in `server/tests/gate.test.ts` looks for them in everything a phone receives.

### What a character can choose

The species, classes, subclasses and backgrounds of the free rules are in `rules/src/ready.ts` and `ready-roles.ts`, and
the 339 spells in `spell-list.ts`: in the code, never in the database. The spells weigh 430 kB, so only the pages that
list them load `ready-spells.ts`, and only when they open.

The table `choices` holds what the game master invented, with the same fields. It belongs to no campaign: it serves in
all of them. `campaigns.hidden` says what one campaign does not offer: a group (`HIDEABLE`: `own`, `species`, `spells`…)
or the id of one invented choice. Without `items`, a campaign offers no magic item of the rules, no ready stock and no
price of its own accord.

**A sheet only keeps names and texts**, never the id of a choice. Deleting or correcting a choice therefore changes no
character, and a class that is in no list is as good as any other. `chosenOn` finds the choice again by its name, in
either language.

Five species ask for a **lineage** (`ready-lineages.ts`). `withLineage` makes one choice of the two, with the name, speed,
resistance and features of the lineage, and the sheet only receives that: `chosenOn` then recognises “Wood elf” as an elf
with its lineage. Taking another one removes what the app had written for the first, letter for letter, and nothing
else.

A background gives three points. `fill` places those the reader shared and counts the others in `pointsLeft`, which the
page and the sheet ask for until it is 0. The count, not the abilities, remembers it: scores typed by hand may already
hold the points, so “they are already there” only sets it to 0.

Everything that writes goes through `rules/src/choices.ts`: `fill` only writes in what is empty, and adds the missing
lines after the long texts; `levelUp` writes one level; the hints say what leaves the rules and never block. The page
remembers the sheet as it was before the last click (`ChoiceStore`), which is how one button undoes it all.

`rules/src/creation.ts` works out what each step still waits for (`waitsOf`) from the sheet alone: nothing is stored, so
nothing can disagree with it. `stepAfter` gives the next one, for the only golden button of the page. A list that the
campaign hides waits for nothing. A sheet copied by hand is never asked to go on: `stepToResume` answers only when the lists
already filled in a part of it. `skillsLeft` shares the skills of the sheet among the choices that offer them, so a skill
given twice leaves one to choose.

The languages (`rules/src/languages.ts`) are read from the free text of the sheet and written back into it: `languagesOn`
finds each one, `removeLanguage` takes only that one off, and the rest stays letter for letter, whatever was typed there.

The French spells are short translations written for this project, not the official ones: the page says so, and keeps the
full English text beside them.

### A rest

`restOf` (`rules/src/rest.ts`) works out what a short or a long rest changes for one character: hit points, hit dice,
spell slots, death saves. `toReread` lists the features whose text mentions a rest, because the app does not count their
uses. The page shows both before anything is written, then `PUT /api/campaigns/:id/rest` writes every sheet at once, or
none if one of them changed in between. Going back is the same request with the former values, kept in memory
(`features/rest/rest-store.ts`) until the page is reloaded.

## Files

Pictures and PDFs are stored in the `files` table, so one backup holds everything. The server recognises a file by its
first bytes, not by its name. The page cuts and shrinks pictures before sending them. The pieces of a map are apart, in
`pieces`.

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

## The online demo

The demo is the real interface, built a second time (`demo` project of `angular.json`) with a browser in place of the
server. It is a folder of files for GitHub Pages: no server, no account, nothing sent. `make demo` serves it on this
computer the way GitHub Pages would.

Every push, on any branch, runs `.github/workflows/pages.yml`: types, tests and builds. On `main`, the demo is then
published at <https://tzenf.github.io/foldborn/>. If anything fails, the demo already online stays as it is.

- `web/src/demo/demo-network.ts` takes the place of Angular's HTTP backend and hands every `/api/…` request to
  `demo/src/backend.ts`, which answers like the server with the same functions of `rules/`. The pages do not know. The
  tests in `server/tests/shared.ts` run on both, so an answer that differs fails.
- The data is one object kept in IndexedDB, with the files beside it. If the browser refuses to keep anything, it stays in
  memory and the page says so. This is the one exception to "campaign data lives in the database".
- `demo/src/lighthouse.ts` builds the campaign, in English or in French, from `lighthouse-story.ts` and
  `lighthouse-maps.ts`. Its identifiers are the same in both, so an address stays good when the language changes.
  Changing the language or starting over builds it again.
- The real pages only know the `DEMO` token (`core/demo.ts`), empty in the real build. With it, a fight offers neither
  the players' phones nor a safety copy, says so, and shows the tips of the first turn.
- GitHub Pages has no router: `demo/tools/pages.ts` writes one HTML file for each address of `demo/src/pages.ts`, so that
  none answers 404. `web/src/demo/pages.spec.ts` compares that list with the routes: a new route needs its page there.
- Pictures are asked for with relative addresses, because the demo lives under `/foldborn/`. Never start one with `/`.

## Docker

The image installs the packages in `/foldborn/node_modules` and the source is mounted beside them, in `/foldborn/app`.
Node finds packages in parent folders, so no volume is needed: an anonymous one was copied again at each start, and left
behind. Ports: 4301 for the page and 5434 for the database, both on this computer only; 4310 for the players, open to the
Wi-Fi, where nothing answers unless they are invited.

## Known limits

- The demo knows its own campaign only: the address of something a visitor created opens on their browser, and nowhere
  else.
- The app reads a magic item and does not apply it: a cloak that gives +1 to the armor class changes no number, and the
  charges of a wand are not counted.
- The PDF is shown by the browser itself. Safari on iPad shows its first page only and Chrome on Android none: a link
  opens it in a tab.
- `crypto.randomUUID()`, which names new pawns, only exists on `localhost` or over HTTPS. The game
  master's own pages therefore stay on this computer.
- A page cannot keep a phone awake over plain HTTP: the setting is made by hand on the device.
- Some phones that share their connection may keep the devices from reaching each other. The invitation then offers a
  second kind of address (IPv6); otherwise, the second window remains.
- If the answer to a save is lost on the way, the next save is refused as if another window had written: reloading shows
  what was saved, and the last action may have to be done again.
- While an enemy that is hidden or in the dark plays, the players' view names nobody and only says who comes next: they can guess that someone
  is there. The author chose to keep it so.
- All the players share what one of their characters sees. Only the cell where a character lands uncovers the map, not the
  way there, and a picture cannot be lined up again once its map is made.
- `make restore` brings back every campaign at once: what was done since the copy, in any of them, is replaced.
- A page left open during a return to a copy still shows the old state, and could save it again: it has to be reloaded.
- The copies stay on this computer. Without one kept elsewhere, they are lost with it.
