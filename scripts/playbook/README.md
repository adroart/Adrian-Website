# The playbook

Shows, step by step and on real screens, how someone gets what they came for. It has two pages, made from separate data so nothing private can slip into the clean one:

- **clean**: for visitors. Made only from `playbook.json` and the screens.
- **private**: for Adrian, with a map, what happens behind each step, and a place to mark a step or ask for a change. Its extra data is never kept in this public repository.

## Walk a journey again

```
node scripts/playbook/walk-claim.mjs --out <shots folder>
```

It builds a throwaway copy of version 2 with keeping turned on there only, an empty database, made-up people and a pretend mail service. It walks from the plate's address to the keeper's page, takes each screen, and reads from the page where every numbered mark sits. It fails when a step no longer leads to the next one. About two minutes; with `PLAYBOOK_REUSE=1` it keeps the last build and takes one. The practice copy sits in `/tmp/playbook-practice` (or `PLAYBOOK_DIR`).

## Make the pages

Put the piece's photograph beside the screens as `piece.jpg` (square, 360 px), then:

```
node scripts/playbook/build.mjs --shots <shots folder> --out <folder> [--private <file>]
```

## When you change a screen on a journey

Walk it again, correct its sentence in `playbook.json` if it no longer fits, and make the pages again. Step ids never change: marks and notes hang on them. In the private data, raise the step's `rev`, so an earlier tick shows as belonging to the older version.

A new journey gets a row under "Walked step by step" in [canon/journeys.md](../../canon/journeys.md), named by its id here. Which spaces join which is on the same page. The words on the screens belong to the site, not here.
