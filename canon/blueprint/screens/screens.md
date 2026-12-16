---
layer: system
status: living
date: 2026-12-16
owner: Adrian
sites: art
supersedes: none
superseded_by: none
---

# What version 2 looks like today

Real pictures of the public preview, https://v2.adrian-website-421.pages.dev, taken 16 December 2026 in Chrome on a Mac, about 13:10 Bali time, when `v2` was at `170445d`. Desktop is 1440 by 900, phone is 390 by 844 (emulated, not a real phone). Each shows one screen, not the whole page. No page threw a script error, had a broken image file or scrolled sideways.

## Fix first

1. **The dreams wall shows no artwork.** All the pictures load, then are hidden. `components/ArtImage.tsx` line 167 wraps each one in `relative overflow-hidden`; in `components/v2/atlas/DreamBoard.tsx` line 141 the image is `absolute`, so that wrapper measures 0 pixels high and clips it. The small thumbnails under Connected pieces are blank too. Giving the wrapper full height in the browser brought the wall back: compare `atlas-dreams-desktop.jpg` (today) with `atlas-dreams-if-repaired-desktop.jpg` (a test in my browser, not in the code).
2. **A direct link to `/gallery` opens All works.** `public/_redirects` line 33 still sends it to `/creations`. Spaces only opens from inside the site, which is how it was pictured here.
3. **Phone, All works:** the drag and zoom hint runs off both sides and prints over Closer and Further. On desktop the same hint touches the bottom row of art.
4. **Phone, every page:** Adrian's name sits higher in the top bar than Menu.
5. **Opening a dream** leaves the top of its panel, with the title, under the menu bar.
6. **The take-apart on the opening page** goes very dark in the middle of its turn (`opening-take-apart-2`).

## The pictures

| Page | Address | Files (add `-desktop.jpg` or `-phone.jpg`) | Empty or stand-in |
|---|---|---|---|
| Opening | `/` | `opening` (both); desktop: `opening-pullback-1`, `-2`, `-3`, `opening-take-apart-1`, `-2`, `-3` | The globe's lights are samples |
| All works, Wander | `/creations` | `creations` (both) | None seen |
| All works, See all | `/creations?view=all` | `creations-see-all` (desktop) | None seen |
| A piece | `/creations/doorways-of-the-unknown-48` | `piece` (both), `piece-story` (desktop) | Day and Evening are filters on one photo; film slot empty |
| In your room | `/room/doorways-of-the-unknown-48` | `room` (both), `room-true-size` (desktop) | The room is a render |
| Spaces | `/gallery` (see 2 above) | `gallery` (both) | A drawn wall, not a real hall |
| Built spaces | `/gallery/built` | None | No documented spaces yet, so it sends you to Spaces |
| The Making | `/making` | `making` (both); desktop: `making-stages`, `making-stages-further`, `making-take-apart` | Five stages use a stand-in mandala; hands clip empty |
| Commission | `/commission` | `commission` (both) | None seen |
| Installations | `/commission/spaces` | `commission-spaces` (both), `commission-spaces-expect` (desktop) | Documented space empty |
| Artworks | `/commission/personal` | `commission-personal` (both), `commission-personal-expect` (desktop) | Film and one commission story empty |
| The Atlas | `/atlas` | `atlas` (both); desktop: `atlas-dreams`, `atlas-dream-open`, `atlas-dreams-if-repaired` | Lights and dreams are samples; public places empty |
| Adrian | `/about` | `about` (both), `about-root` (desktop) | Film or voice, and a bench portrait, empty |
| Do you live with one of these? | `/door` | `door` (both) | None seen |

## What Adrian already built: start here, not from zero

Adrian, 16 December 2026: "Don't start from ground zero, start where I'm at and then continue to build it." These are his existing phone screens, in `already-built/`. They open locally at `/collector?frame=full` (development builds only; jump to one with `&screen=garden`). The words and names in them are samples. Each `strip-` file shows one whole run side by side; every screen is also there on its own.

| Run | Strip | Blueprint section it belongs to |
|---|---|---|
| The piece, its code, the four, You are Light 47 | `strip-1-ignition.jpg` | Ignition and embers |
| Sign its record, where it lives, who you are, your links | `strip-2-registering.jpg` | Past caretakers, as the guided registering he describes |
| A question, all questions, writing with three choices, reading it back | `strip-3-garden.jpg` | The garden, spreading a dream |
| The dreams, story, history, people you love, the year turning, a new dream | `strip-4-dreams-and-the-year.jpg` | Dream board, the garden |
| Letters, being asked onto a piece, passing it on, signing in | `strip-5-letters-and-passing.jpg` | Past caretakers |

His public pages, also in `already-built/`:

| Page | Files | Note |
|---|---|---|
| Adrian, https://adrianrasmussen.com/about | `live-about-whole-desktop`, `-phone` | The page he says felt good. Some picture boxes were still blank when photographed; not checked whether a visitor sees that |
| Commission, https://adrianrasmussen.com/inquire | `live-inquire-whole-desktop`, `-phone` | His built commission page lives at `/inquire`. `/commission` on the live site shows Page Not Found |
| Atlas, https://adrianrasmussen.com/atlas | `live-atlas-desktop`, `-phone` | Text only, points to Mandala Codes |
| Atlas, https://mandalacodes.com/atlas | `mandala-atlas-desktop`, `-phone` | The older globe. Its words print over the globe and the 173 |

Not pictured: the globe that turns to a caretaker's city at ignition (`components/collector/ignitionMoment.tsx`). It only plays in the connected journey, not in this walkthrough.
