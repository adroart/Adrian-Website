# Registering a piece and its garden: everything already built

Adrian, 17 December 2026: "check the previous website ... look for everything around this registering piece in the garden. I put a lot of work into it, don't lose it." This is the inventory. Nothing here is deleted by version 2; it all still lives in the repo. Version 2 must bring it across, not redo it.

## Where the design lives (read these first)
| File | What it holds |
|---|---|
| `todo/plans/collector-screen-wording.md` | The master: every screen in order, locked wording, privacy model, three homes, passing, 19 Nov update |
| `todo/plans/collector-flow-preview.html` | Every screen as a phone card |
| `todo/plans/collector-flow-chart.html` | The whole journey with its branches |
| `todo/plans/collector-primitives.html` | Living page, passing, household, heir, collaborator |
| `todo/plans/collector-wording-workbook.md` | 22 entries he flagged on 20 Aug, two drafts each, not locked |
| `todo/plans/the-collector-journey.md` | 15-step acceptance spec, rings and letters, rules that must survive |
| `HANDOFF-COLLECTOR.md` | The manual and its open list |
| `canon/rulings.md` G1 to G50, `canon/system/grid.md` | His rulings and the grid digest |
| `canon/why/collector-guide.md`, `docs/Artwork Registry - A Living Lineage*.docx` | The charter |

## The flow as designed
1. Piece page from the QR: "Registered · a light in the Resonant Grid"; Begin if unclaimed, else Look through it / Sign in to tend it.
2. Unlock: turn the piece over, the 16-character code on its underside; tumbler and vault (locked).
3. Code confirmed, with the fork: keeping it, giving it as a gift (wishes sealed for them), or passing on my own piece.
4. The four: You felt the pull · The resonant grid · When you focus your love, it grows · It carries on.
5. Gathering: sign its record, where it lives (city), who you are (birth, never shown), your links.
6. Ignition: "You are Light N".
7. Home is the piece page: glow opens the garden; rows Add to your piece, Record a video, Piece information, The people you love, Passing it on, Your account.
8. A garden question opened: question, guidance, words, where it lives (shine, keep with heirs' choice, seal with a second press), review, Place it.
9. The year turns: reinforce the dream, plant a new one, mark it fulfilled.
10. Passing: to someone you love or someone buying it, let it go, it waits for them; heir and collaborator arrivals.

## Where the screens live (current site, behind `livingLegacy`, off)
- `/works/:id?instance=CODE` (`components/WorksPage.tsx`) opens `components/collector/wired.tsx`, the live journey wired to the APIs.
- Its screens: `components/collector/` PiecePage, CodePage, InvitationPage, vaultArrival, ignitionMoment, PrivacyChoices, walk, rooms, garden + gardenReview, states, letters, inheritRead. All words: `components/collector/copy.ts`.
- `/collector?screen=` is the review shell (68 screens, `tourData.ts`). `/door` is the door for older pieces.

## The machinery (Cloudflare functions, D1)
Bind `/api/keeper/bind` · piece `/api/keeper/piece` · light · sealed artist message · passing + 30-day silence + claim refusal · contributors · onboarding + privacy · dreams + yearly ritual · garden `/api/collector/garden` (place, tier) · letters + runner · invitations · living record · links · door · walls · shine removals. Tables in migrations 008 to 063; production stops at 051 (plus 053 to 055 by hand); preview has up to 061; 062 and 063 nowhere.

## What version 2 has of it today
- `/creations/<piece>/garden` (PR 317): questions, the three homes, what it holds; places answers through the real garden API with a caretaker's link.
- Added after (17 Dec): the heirs' choice under Keep, the "Read it back" review before placing (the seal's vow there), and letting a kept answer shine or be sealed later, each on a second press. Same locked words, mirrored by tests/collector-garden.test.ts.
- Added 18 Dec (G51): `/creations/<piece>/begin`: unlock and bind, the account step with the code held, the vault, the fork (opens the caretaker's house for now), the four, gathering (where it lives, who you are, your links), "You are Light N".
- Not yet in version 2: the gift and passing screens, dream planting, the year turning, passing and arriving, household, letters, privacy, certificate and ledger.

## Plan
Bring the journey into version 2 piece by piece, keeping the locked wording word for word: first the garden's missing parts (heirs' choice, review, seal), then unlock to ignition on the piece page, then the dream and the year, then passing. Version 2 may not import `components/collector`, so the screens are rebuilt in v2's look over the same API client and copy.

## 18 December: his own screens, not copies (G52)
Adrian: "you do need to borrow code ... integrate this code and make it fit better." The v2 copies from PRs 317, 321 and 348 are removed. `/creations/<piece>/begin` and `/creations/<piece>/garden` now show his own journey (`components/v2/caretaker/CaretakerHouse.tsx`): his walk-through in the full frame until the caretaker switch, his live wired journey after. Next work fits it further to the site rather than rebuilding any of it.
