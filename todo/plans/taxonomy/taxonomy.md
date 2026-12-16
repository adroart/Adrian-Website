# Where everything lives · a structure for the whole body of work

Written 16 December 2026 by Fable, for Adrian and for every agent that comes after. A proposal until Adrian says yes. The picture version is `index.html` in this folder. Look at that first.

**What this answers.** "How do we create the taxonomy for this and structuring and bring it all back together?"

**Why it is needed.** Your decisions are good and they are scattered. The dot ruling (size is the piece, glow is the love) sat in a long plan as a "tunable", and a default overrode it. Nothing was lost, it was only filed where the next reader did not look. The cure is not more writing. It is one front door, seven shelves, and a rule that a decision is written on the same shelf every time.

## The seven layers

Think of the body of work as a house with seven floors. Each floor answers one question. A document belongs on exactly one floor.

| Layer | The question it answers | How often it changes | Who may change it |
|---|---|---|---|
| **1 · Why** | What is this for? Your intention, and the one idea | Almost never | Only you |
| **2 · Rulings** | What have you decided, that binds everyone? | When you decide something | Only you. An agent records it, in your words |
| **3 · System** | How do things work? The Resonant Grid, the registry, the 64 codes, the two sites, your voice | When a ruling changes it | Agents, following the rulings |
| **4 · Plan** | What are we building, and in what order? | Every week | Agents, with your yes on what you will see |
| **5 · Content** | The works, the words, the stories, the photographs | When you make something | You make it. Agents place it |
| **6 · Build** | The code, the tests, the runbooks | Every day | Agents |
| **7 · Archive** | What used to be true | Only grows | Nothing is deleted. It is marked and moved here |

**The order is the order of authority.** When two documents disagree, the higher layer wins. A plan can never override a ruling. A default in code can never override a ruling. If something lower disagrees with something higher, the lower one is wrong and gets fixed, not argued.

Inside the Rulings layer the existing order still holds: the locked collector wording first, then your picks, then the rest.

## One home per layer

Layers 1 to 3 are the part that must exist only once for both sites. They get one new folder, in the art site's repo, called `canon`. Everything else stays where the workspace already keeps it.

| Layer | Its home | What is in it |
|---|---|---|
| 1 · Why | `Adrian-Website/canon/why/` | The one idea, your charter, the totality |
| 2 · Rulings | `Adrian-Website/canon/rulings.md` | The register. One row per decision. It points at the long sources, which stay where they are |
| 3 · System | `Adrian-Website/canon/system/` | One page per system: the grid, the identities, the two sites, the voice. Short pages that point at the long references |
| 4 · Plan | `todo/plans/` in each repo, as now | The build plan, the framework, the backlog |
| 5 · Content | `content/` and `data/` in the art site, `oracle/cards/` in Mandala Codes | Stories, the catalogue, the 64 cards |
| 6 · Build | The code, `tests/`, `docs/` (runbooks and references), `CLAUDE.md`, `INDEX.md` | How it is made and kept |
| 7 · Archive | `todo/plans/archive/` in each repo | Superseded plans, each with a note at the top saying what replaced it |

**Why the art site holds the canon.** It already holds the one ownership record (ruling G28), the locked wording, and the rulings register, which already covers Mandala Codes rows. One site must be the keeper, and this is the one whose record everything else reads.

**Why `todo/plans/` is not renamed.** The workspace rule already says a plan lives beside its to do and dies with its task, while the things above it must outlive any task. The canon folder is that "above". Nothing in the workspace convention changes.

## The front door

One page. It is the only link you ever need to open, and the first thing any agent reads.

**Where it lives:** `Adrian-Website/canon/README.md`. GitHub shows a folder's README by itself, so the link to the `canon` folder is the front door: `https://github.com/adroart/Adrian-Website/tree/main/canon`.

**What it says.** The first thirty lines, drafted:

