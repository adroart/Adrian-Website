---
layer: why
status: living
date: 2026-12-16
owner: Adrian
sites: both
supersedes: none
superseded_by: none
---

# Start here · Adrian Rasmussen, the whole body of work

One page for Adrian and for every agent. If you read nothing else, read this.

## The one idea
Every piece Adrian has released into the world belongs to one living artwork,
the Resonant Grid. Each piece is a light. Each caretaker feeds it.
Two sites show it: adrianrasmussen.com holds the works, the sales and the one
ownership record. mandalacodes.com holds the oracle and the 64 codes.
The Atlas connects them.

## Before you do anything
1. Read [the rulings](rulings.md). They are Adrian's decisions and they bind.
2. If a plan, a default or your own idea disagrees with a ruling, the ruling wins.
3. A new decision from Adrian goes into rulings.md in the same change. Always.
4. To see what version 2 is, space by space, open [the blueprint](blueprint.md): where each part sits, what it is for, how it looks now, its status and next step. Adrian picks looks and checks cards off on its page; his picks come back here.

## The seven layers (higher wins)
| Layer | Open this | It answers |
|---|---|---|
| 1 Why | [why/](why/README.md) | What is this for |
| 2 Rulings | [rulings.md](rulings.md) · [the locked words](../todo/plans/collector-screen-wording.md) | What is decided |
| 3 System | [system/](system/README.md) | How the grid, the registry, the 64 and the voice work |
| 4 Plan | [the blueprint](blueprint.md) · [the journeys](journeys.md) · [the launch plan](launch-plan.md) · [the build plan](../todo/plans/art-experience.md) · [the backlog](../todo/plans/rebuild/backlog.md) | What we are building: every space as a visual card, then the order |
| 5 Content | [stories](../content/stories/) · [the catalogue](../data/mockData.ts) | The works and the words. The writings come from his private book (W19) |
| 6 Build | [CLAUDE.md](../CLAUDE.md) · [the file index](../INDEX.md) | Code, tests, runbooks |
| 7 Archive | [archive](../todo/plans/archive/) | What used to be true |

## What each site owns
| Thing | Its one home |
|---|---|
| Rulings, the Why, the grid system | This folder. Mandala Codes points here and keeps no copy |
| The locked collector wording | [todo/plans/collector-screen-wording.md](../todo/plans/collector-screen-wording.md). Never paraphrased anywhere |
| Who owns which piece, plates, codes, what was paid | The art site's registry database. Mandala Codes reads the public feed and never writes |
| The catalogue of works, prices, stock | The art site, [data/](../data/). Mandala Codes links to the exact work |
| The 64 cards, their names and prose | Mandala Codes, `oracle/cards/`. The art site reads the card name and never keeps the prose |
| How a card is written | Mandala Codes, `oracle/GUIDELINE.md` |

The full table, with the other repos, is [system/two-sites.md](system/two-sites.md).

## The locked words
[todo/plans/collector-screen-wording.md](../todo/plans/collector-screen-wording.md) is the long form of the Rulings layer: every collector screen in Adrian's voice. Its status is **ruled**. It carries no header on purpose, because any change to it is flagged in review. Its pictures are [collector-flow-preview.html](../todo/plans/collector-flow-preview.html) and [collector-flow-chart.html](../todo/plans/collector-flow-chart.html).

## The header every document carries
Every file in `canon/` opens with this block. Living plans in `todo/plans/` carry it too.

```yaml
---
layer: rulings        # why · rulings · system · plan · content · build · archive
status: ruled         # ruled · living · superseded
date: 2026-12-16      # the day the status last changed
owner: Adrian
sites: both           # art · mandala · both
supersedes: none      # the address of the file this one replaced, or none
superseded_by: none   # filled in only when status is superseded
---
```

**ruled** means Adrian decided it. Only files in `canon/` may say so. **living** means true today and expected to move. **superseded** means no longer true; it names what replaced it and is kept in the archive, never deleted.

## Open conflicts
Listed in [rulings.md, Open conflicts](rulings.md#open-conflicts-found-16-december-2026). Each needs a fix or Adrian's word.

## Waiting on Adrian
1. The network section of the positioning document on Mandala Codes (carriers, verified badges, founding nodes): which parts still stand beside the Resonant Grid? (rulings.md conflict 15)
2. The exact wording for a piece's count ("The third of ten at this size"); the counts and "never the word edition" are settled (P13 to P15). (rulings.md conflict 16)

Answered 16 December 2026: the folder is called `canon` (H8); "never bronze" is a ruling (W14); the "Make yours" door on Mandala Codes is retired (R8); the 90 cm Doorways is at a shop in Canggu and still his (S5).

## Where this came from
The structure was proposed in [todo/plans/taxonomy/taxonomy.md](../todo/plans/taxonomy/taxonomy.md) and Adrian said yes on 16 December 2026. The survey of documents in other repos is [todo/plans/taxonomy/parallel-docs.md](../todo/plans/taxonomy/parallel-docs.md).
