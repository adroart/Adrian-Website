# Connections: one way of naming and linking things, in every project

Adrian, 23 December 2026: "let's integrate it all together so I create consistency amongst all of my projects."

There is one check, and it lives here. The other projects hold only a small `connections.json` and the names on their own pages, so there are no copies to drift. Teajia (`tea-reference:claims:impact`) and i64OS (`scripts/knowledge-impact`) also use Atelier for their own work, with the same names and the same version.

It uses [MNSTRY's Atelier](https://github.com/MNSTRY/atelier) to find broken links and to show what relies on a thing before you change it. It only reads. No site or app needs it to run, so if Atelier disappears you lose the check and nothing else.

## The five rules

1. **A name is the project, then the thing.** `art:ruling:D19`, `mandala:card-links`, `teajia:claim:…`, `i64os:production-brain`. Projects: `art`, `mandala`, `teajia`, `i64os`, `ar-create`, `led`, `library`, `portfolio`, `playbooks`, `home`, `studio`, `vectorcraft`.
2. **A name never changes.** Files can move and titles can change. A name in use is never given to something else.
3. **Every fact has one home.** Other places link to its name and keep no copy.
4. **Links say one of two things:** `depends_on` (if that changes, look at this) or `supersedes` (this replaces that).
5. **One version of Atelier everywhere:** `0.4.0`, pinned exactly. Raise it here first, run the tests, then in the other projects.

## Giving something a name

A page gets this at the top. `audience` is always `private`, so nothing is ever exported by accident.

```yaml
---
title: "What the page is"
kg:
  id: mandala:card-links
  type: document
  status: active
  audience: private
  relations:
    depends_on: ["art:part:work"]
---
```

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
node tools/connections/check.mjs --json                 # the same reading as data, to draw a map from
node tools/connections/check.mjs --with ../mandalacodes --with ../teajia --with ../ar-create --with ../i64os --with ../led --with ../vectorcraft --with ../creative-studio --with ../home-repo  # every project together
npm --prefix tools/connections test
```

On GitHub it runs on each pull request and writes its report on the run's summary page. It warns and never blocks (`--advise`). It reads the public neighbours too. i64OS is private, so links into it are checked only from a computer that has it.

## Bringing in a project

1. Write a `connections.json` with the project's name, its neighbours and where its pages are.
2. Give a name to each page another project relies on. Naming everything is noise.
3. Run the check from here with `--with`.

Lightweaver (`led`) names the page that reads this site's registry: `led:registry-keepers`.

Home Repo (`home`), Creative Studio (`studio`) and VectorCraft (`vectorcraft`) are private, so they are read only from a computer that has them. Home Repo and Creative Studio keep their names in a table, `CONNECTIONS.md`, because their pages are shown on screen as they are. VectorCraft names only the pages Adrian added to it, so updates from the original project still merge cleanly.

A loose folder that belongs to no repository gets one record in the private catalogue, such as `portfolio:folder:teajia-photos`. Its files stay where they are.

Adrian's library (`library`) holds the stories, teachings and meaning behind the works. It is private, so this project's CI never reads it; run the check with `--with` and its folder. Links go one way: the library points to the names here, and nothing in a public project names a library page. Read together, `--on` still shows which stories lead to a thing. The story of a single work is `library:piece:` and its catalogue number (`UL-102`). The number is already the work's lasting name, so works get no second one.

The map of how all the playbooks fit together (`playbooks`) is private too and links one way. It is drawn from `--json`, so its lines are the links stated here and nothing is typed twice.

Adrian's private catalogue (`portfolio`, the atelier-portfolio repository) lists his repositories and points at things here. It is private and links one way, like the library. Its record of a thing is its own, such as `portfolio:card:32`, and relies on the real one, `mandala:card:32`.

Keep out of it: customers, keepers, guests' words, stock and anything else that lives in a database. Names here are for pages, decisions and parts.