```markdown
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

## The seven layers (higher wins)
| Layer | Open this | It answers |
|---|---|---|
| 1 Why | [why/](why/README.md) | What is this for |
| 2 Rulings | [rulings.md](rulings.md) · [the locked words](../todo/plans/collector-screen-wording.md) | What is decided |
| 3 System | [system/](system/README.md) | How the grid, the registry, the 64 and the voice work |
| 4 Plan | [the build plan](../todo/plans/art-experience.md) | What we are building, in order |
| 5 Content | [stories](../content/stories/) · [the catalogue](../data/mockData.ts) | The works and the words |
| 6 Build | [CLAUDE.md](../CLAUDE.md) · [the file index](../INDEX.md) | Code, tests, runbooks |
| 7 Archive | [archive](../todo/plans/archive/) | What used to be true |

## What each site owns
| Thing | Its one home |
|---|---|
| Rulings, the Why, the grid system | This folder. Mandala Codes points here and keeps no copy |
```

Below those thirty lines the page continues with the rest of the ownership table (given further down in this document), the list of open conflicts, and "waiting on Adrian".

## The mapping · where today's files go

**Move** means `git mv`, with a three line note left at the old address for one month. **Stay** means the file does not move and only gains a header and a line in the front door. Files that many others link to, or that tests read by address, stay. That keeps the work to an afternoon.

### Adrian-Website

