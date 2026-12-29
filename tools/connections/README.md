# Connections: one way of naming and linking things, in every project

Adrian, 23 December 2026: "let's integrate it all together so I create consistency amongst all of my projects."

There is one check, and it lives here. The other projects hold only a small `connections.json` and the names on their own pages, so there are no copies to drift. Teajia (`tea-reference:claims:impact`) and i64OS (`scripts/knowledge-impact`) also use Atelier for their own work, with the same names and the same version.

It uses [MNSTRY's Atelier](https://github.com/MNSTRY/atelier) to find broken links and to show what relies on a thing before you change it. It only reads. No site or app needs it to run, so if Atelier disappears you lose the check and nothing else.

## The five rules

1. **A name is the project, then the thing.** `art:ruling:D19`, `mandala:card-links`, `teajia:claim:…`, `i64os:production-brain`. Projects: `art`, `mandala`, `teajia`, `i64os`, `ar-create`, `led`, `library`, `portfolio`, `playbooks`, `home`, `studio`, `vectorcraft`.
2. **A name never changes.** Files can move and titles can change. A name in use is never given to something else.
3. **Every fact has one home.** Other places link to its name and keep no copy.
4. **Links say one of two things:** `depends_on` (if that changes, look at this) or `supersedes` (this replaces that).
5. **One version of Atelier everywhere:** `0.5.2`, pinned exactly. Raise it here first, run the tests, then in the other projects.

## Giving something a name

A page gets this at the top. `audience` says who may read it, and it has to be true: `public` in a project anyone can read on GitHub, `private` in a private one. The label hides nothing by itself. Only the repository's own setting does that, so a page that really is private belongs in a private project.

```yaml
---
title: "What the page is"
kg:
  id: mandala:card-links
  type: document
  status: active
  audience: public
  relations:
    depends_on: ["art:part:work"]
---
```

A public project says so once, in `connections.json`: `"readBoundary": "public"`. The check then refuses a page there marked anything else. A project that says nothing is read as private.

When one page replaces another, the new one says `supersedes: ["mandala:old-guide"]` and the old one's `status` becomes `archived`. The old page stays where it is. The check points at a replaced page that still says `active`.

A table can name one thing per row. List it under `registers` in `connections.json`. This project names its decisions that way (`canon/rulings.md`) and its parts (`canon/system/parts.md`).

A row can also be a crossing: a place where a person, a piece or its words goes from one project into another. It names both sides, and what stands on each side is read from two columns (`"dependsOn": ["From", "To"]`). This project's are in `canon/journeys.md`. A crossing lives with the project that holds its door, and only once.

A set of files that already say what they are needs no `kg:` header. List it under `series` with the field that holds its lasting number, and each file gets its name from that: the 64 cards of Mandala Codes are `mandala:card:1` to `mandala:card:64`.

A register whose rows are numbered (G58, D19) owns those numbers. The check says so when another page gives one its own meaning.

## Running it

```sh
npm --prefix tools/connections ci --ignore-scripts
node tools/connections/check.mjs                        # the whole project
node tools/connections/check.mjs --on art:part:piece    # what relies on one thing
node tools/connections/check.mjs --since origin/v2      # what a change touches
node tools/connections/check.mjs --staged               # what is about to be saved to Git
node tools/connections/check.mjs --json                 # the same reading as data, to draw a map from
node tools/connections/check.mjs --with ../mandalacodes --with ../teajia --with ../ar-create --with ../i64os --with ../led --with ../vectorcraft --with ../creative-studio --with ../home-repo --with ../balicards  # every project together
npm --prefix tools/connections test
```

On GitHub it runs on each pull request and writes its report on the run's summary page. It warns and never blocks (`--advise`). It reads the public neighbours too. i64OS is private, so links into it are checked only from a computer that has it.

## Before something is saved

`--staged` reads only what is about to be saved to Git and stops at three things: a key or password, a file that holds private records (`.env`, a bank statement, a passport), and a page marked private in a public project. It uses Atelier's own guard and never repeats a key it finds. Nothing runs it by itself yet. Each project can add to it in `connections.json`:

```json
"guard": { "neverSave": ["talks/**"] }
```

Atelier also refuses browser storage and any file with "invoice" in its name. These are web apps that need both, so those two rules are left out. It asks for a review note each time a page is opened to more readers; a public project's pages are open already, so there it doesn't.

## Which projects need all of Atelier

Only two: the private catalogue (`portfolio`) and the Jack Kruse atlas (`kruse`), whose records are the thing it publishes. The others keep the small `connections.json` and are read from here. Full Atelier wants a label on every page in its reach and a side file for every web page and PDF, and naming everything is noise.

## The same few pages in every project

Every project keeps the same few pages in the same places, so nobody has to hunt. A project leaves out what it doesn't need.

| Page | What it answers | Where |
|---|---|---|
| README | What is this? | `README.md` |
| Product | What is it for, and what outcome is being worked on now? | `PRODUCT.md`, under "Product direction" and "Current outcome", named `<project>:product` |
| Instructions | How should a helper work here? | `AGENTS.md` and `CLAUDE.md`. One holds the words and the other points to it |
| Look | How should it look? | `DESIGN.md` |
| Work list | What is left, and what is finished? | `TODO.md` and `todo/archive.md` |
| Names | What can others point at? | `connections.json` |

Three projects answer the Product question somewhere else, and stay as they are: this one in `canon/README.md`, Teajia in `docs/PILLAR.md` and `docs/CONSOLIDATED_DIRECTION.md`, and the Bali cards in `PLAN.md`.

Decisions stay where each project already keeps them: `canon/rulings.md` here, `docs/product/PRODUCT.md` in AR Create, `plan/04-decisions-locked.md` in i64OS, `company/decisions.md` in the Bali cards.

An old page is marked, not deleted: its status becomes `archived`, and the page that replaced it names it under `supersedes`.

## Bringing in a project

1. Write a `connections.json` with the project's name, its neighbours, where its pages are and, if anyone can read it, `"readBoundary": "public"`.
2. Give a name to each page another project relies on. Naming everything is noise.
3. Run the check from here with `--with`.

Lightweaver (`led`) names the page that reads this site's registry: `led:registry-keepers`.

Home Repo (`home`), Creative Studio (`studio`) and VectorCraft (`vectorcraft`) are private, so they are read only from a computer that has them. Home Repo and Creative Studio keep their names in a table, `CONNECTIONS.md`, because their pages are shown on screen as they are. VectorCraft names only the pages Adrian added to it, so updates from the original project still merge cleanly.

The Bali oracle cards (`bali`) keep their names in a table too, `CONNECTIONS.md`, so the team's pages and cards stay as they are. A card's own file name is already its lasting name.

The Jack Kruse atlas (`kruse`) is a full Atelier project of its own: its records are the atlas, and it checks itself each time it publishes. It needs no `connections.json`, and nothing here points into it.

A loose folder that belongs to no repository gets one record in the private catalogue, such as `portfolio:folder:teajia-photos`. Its files stay where they are.

Adrian's library (`library`) holds the stories, teachings and meaning behind the works. It is private, so this project's CI never reads it; run the check with `--with` and its folder. Links go one way: the library points to the names here, and nothing in a public project names a library page. Read together, `--on` still shows which stories lead to a thing. The story of a single work is `library:piece:` and its catalogue number (`UL-102`). The number is already the work's lasting name, so works get no second one.

The map of how all the playbooks fit together (`playbooks`) is private too and links one way. It is drawn from `--json`, so its lines are the links stated here and nothing is typed twice.

Adrian's private catalogue (`portfolio`, the atelier-portfolio repository) lists his repositories and points at things here. It is private and links one way, like the library. Its record of a thing is its own, such as `portfolio:card:32`, and relies on the real one, `mandala:card:32`.

Keep out of it: customers, keepers, guests' words, stock and anything else that lives in a database. Names here are for pages, decisions and parts.
