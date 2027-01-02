# Foldborn

A combat map for tabletop role-playing games, made for a beginner Dungeon Master who plays around a real table.
Draw maps, place the characters and the enemies, and find everything again at the next session.

![The first page: a twenty-sided die whose faces are landscapes](docs/pictures/first-page.jpg)

**[Play a turn in the online demo](https://tzenf.github.io/foldborn/)**: the real pages with a small campaign, in English
or in French. Nothing to install, nothing leaves your browser.

Personal project. I direct it and an AI assistant writes the code: see [How it was built](#how-it-was-built). Who it is
for, what was decided and what was left out fit in two minutes: [how the product was thought out](docs/product.md).

| A fight, seen by the game master                                                                          | The story, as a decision tree                                               |
| --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| ![A cave seen from above, with the cells a character can reach outlined in gold](docs/pictures/fight.jpg) | ![Chapters linked by the decisions of the players](docs/pictures/story.jpg) |

## Three decisions worth discussing

**1. The players' view is built from nothing.** Hiding a trap on the page is not enough: it would still be in the
data sent. `playersView` starts empty and copies only what the players may know, so a new field is secret until someone
adds it there. A hidden enemy changes nothing they receive, not even the numbers of the others.
[What the players see](docs/architecture.md#what-the-players-see)

**2. The players' phones talk to another server.** It listens only while an invitation is open, and knows a handful of
routes. A test reads every route of the real server and tries it there, so one added tomorrow is tried too. The price is
a second page to build. [The players' own screens](docs/architecture.md#the-players-own-screens)

**3. The rules are plain functions, shared by all sides.** Hurting six skeletons is one function from a scene to the
next, so one undo gives everything back. The interface, the server and the demo use the same ones, and the demo
passes the same tests as the server for the answers they share. [The online demo](docs/architecture.md#the-online-demo)

## What works today

- campaigns set in any universe, written in your own words, with twenty drawn landscapes, one you compose from a place,
  buildings and a light, or your own picture for ambience;
- the story as a decision tree: chapters, one per session, and what the players have to decide between them. A decision
  is added from the tree, paths can meet again, several endings are possible, and the path taken stays marked;
- Word and text files turned into chapters, with a list of what could not be kept;
- who each character is, from the chapter, the map or the fight, and dated notes taken in one sentence;
- clues, one sentence each, that the players can discover anywhere: tick them during the game, and those that remain
  follow into the next chapter;
- a name for someone nobody had planned, in two clicks, from ten lists of names or your own;
- a search over the whole campaign, whose answer is read without leaving the page or the fight;
- what the group finds, counted, used up or given to a player with one click, and a common purse shared in equal parts;
- the 258 magic items of the free 2024 rules, and your own: the players read “a gray cloak” until you reveal it, and a
  curse stays in red for you alone;
- shops ready in a minute, with the prices of the rules: show one on the players' screens, buy and sell in two clicks,
  from the common purse or a player's, with the change worked out and a button to take it back;
- a page to tell what happened last time: the summary, what the players chose, what they learned;
- a picture or a letter shown to the players in two clicks, on their screens or full screen on yours;
- the maps of each chapter on its page, one click away, and the text of the chapter beside them, for the game master only;
- the 330 monsters of the free 2024 rules, found by name, kind or power, their short sheet already filled in, and your own
  enemies copied from one campaign to another;
- a gauge that says whether the fight will be easy, moderate or hard for your players, before it starts, and why;
- players created with the campaign, each with a full fifth edition sheet: bonuses work themselves out and can be
  corrected by hand, and free fields hold whatever your universe counts;
- species, classes, subclasses, backgrounds, languages and 339 spells to choose from: each one says what it allows, fills
  in only what is empty on the sheet, and is undone in one click; a warning when the rules are left, never a wall;
- nothing forgotten on a new sheet: the lineage of an elf or a dragonborn, the three points of a background, and another
  skill when two choices give the same one;
- one golden button that leads from the species to the last spell, and says what is still to be chosen;
- the whole sheet on a phone, folded into rows that each say what they hold;
- a short or a long rest for the whole group: see what changes for each one, write it in one click, take it back in
  another;
- the next level explained before it is written: what it brings, the hit points, the spell slots;
- your own species, classes and spells, offered in all your campaigns, each of which can turn off those of D&D;
- the PDF a player sent, open beside the fields while you copy it;
- an icon for each player, drawn or cut from your own picture, independent of the sheet;
- 22 maps ready to use, for sixteen kinds of places from a castle to a drifting ship: take one, change everything, the
  model stays as it was. Or start from an empty ground, or from a copy of another map;
- your own picture as a map: line up the grid, mark the walls and the doors, which the players never see, and play;
- what the players have not explored stays hidden, if you want: their characters uncover the map as they move, a door
  opens on the next room, and their screens never receive the rest;
- 70 grounds and elements to draw with: those that suit the place come first, a search finds the others by name, and each
  one says whether you can walk on it;
- a map to explore, where nobody has a turn and anyone goes anywhere, then a fight as soon as you say so, and the
  exploration again after it, from where everyone stands;
- a fight where only the players have turns at first: you let the others in when you want, one by one or all at once;
- a whole fight: groups of enemies placed in one click, some of them hidden, traps and notes, the order of the turns, how
  far each one can go, hit points, states that end by themselves, doors that open and walls that break, with an undo;
- the spells and the abilities of the one who plays, enemies included, read without leaving the fight; an area of effect
  aimed on the map, stopped by the walls, that lists those it touches;
- the spell slots of the players and of each enemy, spent in one click from the fight and given back by the undo;
- all the players placed around a cell in one click;
- the fifteen conditions of the 2024 rules explained in a few lines, and the roll that keeps a spell never forgotten;
- a view for the players, on the same screen or in a second window, that never receives a secret, not even the real name
  of someone you call “the man in the coat”;
- the same view on the players' own phones, tablets or computers: they scan a QR code on the same Wi-Fi and install
  nothing, and you choose which map they see;
- a fight left in the middle and found again as it was, a copy of the database when it ends and once a day, and a way
  back to any of them;
- players, enemies and neutral characters, placed, moved and taken off with the mouse, a finger or the keyboard;
- a trash that keeps campaigns, chapters, players, enemies and maps for 30 days;
- every action saved at once in a database, with undo while the map stays open;
- an interface in English and in French.

## What it does not do

- It does not say whether an attack hits: the players roll real dice and the game master writes the result.
- There are no accounts and no online games. It is made for one table, in one room, on one computer.
- The demo has neither the players' phones nor the safety copies: both need the server.

## Start

You need Docker, and nothing else.

```bash
make up
```

Then open <http://localhost:4301>. If the players will follow on their own devices, join the Wi-Fi first: `make up`
notes the address of the computer. `make down` stops everything and keeps the campaigns; `make backup` copies them into
`backups/`; `make` lists the other commands.

Foldborn also copies them there by itself, once a day and at the end of each fight. `make restore` goes back to one of
these copies: it shows the campaigns of the copy, asks before replacing anything, and first copies what you have. To move
to another computer, put a copy in its `backups/` folder and run `make restore` there.

## How it is made

Angular shows the maps, a small Fastify server saves them in PostgreSQL, and the rules of the board are plain
TypeScript functions that both sides share. See [docs/architecture.md](docs/architecture.md).

`make test` runs more than 1,000 tests, on the rules, the server with a real database, the demo and the pages. `make demo`
builds the online demo and shows it on this computer.

## How it was built

I direct the project; [Claude Code](https://claude.com/claude-code), an AI coding assistant, writes the code, the tests, the
documentation and the texts of the demo's campaign. The commits are co-signed accordingly.

- **What I decide**: what gets built and in which order, the look (chosen among mock-ups, after rejecting others), and
  what is dropped. Nothing is coded before its story and its test are written and accepted, and no commit is made
  without my agreement.
- **How the result is checked**: written rules ([`CLAUDE.md`](CLAUDE.md)), tests, every changed page looked at once
  rendered, and my own trials.
- **Two mistakes caught that way**:
  - _Places nobody could reach._ On the first version of the demo's maps, parts of the wreck, the quay and the lantern
    room were closed off. A test that walks through every map found it before anyone played there.
  - _A button that could not be found._ An object of the group could be taken away, but I did not see how when I tried.
    One click now uses up one potion.

## Licenses

The code is under the [MIT license](LICENSE).

The fonts are Germania One and Alegreya Sans (SIL Open Font License), served with the project so that it works offline.

The monsters, species, classes, backgrounds, spells, equipment and magic items ready to use and the texts of the conditions include material from
the System Reference Document 5.2.1 (“SRD 5.2.1”) by Wizards of the Coast LLC, available at <https://www.dndbeyond.com/srd>. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0
International License, available at <https://creativecommons.org/licenses/by/4.0/legalcode>.