| # | Today | Layer | Home | Move or stay |
|---|---|---|---|---|
| 1 | `todo/plans/rulings.md` | Rulings | `canon/rulings.md` | **Move.** It is new and nothing links to it yet |
| 2 | `todo/plans/rebuild/framework/totality.md` | Why | `canon/why/totality.md` | **Move.** Two inbound links |
| 3 | `docs/Artwork Registry - A Living Lineage.docx` | Why | `canon/why/charter.md` (a plain text copy) | **New copy.** The Word file stays in `docs/` as the original |
| 4 | (new) | Why | `canon/why/README.md` | **New.** One screen: the one idea, the pillar paragraph, the charter's closing line. Quotes only, each with its source |
| 5 | `todo/plans/rebuild/framework/grid-system-source.md` | System | `canon/system/grid.md` | **Move.** Ten inbound links to fix, among them CLAUDE.md. Line numbers do not change, so every "GRID:15" citation still holds |
| 6 | (new) | System | `canon/system/identities.md` | **New.** The six identities and the life of a piece, folded from the September audit |
| 7 | (new) | System | `canon/system/two-sites.md` | **New.** Who owns what. The table below, and nothing more |
| 8 | (new) | System | `canon/system/voice.md` | **New.** Your voice rulings in one place, folded from the art door note, the positioning document's language rules and the SEO rules in CLAUDE.md |
| 9 | `docs/registry-master-reference.md` | System | stays in `docs/` | **Stay.** Tests and scripts read `docs/registry-*` by address. Listed in `canon/system/README.md` |
| 10 | `docs/piece-record-format.md`, `docs/registry-custodian-guide.md` | System | stays | **Stay.** Same reason |
| 11 | `docs/MEDIA-DELIVERY.md` | System | stays | **Stay** |
| 12 | `todo/plans/collector-screen-wording.md` | Rulings (the long form) | stays | **Stay, and do not add a header.** 31 files point at it and the review rules flag any change to it. Its status lives in the front door |
| 13 | `todo/plans/collector-wording-workbook.md` | Rulings (in progress) | stays | **Stay** |
| 14 | `todo/plans/the-collector-journey.md` | System | stays | **Stay.** 13 inbound links. Header added |
| 15 | `todo/plans/collector-flow-preview.html`, `collector-flow-chart.html` | System (pictures) | stays | **Stay** |
| 16 | `todo/plans/rebuild/design/picks.md` | Rulings (source) | stays | **Stay.** The register cites it by line |
| 17 | `todo/plans/rebuild/decisions.md` | Rulings (source) | stays | **Stay** |
| 18 | `todo/plans/art-experience.md` | Plan | stays | **Stay.** It is the Plan layer's index |
| 19 | `todo/plans/rebuild/framework/README.md`, `spaces.md`, `features.md`, `structure.md`, `atlas-woven.md`, `dissection-and-light.md`, `opening-candidates.md`, `render-briefs.md` | Plan | stays | **Stay.** Header added. Old thread and old opening text marked where the register lists it |
| 20 | `todo/plans/rebuild/framework/creation-list.md` | Plan (your list) | stays | **Stay.** Tests read it by address |
| 21 | `todo/plans/rebuild/backlog.md`, `build.md`, `v2.md`, `v2-next.md`, `agents.md`, `evidence.md`, `baseline.md` | Plan | stays | **Stay** |
| 22 | `todo/plans/rebuild/design/fable-direction.md` | Plan (design book) | stays | **Stay.** Header says which parts the picks replaced |
| 23 | `TODO.md` | Plan | stays | **Stay** |
| 24 | `content/stories/*.md` (seven stories) | Content | stays | **Stay.** Add to the framework's story slot plan |
| 25 | `data/mockData.ts`, `data/qrRegistry.ts` | Content | stays | **Stay** |
| 26 | `CLAUDE.md` | Build | stays | **Stay.** Its opening gains one line: "Start at canon/README.md". Its copy of the SEO and wording rules shrinks to a pointer at `canon/system/voice.md` over time, not in the first afternoon |
| 27 | `DESIGN.md`, `PRODUCT.md` | Build | stays | **Stay.** One line at the top of each: DESIGN describes the live site, not version 2; PRODUCT describes the admin only |
| 28 | `HANDOFF-COLLECTOR.md`, `HANDOFF-BUILD.md`, `HANDOFF.md`, `HANDOFF-FRESH-CHAT.md`, `HANDOFF-INVOICE-LAUNCH.md` | Build | stays | **Stay.** Each gets a status header. The ones that are finished move to archive on a later pass |
| 29 | `docs/superpowers/specs/*`, `docs/superpowers/plans/*` | Build (references) | stays | **Stay** |
| 30 | `docs/rehearsal-2026-12-15.md`, `docs/research/*` | Build (evidence) | stays | **Stay.** Already dated by name |
| 31 | `todo/plans/living-legacy.md` | Archive | `todo/plans/archive/` | **Move.** Already marked superseded at its top |
| 32 | `todo/plans/photography.md` | Archive | `todo/plans/archive/` | **Move**, with a note: replaced by ruling P1 and `docs/MEDIA-DELIVERY.md` |
| 33 | `todo/plans/clerk-production-launch.md`, `docs/auth-clerk-vs-alternatives.md` | Archive | `todo/plans/archive/` | **Move.** The login system they describe was replaced |
| 34 | `docs/IMAGE-WORKFLOW-PLAN.md` | Archive | `todo/plans/archive/` | **Move.** CLAUDE.md already calls it superseded |
| 35 | `docs/phase-2-mandala-split.md`, `docs/claude-tasks-archive-2026-05.md` | Archive | `todo/plans/archive/` | **Move.** The split is done |
| 36 | `todo/plans/shop-launch.md` | Plan, waiting on you | stays | **Stay**, with a header naming the open question (cart or "Acquire") |

### Mandala Codes

| # | Today | Layer | Home | Move or stay |
|---|---|---|---|---|
| 37 | `CLAUDE.md` | Build | stays | **Stay.** Gains the pointer block shown below |
| 38 | `THINKING.md` | Rulings (source) | stays | **Stay.** The register cites it by line. New entries also add their row to the register |
| 39 | `PRODUCT.md`, `todo/plans/overarching-plan.md` | Plan | stays | **Stay** |
| 40 | `oracle/GUIDELINE.md`, `oracle/cards/` | System and Content, owned here | stays | **Stay.** This is the one home of the oracle writing. The art site points at it |
| 41 | `oracle/MARKETING_POSITIONING.md` | Why and Rulings (source), partly superseded | stays | **Stay**, with a header: which sections stand, which the grid rulings replaced |
| 42 | `todo/plans/atlas-interface-redesign.md`, `atlas-simplification-2026-11-16.md`, `atlas-dim-world.md`, `living-art-legacy.md`, `claim-code-integration.md` | Rulings (source) | stays | **Stay.** Each gets a header naming the rulings that came from it and the ones that replaced it |
| 43 | `todo/plans/piece-page-acquisition.md`, `piece-page-buildout.md`, `piece-page-clarity.md` | Archive | `todo/plans/archive/` | **Move**, after you confirm the "Make yours" door is retired |
| 44 | `oracle/CONCEPT.md` and the older writing guides | Archive | stays in place | **Stay.** Each already carries a two line notice pointing at the guideline |
| 45 | `docs/card-link-contract.md`, `docs/ledger-successor.md`, `todo/plans/honest-boundary.md` | Build | stays | **Stay** |
| 46 | `DESIGN.md` | Build | stays | **Stay** |

