---
layer: plan
status: living
date: 2026-12-16
owner: Adrian
sites: art
supersedes: none
superseded_by: none
---

# Adrian Rasmussen · Website build plan

One link should let a visitor meet Adrian, understand how an original came into being, find one they can live with or start a commission, and see what a work can carry across generations.

## Current work

**B0 · Verified 2026-12-15. Next: milestone V2-1 ([next step](rebuild/v2-next.md)), starting with the `v2` branch and B1a.** This is the implementation index. All new work happens on the `v2` branch so the live site stays up ([v2](rebuild/v2.md)). Baseline is Adrian-Website at `fc1688fb` and mandalacodes at `ad6882c` ([baseline](rebuild/baseline.md)). Q06 to Q08 were answered on 15 December. Cloudflare setup waits on an API token in the agent environment ([v2](rebuild/v2.md)). Check current code before implementation. Keep [the root list](../../TODO.md) as the entry point and update progress here.

| Read in order | What it governs |
|---|---|
| [Decisions](rebuild/decisions.md) | Settled intent, pilot defaults, unresolved questions and changes |
| [Visual references](rebuild/visuals.md) | Eight local studies, each with one purpose and explicit exclusions |
| [Experience](rebuild/experience.md) | Screen order, content, navigation and behavior |
| [Build and verification](rebuild/build.md) | Work packages, dependencies, implementation seams, verification and fallback |
| [Pilot evidence](rebuild/evidence.md) | Asset readiness, test scenarios, results and next action |
| [Production details](rebuild/production.md) | Studio workflow, commerce, light, Blender, legacy and route preservation |
| [Baseline](rebuild/baseline.md) | B0 audit: routes, shared ids, test baseline, fixtures, findings |
| [Version 2 · next step](rebuild/v2-next.md) | Milestone V2-1: work page, Grid, opening. Layouts, build order, Astra budget |
| [Version 2 · full backlog](rebuild/backlog.md) | Everything left to build for version 2, in phases, with formats, done-when tests and the assets only Adrian can make |
| [Version 2](rebuild/v2.md) | How v2 is built and previewed while the live site stays up, and the cutover |
| [Claude and Astra](rebuild/agents.md) | Which agent does which work, and how Claude calls Astra |

**First run for a new agent.** Read the [repo guide](../../CLAUDE.md) and the first five documents above. Consult the relevant production section. Identify the first ready item, its dependency, the visual to borrow from, an exclusion, affected files, test IDs and the fallback. If assigned planning, return those items as a scoped change proposal. If assigned implementation, build the smallest testable slice, show the result on a phone and record the evidence. Real footage and artist verification are required to pass the matched film and layer tests. Missing media blocks visual approval only. Use clearly marked local fixtures for behavior. Never promote placeholder records to published content.

## Progress

| ID | Depends on | Deliverable | Status |
|---|---|---|---|
| B0 | Current code | Route, asset and public data audit with two isolated test fixtures | Verified |
| B1 | B0 + v2 setup + B1a | Exact original, availability and inquiry on a shareable work page | In progress: framework phase 1 skeleton built in PR 180 ([structure](rebuild/framework/structure.md#the-three-phases)), awaiting Adrian's phone review |
| B2 | B1 | Phone opening, real video, writing and photo-only fallback | Planned |
| B3 | B2 | Measured layer reveal and short light study | Planned |
| B4 | B1 | Shared selection across Wall, Globe and Grid | Planned |
| B5 | B1 + B3 | Commission and private viewing paths, room preview trial | Planned |
| B6 | B3 + B5 | Pilot review, route parity, accessibility and staged rollout | Planned |

B3 and B4 can proceed independently after their respective prerequisites. B5 now follows B3 (review RV05). No task here enables checkout or public collector registration. Future registry releases follow the [settled collector journey](collector-screen-wording.md), [screen preview](collector-flow-preview.html) and [flow chart](collector-flow-chart.html). Read all three before touching a piece page or collector flow. Retain their wording and existing consent rules.

## Keeping this useful

1. Use the same file paths and stable IDs. Record the current status here once. Use Planned, Ready, In progress, Blocked, Verified or Deferred. Include a reason and a next action for a block.
2. With each implementation change, update the relevant test row and asset status, plus the delivery link here. Use a PR, commit or reproducible result. Change related instructions at the same time.
3. When Adrian changes direction, append a dated decision with the old ID, reason, replacement and affected tests. Mark the previous decision superseded. Keep earlier studies annotated. Retire obsolete instructions from current pages.
4. Before merging a change, follow the links from a clean checkout and confirm a new contributor can identify the next task without chat history. Keep private source files, addresses, prices paid, identities, private dreams, tokens and unapproved footage outside this public repository.
