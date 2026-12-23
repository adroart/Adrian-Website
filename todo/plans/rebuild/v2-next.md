# Version 2 · the next step

[Build plan](../art-experience.md) · [Version 2 setup](v2.md) · [Experience](experience.md) · [Agents](agents.md) · Written 15 December 2026, approved direction from Adrian: "a really good plan for the next step, good layout and good design, Astra only where we need it".

## What the next step delivers

**Milestone V2-1: one trustworthy work page, the opening, and the Grid with Available, on a phone.** It is the smallest slice a buyer can actually use: land, see a real work, filter to what is available, open one original, ask about it. Everything else in the plan (film, layers, Globe, Wall, commissions) builds on these three screens.

Built on the `v2` branch only. The live site does not change.

## Progress

**15 December 2026.** VN0 to VN4 built on `claude/v2-1-work-page`, proposed into `v2`. Screens: [screenshots](screens/v2-1/). Tests: `npm run test:v2` (12 of 12 pass, phone and desktop, accessibility included), `tests/physical-originals.test.ts` (8 of 8). The live site is unchanged with the switch off; the existing e2e suites give the same results as the B0 baseline. Next: VN5, Adrian looks at it on his phone; then apply migration 053 to the preview database once it exists.

How to see it: `VITE_ART_EXPERIENCE=1 npm run dev`, or any deploy served from a host starting with `v2.`. Defaults chosen while waiting for Adrian: the opening uses the first featured work (`OPENING_WORK_ID` in `components/v2/workDisplay.ts`), on dark wood; the work page follows the site's day and night palette.

## Build order

| Step | What | Depends on | Who | Done when |
|---|---|---|---|---|
| VN0 | Create `v2` from `main`. Add `LAUNCH_FLAGS.artExperience` (false on `main`, true on `v2`) | none | Claude | `v2` builds and all current tests pass |
| VN1 | B1a: physical originals. D1 migration, a selector `availabilityFor(design, size)`, and a small studio screen to add or change a count | VN0 | Claude | Fixture B behaves as T01 says. Adrian can add one real count in under a minute |
| VN2 | Work page layout (below) at the existing `/creations/:slug` URL, behind the flag | VN1 | Claude | T01 and T02 pass. Screenshots at 390 and 1440 px in the PR |
| VN3 | Grid with Available (below) | VN1 | Claude | Filters survive Back and refresh. Only counted originals show as available |
| VN4 | Opening (below) at `/` behind the flag | VN2, one signature work from Adrian | Claude | Three routes visible at 360 px without scrolling |
| VN5 | Phone rehearsal of V2-1 | VN2 to VN4 | Claude (Playwright at phone sizes), then Adrian | One report, fixes merged, Adrian approves on his phone |

The preview address needs the Cloudflare token ([v2](v2.md)). Until then each PR carries phone screenshots, and Adrian can run `npm run dev` on Creation.

## Layout and design

Everything uses the existing system in [DESIGN.md](../../../DESIGN.md) and `src/master.css`: Cormorant for titles, Lora for reading, Karla for small labels, bronze as the only accent, square corners, 44 px touch targets, slim spacing (24 to 48 px gaps). The art gets its room from image size, not from empty bands. States are words, never icons or badges. No new fonts, colors or components unless a screen cannot work without one.

### Work page (phone, 390 px)

Example layout using fixture B. The status and price shown are illustrations, not live stock.

```
[ photo, full width, natural proportions, up to 80% of the screen height ]
Doorways of the Unknown                      (display, 32 px)
Universal Language 48 · laser cut wood, acrylic · 2024   (meta, middle dots)

Size   [ 29 cm ] [ 58 cm ] [ 90 cm ]        (square text segments)
90 cm · original available now              (status in words)
$3,000                                       (Adrian's current prices stay)

[ Ask about this original ]                  (primary, carries size in the URL)
Commission a piece like this                 (text link)

Story ... (Lora, 2 to 4 short paragraphs)
More from this family: 3 photos in a row
Back to the collection (returns to the same filters and scroll)
```

Status wording, one line, always true: "original available now", "made to order, about N weeks", "reserved", "confirm availability" (not yet counted), "in a private collection". Changing size changes status, price and the inquiry. Desktop: photo left 7 columns, details right 5, sticky while the photo scrolls.

### Grid (phone)

Two columns, square crops of each work's cover photo, title and size under each in Lora 14 px. A single text filter row above: **Available** · Series · Size · Light. Available is a toggle; the others open a short list. A count ("12 originals") shows only when every item is counted. Desktop: four columns. Each tile opens the work page; Back returns to the same place.

### Opening (phone)

One real work fills the first screen on the dark wood ground, title small at the bottom. Directly under it, three text links on one line or stacked: **Available originals · Commission a piece · Explore Atlas**. A "Watch Adrian" link appears only when a real film exists. Scrolling continues into the Grid. No autoplay, no intro, no floating menu.

### Design checks on every screen

Claude runs these, not Astra: the existing contrast and axe tests (`npm run test:e2e`), Playwright screenshots at 360, 390 and 1440 px, reduced motion, keyboard. The banned words test from review RV08.

## Astra

**Decision, 15 December 2026 (Adrian):** Claude builds version 2. The catalogue photo sweep is dropped; the goal is the site and its structure. Astra is not on the critical path. It may be used, rarely and only when Adrian asks, for a phone QA pass or a film review. Every run is logged in [agents](agents.md).

## Questions for Adrian

1. Which work should open the site? One piece you love that photographs well. Default until he chooses: the current home page hero work, set in one constant so it is a one-line change.
2. Dark wood or paper ground for the opening and work page photos? Default: dark wood for the opening (the design system's hero ground), paper for the work page (as today). One token each, easy to swap.