## Two sites and the other repos, one source, no copies

**The rule: every fact has one home. Everywhere else holds a link to it, never a copy.**

| Thing | Its one home | Everyone else |
|---|---|---|
| The Why, the rulings, the grid system, the identities, the voice | Art site, `canon/` | Mandala Codes, i64os, AR Create and the workspace each hold one line pointing at the front door |
| The locked collector wording | Art site, `todo/plans/collector-screen-wording.md` | Never paraphrased anywhere |
| Who owns which piece, plates, codes, what was paid | Art site, the registry database | Mandala Codes reads the public feed. It never writes |
| The catalogue of works, prices, stock | Art site, `data/` | Mandala Codes links to the exact work |
| The 64 cards, their names and prose | Mandala Codes, `oracle/cards/` | The art site reads the card name. It never keeps the prose |
| How a card is written | Mandala Codes, `oracle/GUIDELINE.md` | Linked |
| The join between the 64 cards and the catalogue | Mandala Codes, the card link check | The art site is its second input |
| How you sound (cadence, positions) | i64os, `voice-profile.md` and `body-of-work.md` | `canon/system/voice.md` links up to them and holds only your rulings |
| How things should look to you | i64os, `visual-taste.md` | Linked from the front door |
| The art voice note for publishing | AR Create, `editorial/brands/art.md` | It keeps its own shape for that app, and cites `canon/system/voice.md` as its source for rulings |
| The workspace routing table and to do rules | The workspace repo | Linked |

**How the pointing is done.**

- Links between repos are written as full GitHub addresses, never as `../` paths. A `../` link works on one Mac and breaks on GitHub, where you read.
- Mandala Codes gets this block near the top of its `CLAUDE.md`, and nothing else is copied across:

  ```markdown
  ## Start here
  Adrian's rulings, the Why and the grid system live in one place for both sites:
  https://github.com/adroart/Adrian-Website/tree/main/canon
  Read rulings.md there before any Atlas, globe, caretaker or piece page work.
  This repo keeps no copy. Rows marked MC are this site's. A ruling made here is
  added there in the same piece of work.
  ```

- i64os `Art.md` and `Oracle.md` lose their stale site facts and gain the same one line. They are loaded into every session, so this is the cheapest correction in the whole list.
- The canon must reach the `main` branch of the art site, not only `v2`, so that the link works for every repo. It is documents only and changes nothing a visitor sees.
- The three places that each paste the "never a zip" rule keep it for now. It becomes a row in the register (it already is, H1), and the pasted copies become pointers when those files are next edited.

## Naming and the header

**Names.**

- Lower case words joined by hyphens: `two-sites.md`. No spaces, no capitals, except the few names every tool expects (`README.md`, `CLAUDE.md`, `TODO.md`, `INDEX.md`).
- A living document has no date in its name. It is updated in place.
- A dated record (an audit, a rehearsal, a research note) starts with its date: `2026-12-15-rehearsal.md`. It is never edited after its day.
- One subject, one file. If a second file about the same subject appears, one of them is superseded that day.
- A superseded file keeps its name when it moves to the archive, so old links can still be traced.

**The header.** Every document in `canon/` and `todo/plans/` opens with these lines. GitHub shows them as a small table at the top.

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

