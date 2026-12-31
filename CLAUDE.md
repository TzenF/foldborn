# CLAUDE.md

**Foldborn**: a combat map for a beginner Dungeon Master and their players around a real table. Personal project, built
solo; the author is the first user. Code, comments, docs and commits are in **English**; the interface is in English and
French; chat with the author in French.

## Absolute rules

1. **Never commit or push without explicit permission for that specific commit.** Same for anything that rewrites or
   destroys history or files. At the end of a task: summarise, propose a message, wait.
2. **Ask before adding a dependency**: say why, and what we would do without it.
3. **Never modify an existing migration** in `db/migrations/`: add a new numbered file.
4. **Never erase the `foldborn_db-data` volume** (`docker compose down -v`): it holds the real campaigns.
5. **Campaign data lives in the database**, never in the browser's storage, which Safari may clear.
   One written exception: the online demo (`demo/`, `web/src/demo/`), where nothing is worth keeping.
6. No secrets in the repository. Everything stays free, and works without an internet connection.
7. **Design first.** Nothing is coded without its user story and its test in the requirements document, tab "User stories
   et tests": https://claude.ai/artifact/KXGPaa8W3UuUzAx5A9u1Hi. A story marked "À confirmer" waits for the author's answer.
   A new idea becomes a story there first. Whatever is unclear, ask; never fill the gap with an assumption in code.

## How to work

- One stage of the requirements at a time, in their order; update the state of each story when its test passes.
- One small step at a time, tested, before the next. No abstraction "for later".
- Say clearly what was not verified. Look at every page you change, rendered, before saying it is done.
- The players' view never lists what a player can do, only who they are and what they have: it would limit what they
  invent. Whatever they must not know is left out in `rules/src/players-view.ts`, never hidden by the page.
- Other devices reach only the gate (`server/src/gate.ts`). Never give it a route that is not for the players, and never
  open another port to the network.
- The online demo runs the same pages. A new route, or a rule the server applies, goes in `demo/src/backend.ts` too: the
  tests of `server/tests/shared.ts` run on both. No real campaign ever goes into it.
- The repository is public, and a push to `main` publishes the demo once the tests pass: ask before pushing.
- Read `docs/architecture.md` before touching the schema, the saving of maps or the Docker files.

## Commands

`make up`, `make down`, `make test` (or `test-rules`, `test-web`), `make lint`, `make format`, `make build`, `make backup`,
`make demo` (the online demo, on this computer).
After changing a `package.json`, refresh `package-lock.json`, then `make up` rebuilds the image.

## Code conventions

- Every function and class has a one-sentence comment saying what it does.
- `rules/` holds pure functions and imports nothing from the server or the interface.
- SQL only in `server/src/adapters/`, with parameters. The server runs TypeScript directly with Node: imports end in
  `.ts`, and no syntax that needs compiling (`enum`, parameter properties).
- Angular: standalone components, `signal` / `computed`, `inject()`, `@if` / `@for`, no `any`. HTTP only through
  `core/api.ts`. Tested elements carry a `data-testid`; every component has a spec.
- A page names its browser tab with `core/tab-title.ts`: the page, then the campaign, never the name of an enemy, a map or
  a chapter, which the players could read. What opens a field puts the cursor in it with `shared/cursor.ts`.
- American spelling in every English text (`core/spelling.spec.ts`); in French, `of` and `to` of `core/french.ts` before a
  name.
- Every text is in `core/texts.ts`, those of a fight in `core/fight-texts.ts`, those of the players'
  screens in `core/table-texts.ts`, those of exploring and of own pictures in `core/explore-texts.ts`, in both languages. Raw style values live in `styles/_tokens.scss`.
- Design: dark worlds, strong colours, large contrasts of scale. Gold is for the players and for the main action, one per
  page; red for the enemies. A button looks like one: no underlined text. Two buttons never touch: at least `$space-2`
  between them, on every side, also inside a line that repeats. No uppercase labels above titles, no rounded card kits,
  no empty-looking page.
