# Connections: one way of naming and linking things, in every project

Adrian, 23 December 2026: "let's integrate it all together so I create consistency amongst all of my projects."

This is a shared module. Adrian-Website owns it. Other projects hold a copy, recorded in their `shared-modules.lock.json`. Change it here, then copy it out.

It uses [MNSTRY's Atelier](https://github.com/MNSTRY/atelier) to find broken links and to show what relies on a thing before you change it. It only reads. No site or app needs it to run, so if Atelier disappears you lose the check and nothing else.

## The five rules

1. **A name is the project, then the thing.** `art:ruling:D19`, `mandala:card-links`, `teajia:claim:…`, `i64os:production-brain`. Projects: `art`, `mandala`, `teajia`, `i64os`, `ar-create`, `led`.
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

A register whose rows are numbered (G58, D19) owns those numbers. The check says so when another page gives one its own meaning.

## Running it

```sh
npm --prefix tools/connections ci --ignore-scripts
node tools/connections/check.mjs                        # the whole project
node tools/connections/check.mjs --on art:part:piece    # what relies on one thing
node tools/connections/check.mjs --since origin/v2      # what a change touches
node tools/connections/check.mjs --with ../mandalacodes # links between projects too
npm --prefix tools/connections test
```

On GitHub it runs on each pull request and writes its report on the run's summary page. It warns and never blocks (`--advise`).

## Bringing in a project

1. Copy `tools/connections/` and `.github/workflows/connections.yml`.
2. Write a `connections.json` with the project's name, its neighbours and its pages.
3. Name only what another page or project already relies on. Naming everything is noise.

Keep out of it: customers, keepers, guests' words, stock and anything else that lives in a database. Names here are for pages, decisions and parts.