**The three statuses, in plain words.**

- **ruled** = you decided it. It does not change unless you say so, and when you do, the old row moves to Superseded with your words and the date.
- **living** = true today and expected to change as the work moves. Most System and Plan pages.
- **superseded** = no longer true. It names what replaced it. It is kept, never deleted.

A proposal you have not yet said yes to is **living** and says "A proposal until Adrian says yes" in its first line, as the framework files already do.

The one file that never gets a header is the locked collector wording. Changing it at all is flagged in review, so its status is stated in the front door instead.

## The one rule that would have saved the dot

**A decision is recorded in `rulings.md` in the same change that records it anywhere else.**

In practice, for an agent:

1. You say something that decides a matter: your words, a pick on a board, or a yes to a named option.
2. The agent writes the row in `canon/rulings.md` first: the rule, your shortest true words, the date, the source.
3. Then it edits the plan or the code.
4. If your new decision replaces an older one, the old row moves to the Superseded table in the same change, and the old text in its source file gets a one line mark.
5. An agent's recommendation is never a row. It becomes one only when you say yes.

If there is no row, it is not decided, however confident the plan sounds.

## The guard checks

Five small checks, written once as one script (`scripts/check-canon.mjs`) and run with the tests that already run. None of them needs a new tool.

| # | Check | What it catches |
|---|---|---|
| 1 | Every file in `canon/` and `todo/plans/` (except the locked wording and the archive) has the header, with a status from the three allowed | A document with no standing |
| 2 | A file marked superseded names what replaced it, and that address exists | Dead ends |
| 3 | Every link in the front door and in `rulings.md` resolves, and every "Source" in the register points at a file that exists | The register drifting from its sources after a move |
| 4 | If a change touches `picks.md`, `decisions.md`, the locked wording, or the "Ruled" part of `grid.md`, then `rulings.md` is in the same change | A decision recorded in one place only. This is the dot, caught by a machine |
| 5 | The retired words from the register's Superseded table (keeper, steward and holder for the person, "intention" for the dream, Founding Light, "wall art") do not appear in visitor copy, and Mandala Codes holds the pointer block and no copy of the register | Old words coming back, and a second register growing |

The card link check that already exists on Mandala Codes stays as the sixth, for the 64.

## One afternoon

In this order. Each step leaves the repo working.

1. Create `canon/` on the art site with `README.md` (the front door), `why/README.md`, `system/README.md`. About 30 minutes.
2. Move the four files marked **Move** into `canon/` (rulings, totality, the grid digest, and the charter as a plain text copy). Leave the three line notes at the old addresses. Fix the ten or so links, CLAUDE.md first. About 45 minutes.
3. Write the three short System pages (identities, two sites, voice) by folding from the sources named in `parallel-docs.md`. Quotes and tables only, each line with its source. About 60 minutes.
4. Move the seven superseded files to the archive, each with its note. About 20 minutes.
5. Add the header to the files in `canon/` and to the plan files that stay. About 30 minutes, mostly mechanical.
6. Add the pointer block to Mandala Codes' `CLAUDE.md`, and the superseded headers to its Atlas plans and the positioning document. About 20 minutes.
7. Write `scripts/check-canon.mjs` and add it to the test run. About 40 minutes.
8. Correct the two stale belief files in i64os. About 10 minutes.

Nothing is rewritten. No plan changes its content. The only new prose is the front door, the Why page, and three short System pages made of your own words.

## What needs your word before or after

1. Does the name `canon` suit you for the folder, or would you rather it be called something else?
2. The positioning document's network section (carriers, verified badges, founding nodes): which parts still stand beside the Resonant Grid?
3. "Never bronze": confirm it as a ruling for all visitor copy, so it can enter the register.
4. Is the "Make yours" door on Mandala Codes retired?
5. How should an edition be named on a piece page, given "every physical artwork is an original"?
6. Answered: the 90 cm Doorways is at a shop in Canggu and Adrian still owns it (his correction, 16 December; rulings S5).
