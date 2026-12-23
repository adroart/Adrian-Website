---
layer: plan
status: living
date: 2026-12-16
owner: Adrian
sites: art
supersedes: none
superseded_by: none
---

# The framework · version 2

[Build plan](../../art-experience.md) · [Adrian's picks](../design/picks.md) · [Design book](../design/fable-direction.md) · Written 15 December 2026 for Adrian, by Fable as design lead. A proposal until Adrian says yes.

## What this is

The design book said what the site should feel like. The picks said which parts Adrian likes. This framework is the next layer down: every space, every building block, the technical skeleton, and the list of things Adrian has to make. It is written so building can start with placeholders now and the real content can drop in piece by piece.

Design leads, content follows. Where Adrian's wording exists it is kept. Where a part needs content that does not exist yet, the part is still designed, and the content goes on the creation list.

Order of authority when two documents disagree: the locked collector wording, then Adrian's picks, then this framework, then the design book, then the older plans. This framework is the one page plan. The plan written on Adrian's Mac on 15 December is folded in here (see Changes after the Mac plan) and is not kept beside it.

## How to read it

| File | Read it when you want to know |
|---|---|
| [spaces.md](spaces.md) | What each page is, what is on it top to bottom, and what it needs |
| [features.md](features.md) | The reusable parts and signature interactions, and the order to build them |
| [dissection-and-light.md](dissection-and-light.md) | The take-apart and the light, in depth, with a workshop recipe |
| [structure.md](structure.md) | Routes, folders, data fields, where media lives, the three build phases |
| [creation-list.md](creation-list.md) | Everything Adrian has to create, as a checklist he can work through |
| [render-briefs.md](render-briefs.md) | Image prompts for the spaces that still have no picture |
| [atlas-woven.md](atlas-woven.md) | How the Atlas, the Resonant Grid and the Mandala Codes run through every page (16 December) |
| [opening-candidates.md](opening-candidates.md) | Doorways, Metamorphosis and Creation Unfolding compared as the opening piece, with three picture prompts (16 December) |

Adrian only needs two of these: **creation-list.md** to work from, and **spaces.md** to say yes or no to.

## What changed since the design book

1. **Headings are thin, widely spaced capitals**, not a carved serif. Face: Jost 300, uppercase, tracking 0.2em, line height 1.15, warm ivory #f3e7cf, page titles sized clamp(30px, 5vw, 50px). Adrian chose this exact treatment from the "Version 2 · this morning" board on 16 December 2026 (`.v2-title`, `.v2-heading`, `.v2-figure` in `src/master.css`). Reading text, small interface text and data labels stay as the book set them.
2. **All works is one page with one switch**: Wander (a floating canvas, hung with museum spacing) and See all (a grid for finding).
3. **The piece page has three layers**: the work (the take-apart, the views, the light), one story slot, and the details. *Superseded 16 December 2026, see canon/rulings.md (P1, P3): existing photographs only, no view sets, and the take-apart only for some pieces.*
4. **Two new signature features**: the Take-apart (the piece pulled apart into its layers and put back together) and Light (the piece photographed by Day, in the Evening, and Lit where it carries its own light).
5. **Spaces**: three halls from one modelled set (Cabinet, Hall, Nave), a Dark Room for light works, and the piece at true size in your room.
6. **The globe is smooth bronze with engraved gold lines**, one light per placed work, live on the Atlas, and every page ends at it. (Bronze is the globe's rendered colour, never the material of a work: the work is never bronze, canon/rulings.md W14.)
7. **Commission has two doors**: "For your space" and "A piece for you".
8. **Four menu words** (proposed 16 December, was five): Atlas, Spaces, Studio, and Commission set apart. "All works" and the globe are one place, the Atlas. See [atlas-woven.md](atlas-woven.md).
9. **The Atlas runs through every page.** Every work is a light, the lights are joined by brass grid lines on the horizon globe at the foot (the thread was dropped on 16 December 2026), and every piece page ends with the band "In the Atlas".

## The site map

Every page keeps its existing URL where one exists. A rename changes the label only, never the address. New routes are marked new.

```
/                                           Opening

ATLAS (All works and the globe are one place, three views: Wander · See all · Globe)
/creations                                  The Atlas. Browser title stays "All works"
    ?view=wander                              Wander (floating canvas)
    ?view=all                                 See all (grid, filters, Available, Placed)
    ?view=globe                               Read as /atlas
/atlas                                      The Atlas, Globe view. Every work is a light, and the list beside it
    ?work=UL-102                              Opens turned to one work
    ?series=mandala                           One series lit
    ?city=<id>                                One city, from the curated list only
    /creations/multidimensional-art           Series index
        /universal-language                     Universal Language
        /mandala                                Mandala
        /signature-pieces                       Signature Pieces
        /light-codes                            Light Codes
    /creations/illuminated-works              Today's page, unchanged. Light works are shown in the Dark Room
    /creations/:slug                          The piece page (one page for every kind of work)
        ?show=drawing | layers | finished       The take-apart
        ?view=front | side | close | scale | back
        ?light=day | evening | lit
        ?size=90+cm                             The selected original
        #atlas                                  In the Atlas: its light, where it lives, its kin, its companion
                                              Objects add "In use", worn pieces add "Worn", each only when photographed
    (Superseded 16 December 2026, see canon/rulings.md: no Drawing / Layers / Finished control, P1 and P3)

SPACES
/gallery                            new     Spaces, opening on the Hall
    /gallery/cabinet                new       Cabinet (small works)
    /gallery/hall                   new       Hall
    /gallery/nave                   new       Nave (large works)
    /gallery/dark-room              new       Dark Room (light works)
    /gallery/built                  new       Built spaces (hidden until one is documented)
/room/:slug                         new     In your room (the piece at true size on a real wall)

STUDIO
/making                             new     Coming into form (Drawn, Cut, Painted, Assembled, Lit)
    /making/:entry                  new       One dated bench entry, listed in the Journal
/writings, /writings/:slug                  Journal (Read, Watch, Listen). Every essay keeps its address
    ?about=atlas                              Entries about the larger project, when one exists
/poetry, /poetry/:slug                      Journal, spoken. Every poem keeps its address
/about                                      Adrian

COMMISSION (set apart)
/commission                         new     Two doors
    /commission/spaces              new       For your space
    /commission/personal            new       A piece for you
/inquire                                    Ask about this original

Collector pages (locked wording, exactly as they are)
/qr/<number>                                QR redirect (permanent, never touched)
/works/:id                                  The certificate and living record, the unlock
/account/*                                  The caretaker's account
/collector                                  The collector way in
/viewing/:token                             Private viewing
/invoice/:token                             Invoice

Small pages (unchanged)
/oracle                                     Directory to mandalacodes.com
/welcome                                    Social shortcut
/privacy, /terms
/collection                                 Redirects to /creations (the PR 180 route is dropped)
Old oracle URLs                             Redirect to mandalacodes.com, never changed
```

The shop stays off. Every buying action is "Ask about this original", which opens `/inquire` with the piece and size in the URL.

## One name for each thing

| The thing | Its one name | Names retired |
|---|---|---|
| `/creations` and `/atlas` | The Atlas. Its views are Wander, See all, Globe. "All works" is the menu line under Atlas and the browser title of `/creations` | The Collection, Works as a menu word |
| The living artwork every released piece belongs to | The Resonant Grid (locked collector wording, used as a proper name) | The field, the network, the map of collectors |
| The person who lives with a piece | Caretaker (locked) | Owner, holder, keeper, collector in visible copy |
| The companion project at mandalacodes.com | Mandala Codes, the companion deck | Any divination word on version 2 pages |
| The line from a work to its light | The thread (not a visible word). *Superseded 16 December 2026, see canon/rulings.md (A15): no thread; brass grid lines join the artworks* | |
| The foot of a piece page | In the Atlas | |
| The four series pages | Universal Language, Mandala, Signature Pieces, Light Codes | The Sixty-Four, The Round Room, The Nave (as a series page), The Engraving Cabinet |
| The piece coming apart | The take-apart ("Take it apart" on a link) | Dissection |
| The picture row on a piece | Front, Side, Close, Scale, Back | Material close-ups as a separate part |
| The light row on a piece | Day, Evening, Lit | Morning, Raking, Evening, Gallery |
| `/gallery` and its halls | Spaces: Cabinet, Hall, Nave, Dark Room | Gallery, The Hall as the only hall, After Dark |
| `/gallery/built` | Built spaces | Walk In |
| `/making` | Coming into form | The Making |
| `/writings` and `/poetry` | Journal | The Reading Room, Stories, the bench journal |
| `/commission/spaces` | For your space | Work with me |
| `/commission/personal` | A piece for you | A personal commission |
| What a picture is | Photograph, Render, Modelled room | 3D construction study, Room study, Virtual hall |

Code folders and component names (`dissection/`, `hall/`, `making/`) are not renamed. Only what a visitor reads changes.

## The journey

Navigation, in words: **Atlas · Spaces · Studio · Commission**. Commission sits apart from the other three, at the right. Atlas opens three words beneath it: All works · The globe · Mandala Codes (a link out to mandalacodes.com). Studio opens three words beneath it: Coming into form · Journal · Adrian. On a phone this is one text "Menu".

```
Opening
  |  one work, drawn, formed, then parted and closed again
  |  the thread runs from the work to its light on the small globe  (Superseded 16 December 2026, see canon/rulings.md: no thread, A15)
  |-- "Available originals" ----> The Atlas, See all, Available on
  |-- "Commission a piece" -----> Commission, two doors
  |-- "Explore the Atlas" ------> The Atlas, Globe
  v  scroll
The Atlas (Wander <-> See all <-> Globe: the works become lights and back)
  v  a work comes forward
The piece page
  |  Layer 1  the work: the take-apart, then the views, then the light  (Superseded 16 December 2026, see canon/rulings.md: P1, P3)
  |  Layer 2  the story slot: film, voice or text, shared across a series
  |  Layer 3  the details: size, materials, status, price, two actions
  |-- "View in your room" ------> In your room ----> back to the piece, or For your space
  |-- "See it in the hall" -----> Spaces, the hall that fits its size ----> any work in it
  |-- "Ask about this original" > Inquire
  |-- "How it was made" --------> Coming into form -----> the piece it shows
  |-- "Commission a piece like this" > A piece for you
  v
In the Atlas (the foot of the piece page): its light, where it lives, its kin,
  |  its companion card in the Mandala Codes (link out), its living record
  v
The globe (the foot of every page, where every thread ends) -----> The Atlas, Globe -----> any light -----> The piece page
```

*Superseded 16 December 2026, see canon/rulings.md (A15, P1, P3, R1): the thread lines in this diagram are replaced by grid lines joining the artworks, the Drawing / Layers / Finished take-apart is for some pieces only, and the opening is the studio film first.*

Rules of the journey:

- **Every page ends at the globe.** The foot of every public page is the same small bronze globe with its lights, the count of placed works in words, and one link, "Explore the Atlas".
- **Every work has a thread.** (Superseded 16 December 2026: no thread; grid lines join the lights instead.) One brass hairline runs from a work to its own light on that globe: a city if its caretaker placed it, the studio ember if it is counted at the studio, the ring of all works otherwise. It is why the Atlas is not a section.
- **Only what a caretaker chose is shown.** A city, at city level, and only with placement turned on. Never a name, a price paid or an address. The full table is in [atlas-woven.md](atlas-woven.md).
- **A control appears only when its content exists.** A view, a light, a hall, a room, a menu line: no photograph or record behind it, no word on the page. Nothing is greyed out and nothing says "coming soon".
- **Every picture says what it is.** One of three words sits beside anything that could be mistaken: Photograph, Render, Modelled room.
- **A shared link opens on its subject.** No page replays the opening. The piece page URL carries the size, the layer step, the view and the light, so "look at the third layer" can be sent to a friend.
- **Back returns to the same place.** Wander remembers position and zoom. See all remembers filters and scroll.
- **The collector pages are a separate house.** A person who scans a QR goes straight to their piece. No menu, no sales prompt and no part of this framework's furniture appears inside the ritual. The only door from there to here is the locked text link "Into the artist's website".
- **Nothing is called available without a counted original.** Until Adrian counts a piece in the stock record, its status reads "confirm availability".

## Build status, 15 December 2026 (night)

Phase 1 (the skeleton) is built on PR 180 and merged into `v2`. Every route in [structure.md](structure.md) exists behind `LAUNCH_FLAGS.artExperience`, with labelled placeholders for content that does not exist yet. The take-apart is a placeholder made from random shapes and stays one. Adrian: "The 3D portion, I am going to feed you the vector files so don't build that anymore. Just have a placeholder."

Not finished in Phase 1, carried to the backlog (`todo/plans/rebuild/backlog.md`):

- Series pages (`/creations/multidimensional-art/*`), `/inquire` and the Journal still use today's pages.
- No prerender or sitemap entries for the new routes yet.
- True size, Held, real coastlines on the globe, and the four halls under `/gallery/:hall` are Phase 2.
- e2e test 10 needs the media host, which the cloud container cannot reach; run it on Adrian's Mac.

## Changes after the Mac plan

On the evening of 15 December a second page plan was written on Adrian's Mac beside the mockups. It is folded into this framework, and this is now the only plan. What changed here because of it:

1. **Menu.** Seven words became five: Works · Spaces · Atlas · Studio · Commission. Studio groups Coming into form, Journal and Adrian.
2. **Names.** One name per thing, in the table above.
3. **Spaces.** One hall became three sizes from one modelled set (Cabinet, Hall, Nave) plus a Dark Room for light works. Built spaces exists as a page but stays hidden until one space is documented.
4. **In your room.** Three walls became six real walls of several room types, each with a measured mark.
5. **The piece page.** A view row (Front, Side, Close, Scale, Back) and a light row (Day, Evening, Lit), each word shown only when its photograph is real. Objects and worn pieces use the same page.
6. **The take-apart.** *Superseded 16 December 2026, see canon/rulings.md (P3, P4): only for some pieces, placeholder until Adrian sends files.* Five moments (together, separating, open with "3 of 8" captions, one layer forward, back together). Scroll on a computer, a slider on a phone, arrow keys, five stills for reduced motion. The browser only ever gets softened layer pictures, never vectors that could be cut from. No 3D mesh is built. The placeholder stays until Adrian sends his files.
7. **Labels.** Photograph, Render, Modelled room replace the longer study labels.
8. **Coming into form.** The fifth stage is Lit again, and the first stage gains a drawing time lapse.
9. **Journal.** Essays, poems and bench entries are one Journal with Read · Watch · Listen. No address changes.
10. **Atlas.** The globe is live on its page and is smooth bronze. No raised mountains.
11. **For your space.** The door picture tries a hotel lobby, and the page names several room types.
12. **Creation list.** The top is now six sessions. C11, C12, C26, C30, C32 and C35 were reworded under the same numbers. C36 (drawing time lapse) and C37 (bench sound) were added at the end.

### To do in the code (labels only, no URL changes), done 15 December

- [x] `foundation/V2Layout.tsx`: menu becomes Works `/creations` · Spaces `/gallery` · Atlas `/atlas` · Studio (Coming into form `/making`, Journal `/writings`, Adrian `/about`) · Commission `/commission`, set apart. Remove Gallery, Making and Stories as top words.
- [x] `making/MakingPage.tsx`, `making/MakingEntry.tsx`, `about/AboutPage.tsx`, `opening/OpeningPage.tsx`: "The Making" becomes "Coming into form" (heading, page title, "Back to Coming into form", placeholder text). Station label "Finished" becomes "Lit".
- [x] `commission/*`: door labels become FOR YOUR SPACE and A PIECE FOR YOU. Sublines stay until Adrian answers C32.
- [x] `collection/CollectionPage.tsx`: heading and page title "All works".
- [x] `hall/HallPage.tsx`: page title "Spaces". Add the text switch CABINET · HALL · NAVE · DARK ROOM over `/gallery/:hall` (values `cabinet`, `hall`, `nave`, `dark-room`), showing only halls that have works. Add the static route `/gallery/built` ahead of `:hall`, redirecting to `/gallery` while no built space is documented.
- [x] `foundation/HonestLabel.tsx`: the allowed first words are PHOTOGRAPH, RENDER, MODELLED ROOM (and PLACEHOLDER on the preview only). ROOM STUDY becomes PHOTOGRAPH · PLACED TO SCALE once a real wall (C26) is in; while the wall is still drawn it reads RENDER · PLACED TO SCALE. VIRTUAL HALL becomes MODELLED ROOM.
- [x] `piece/light/lightModes.ts`: labels and values become Day `day`, Evening `evening`, Lit `lit`. Read the old values `morning`, `raking` and `gallery` as `day`. Lit shows only for a work with a lit photograph.
- [x] `piece/WorkLayer.tsx`: add the view row FRONT · SIDE · CLOSE · SCALE · BACK on `?view=`, each word only when its picture exists. The close-ups placeholder moves under Close.
- [x] `piece/dissection/`: keep the placeholder. Add left and right arrow keys to the slider, the "3 of 8" caption form, and five stills for reduced motion. Visible link text "Take it apart".
- [x] `room/RoomPage.tsx`: placeholder text names six walls and the room types in [spaces.md](spaces.md) section 5.
- [x] `foundation/creationList.ts`: C04 title "Four choices", C08 "Approve each take-apart", C11 "The lights", C12 "Close and Back", C17 "The side", C26 "Six walls", C35 "Light works, off and on", add C36 "Drawing time lapse" and C37 "Bench sound".
- [x] `data/v2/experience.ts` types: `light.moods` keys become `day`, `evening`, `lit`; add `views`; drop `model` and `shipMesh` (see [structure.md](structure.md)).

## Changes after the picks of 16 December

Adrian answered seven questions on the decisions board and gave one design direction. All of it is recorded verbatim in [picks.md](../design/picks.md). What changed here because of it:

1. **The Atlas is woven through the site.** Menu four words instead of five, All works and the globe as one place with three views, every work a light, the thread, and the In the Atlas band on every piece page. Proposed in [atlas-woven.md](atlas-woven.md), with its Phase 2 steps AW1 to AW10. No address moves.
2. **The take-apart is not for every piece** (pick 4). The real, layer by layer take-apart is built only where Adrian sends layer files. Some other pieces get a film or a few frames of the piece opened up, labelled PHOTOGRAPH. The rest keep the photograph. See [dissection-and-light.md](dissection-and-light.md).
3. **Light Codes are engravings at launch** (pick 5). No Light Code gets a take-apart before launch.
4. **The hotel lobby picture is preview only** (pick 3). At launch the For your space door carries a real photograph or no picture.
5. **Five hero pieces kept, Doorways opens** (pick 6). Metamorphosis and Creation Unfolding get their own places in the opening sequence. See [opening-candidates.md](opening-candidates.md).
6. **The 90 cm Doorways is in the studio** (pick 7). It is counted. Its status reads available once its row is in the stock record.
7. **Working rules** (picks 1 and 2). A change merges when its tests pass. The private preview is published from Adrian's Mac with his login.
8. **Creation list.** C38 to C42 added at the end. C01, C04, C27 and the four questions carry the answers above under the same numbers.

### To do in the code for the woven Atlas

Not done yet. steps AW1 to AW5 in [atlas-woven.md](atlas-woven.md) need nothing from Adrian and no 3D.

- [ ] `foundation/V2Layout.tsx`: menu becomes Atlas `/creations` (All works `/creations?view=all`, The globe `/atlas`, Mandala Codes, link out) · Spaces · Studio · Commission.
- [ ] `collection/CollectionPage.tsx` and `atlas/AtlasPage.tsx`: heading THE ATLAS on both, the switch WANDER · SEE ALL · GLOBE on both, `?view=globe` read as `/atlas`.
- [ ] `foundation/useAtlasField.ts`: return every light, and add `whereItLives(workId)`. Never read `placedBy`.
- [ ] New `piece/InTheAtlas.tsx` and `foundation/Thread.tsx`. *Superseded 16 December 2026, see canon/rulings.md (A15): no `Thread.tsx`; grid lines instead.*
- [ ] `foundation/creationList.ts`: add C38 to C42.
