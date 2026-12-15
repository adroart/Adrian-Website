# Adrian Rasmussen · Website build plan

One link should let a visitor meet Adrian, understand how an original came into being, find one they can live with or start a commission, and see what a work can carry across generations.

## Current work

**B0 · Ready to start.** This is the implementation index. No build milestone has passed yet. Baseline for the initial plan is Adrian-Website at `fc1688fb`. Check current code before implementation. Keep [the root list](../../TODO.md) as the entry point and update progress here.

| Read in order | What it governs |
|---|---|
| [Decisions](rebuild/decisions.md) | Settled intent, pilot defaults, unresolved questions and changes |
| [Visual references](rebuild/visuals.md) | Eight local studies, each with one purpose and explicit exclusions |
| [Experience](rebuild/experience.md) | Screen order, content, navigation and behavior |
| [Build and verification](rebuild/build.md) | Work packages, dependencies, implementation seams, verification and fallback |
| [Pilot evidence](rebuild/evidence.md) | Asset readiness, test scenarios, results and next action |
| [Production details](rebuild/production.md) | Studio workflow, commerce, light, Blender, legacy and route preservation |

**First run for a new agent.** Read the [repo guide](../../CLAUDE.md) and the first five documents above. Consult the relevant production section. Identify the first ready item, its dependency, the visual to borrow from, an exclusion, affected files, test IDs and the fallback. If assigned planning, return those items as a scoped change proposal. If assigned implementation, build the smallest testable slice, show the result on a phone and record the evidence. Real footage and artist verification are required to pass the matched film and layer tests. Missing media blocks visual approval only. Use clearly marked local fixtures for behavior. Never promote placeholder records to published content.

## Progress

| ID | Depends on | Deliverable | Status |
|---|---|---|---|
| B0 | Current code | Route, asset and public data audit with two isolated test fixtures | Ready |
| B1 | B0 | Exact original, availability and inquiry on a shareable work page | Planned |
| B2 | B1 | Phone opening, real video, writing and photo-only fallback | Planned |
| B3 | B2 | Measured layer reveal and short light study | Planned |
| B4 | B1 | Shared selection across Wall, Globe and Grid | Planned |
| B5 | B2 + B4 | Commission and private viewing paths, room preview trial | Planned |
| B6 | B3 + B5 | Pilot review, route parity, accessibility and staged rollout | Planned |

B3 and B4 can proceed independently after their respective prerequisites. No task here enables checkout or public collector registration. Future registry releases follow the [settled collector journey](collector-screen-wording.md), [screen preview](collector-flow-preview.html) and [flow chart](collector-flow-chart.html). Read all three before touching a piece page or collector flow. Retain their wording and existing consent rules.

## Keeping this useful

1. Use the same file paths and stable IDs. Record the current status here once. Use Planned, Ready, In progress, Blocked, Verified or Deferred. Include a reason and a next action for a block.
2. With each implementation change, update the relevant test row and asset status, plus the delivery link here. Use a PR, commit or reproducible result. Change related instructions at the same time.
3. When Adrian changes direction, append a dated decision with the old ID, reason, replacement and affected tests. Mark the previous decision superseded. Keep earlier studies annotated. Retire obsolete instructions from current pages.
4. Before merging a change, follow the links from a clean checkout and confirm a new contributor can identify the next task without chat history. Keep private source files, addresses, prices paid, identities, private dreams, tokens and unapproved footage outside this public repository.
