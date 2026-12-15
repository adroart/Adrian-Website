# The framework · version 2

[Build plan](../../art-experience.md) · [Adrian's picks](../design/picks.md) · [Design book](../design/fable-direction.md) · Written 15 December 2026 for Adrian, by Fable as design lead. A proposal until Adrian says yes.

## What this is

The design book said what the site should feel like. The picks said which parts Adrian likes. This framework is the next layer down: every space, every building block, the technical skeleton, and the list of things Adrian has to make. It is written so building can start with placeholders now and the real content can drop in piece by piece.

Design leads, content follows. Where Adrian's wording exists it is kept. Where a part needs content that does not exist yet, the part is still designed, and the content goes on the creation list.

Order of authority when two documents disagree: the locked collector wording, then Adrian's picks, then this framework, then the design book, then the older plans.

## How to read it

| File | Read it when you want to know |
|---|---|
| [spaces.md](spaces.md) | What each page is, what is on it top to bottom, and what it needs |
| [features.md](features.md) | The reusable parts and signature interactions, and the order to build them |
| [dissection-and-light.md](dissection-and-light.md) | The two new features in depth, with a workshop recipe |
| [structure.md](structure.md) | Routes, folders, data fields, where media lives, the three build phases |
| [creation-list.md](creation-list.md) | Everything Adrian has to create, as a checklist he can work through |
| [render-briefs.md](render-briefs.md) | Image prompts for the spaces that still have no picture |

Adrian only needs two of these: **creation-list.md** to work from, and **spaces.md** to say yes or no to.

## What changed since the design book

1. **Headings are thin, widely spaced capitals**, not a carved serif. Proposed face: Jost, weight 200, uppercase, tracking 0.24em. Reading text, small interface text and data labels stay as the book set them.
2. **The collection is one page with one switch**: Wander (a floating canvas, hung with museum spacing) and See all (a grid for finding).
3. **The piece page has three layers**: the work (Drawing, Layers, Finished), one story slot, and the details.
4. **Two new signature features**: Dissection (the piece pulled apart in real 3D and put back together) and Light and material (the piece photographed under four lights, with close-ups).
5. **A walk-in gallery hall** and **a room at true size** are both in.
6. **The globe is gold and bronze with engraved lines**, one light per placed work, and every page ends at it.
7. **Commission has two doors**: "Work with me" for homes and spaces, "A personal commission" for a piece.
8. Seventeen spaces become fourteen at launch. After Dark, The Table, Worn and Walk In wait for content and stay in the book.

## The site map

Every space keeps its existing URL where one exists. New routes are marked new.

```
/                                           Opening
/creations                                  The Collection
    ?view=wander                              Wander (floating canvas)
    ?view=all                                 See all (grid, filters, Available)
    /creations/multidimensional-art           Series index
        /universal-language                     The Sixty-Four
        /mandala                                The Round Room
        /signature-pieces                       The Nave
        /light-codes                            The Engraving Cabinet
    /creations/illuminated-works              After Dark (later, when Adrian lists the lit works)
    /creations/:slug                          The Piece
        ?show=drawing | layers | finished       Layer one, the work
        ?light=morning | raking | evening | gallery
        ?size=90+cm                             The selected original
/room/:slug                         new     In your room (the piece at true size)
/gallery                            new     The Hall (walk in)
    /gallery/:hall                  new       One hall per series, later
/making                             new     The Making (the stations, then the bench journal)
    /making/:entry                  new       One dated entry
/atlas                                      The Atlas (the globe, and the list beside it)
/commission                         new     Two doors
    /commission/spaces              new       Work with me (homes and spaces)
    /commission/personal            new       A personal commission
/inquire                                    Ask about this original
/writings, /writings/:slug                  The Reading Room
/poetry, /poetry/:slug                      The Reading Room, spoken
/about                                      Adrian

Collector spaces (locked wording, unchanged)
/qr/<number>                                QR redirect (permanent, never touched)
/works/:id                                  The piece page, the unlock, the living page
/account/*                                  The caretaker's account
/viewing/:token                             Private viewing
/invoice/:token                             Invoice

Small surfaces (unchanged)
/oracle                                     Directory to mandalacodes.com
/welcome                                    Social shortcut
/privacy, /terms
/collection                                 Redirects to /creations (the PR 180 route is dropped)
Old oracle URLs                             Redirect to mandalacodes.com, never changed
```

The shop stays off. Every buying action is "Ask about this original", which opens `/inquire` with the piece and size in the URL.

## The journey

Navigation, in words: **Works · Gallery · Making · Atlas · Commission · Stories · Adrian**. On a phone this is one text "Menu".

```
Opening
  |  one work, drawn, formed, then parted and closed again
  |-- "Available originals" ----> Collection, See all, Available on
  |-- "Commission a piece" -----> Commission, two doors
  |-- "Explore the Atlas" ------> Atlas
  v  scroll
Collection (Wander <-> See all)
  v  a work comes forward
The Piece
  |  Layer 1  the work: Drawing / Layers / Finished, then Light and close-ups
  |  Layer 2  the story slot: film, voice or text, shared across a series
  |  Layer 3  the details: size, materials, status, price, two actions
  |-- "View in your room" ------> In your room ----> back to the piece, or Work with me
  |-- "See it in the hall" -----> The Hall --------> any work in it ----> The Piece
  |-- "Ask about this original" > Inquire
  |-- "How it was made" --------> The Making -----> the piece it shows
  |-- "Commission a piece like this" > A personal commission
  v
The globe (the foot of every page) -----> Atlas -----> a placed work -----> The Piece
```

Rules of the journey:

- **Every page ends at the globe.** The foot of every public page is the same small gold globe with its lights, the count of placed works in words, and one link, "Explore the Atlas".
- **A shared link opens on its subject.** No page replays the opening. The piece page URL carries the size, the layer step and the light, so "look at the third layer" can be sent to a friend.
- **Back returns to the same place.** Wander remembers position and zoom. See all remembers filters and scroll.
- **The collector spaces are a separate house.** A person who scans a QR goes straight to their piece. No menu, no sales prompt and no part of this framework's furniture appears inside the ritual. The only door from there to here is the locked text link "Into the artist's website".
- **Nothing is called available without a counted original.** Until Adrian counts a piece in the stock record, its status reads "confirm availability".

## Build status, 15 December 2026 (night)

Phase 1 (the skeleton) is built on PR 180 and merged into `v2`. Every route in [structure.md](structure.md) exists behind `LAUNCH_FLAGS.artExperience`, with labelled placeholders for content that does not exist yet. The take-apart is a placeholder made from random shapes until Adrian sends his layer vector files and sheet thicknesses.

Not finished in Phase 1, carried to the backlog (`todo/plans/rebuild/backlog.md`):

- Series pages (`/creations/multidimensional-art/*`), `/inquire` and the Reading Room still use today's pages.
- No prerender or sitemap entries for the new routes yet.
- True size, Held, real coastlines on the globe, and `/gallery/:hall` are Phase 2.
- e2e test 10 needs the media host, which the cloud container cannot reach; run it on Adrian's Mac.
- A second page plan was written on the Mac (`design/structure.md`, with the Studio, Journal and Dark Room naming). It is to be folded into this framework so there is one plan.
