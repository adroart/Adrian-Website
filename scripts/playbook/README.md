# The playbook

Shows, step by step and on real screens, how someone gets what they came for. It has two pages, made from separate data so nothing private can slip into the clean one:

- **clean**: for visitors. Made only from `playbook.json` and the screens.
- **private**: for Adrian, with a map, what happens behind each step, and a place to mark a step or ask for a change. Its extra data is never kept in this public repository. It can also hold `onward` (where a step or a part goes on in another project's playbook), `missing` (paths nobody has walked yet) and `others` (the address of the map of all the playbooks).

Every step has the same shape, so every path reads alike: what to do (`line`), why it matters (`why`), and, where something can go wrong, what to do then (`stuck`). The last step says what comes next (`next` on the journey: `{ journey, when }`), so no path ends at a wall. In the private data `pairs` joins the two sides of one moment, such as a buyer's request and Adrian's reading of it: `[theirs, his]`.

Every step is also read twice, once as someone who has never been here and once as an expert marketer: does it serve what the site is for, would a stranger understand it, and does it make them want the next step? The private data keeps this in `eyes` on the step (`{ first, market, changed }`). It is Claude's reading and says so; no real visitor was asked.

## Walk a journey again

```
node scripts/playbook/walk.mjs --out <shots folder> [--only buy-piece,gift] [--also <file>]
```

It builds a throwaway copy of version 2 with keeping turned on there only, an empty database, made-up people and a pretend mail service. It walks each journey on a phone's screen, takes each step, and reads from the page where every numbered mark sits. A journey fails when a step no longer leads to the next one. All of them take about five minutes with `PLAYBOOK_REUSE=1`, which keeps the last build; one takes about one. The practice copy sits in `/tmp/playbook-practice` (or `PLAYBOOK_DIR`).

`walk.mjs` holds the journeys, `kit.mjs` what they share (a phone, signing in, keeping a piece), `practice.mjs` the practice site and `pictures.mjs` the photographs. `--also` adds journeys kept outside this repository, such as the studio's own. A walk can let days go by on the practice copy only, for a path that waits, such as a keeper who does not answer for thirty days.

## Make the pages

Put a photograph for each journey that names a `picture` beside the screens (square, 360 px), then:

```
node scripts/playbook/build.mjs --shots <shots folder> --out <folder> [--private <file>]
```

## When you change a screen on a journey

Walk it again, correct its sentence in `playbook.json` if it no longer fits, and make the pages again. Step ids never change: marks and notes hang on them. In the private data, raise the step's `rev`, so an earlier tick shows as belonging to the older version.

A new journey gets its walk in `walk.mjs`, its words in `playbook.json` (a `why` on every step, and `next`) and a row under "Walked step by step" in [canon/journeys.md](../../canon/journeys.md), named by its id here. Which spaces join which is on the same page, and so is every crossing into another project (Journey 3 there): when a path starts or ends in Mandala Codes or Lightweaver, give it a row. The words on the screens belong to the site, not here.
