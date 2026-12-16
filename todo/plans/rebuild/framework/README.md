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

Adrian only needs two of these: **creation-list.md** to work from, and **spaces.md** to say yes or no to.

## What changed since the design book

1. **Headings are thin, widely spaced capitals**, not a carved serif. Face: Jost 300, uppercase, tracking 0.2em, line height 1.15, warm ivory #f3e7cf, page titles sized clamp(30px, 5vw, 50px). Adrian chose this exact treatment from the "Version 2 · this morning" board on 16 December 2026 (`.v2-title`, `.v2-heading`, `.v2-figure` in `src/master.css`). Reading text, small interface text and data labels stay as the book set them.
2. **All works is one page with one switch**: Wander (a floating canvas, hung with museum spacing) and See all (a grid for finding).
3. **The piece page has three layers**: the work (the take-apart, the views, the light), one story slot, and the details.
4. **Two new signature features**: the Take-apart (the piece pulled apart into its layers and put back together) and Light (the piece photographed by Day, in the Evening, and Lit where it carries its own light).
5. **Spaces**: three halls from one modelled set (Cabinet, Hall, Nave), a Dark Room for light works, and the piece at true size in your room.
6. **The globe is smooth bronze with engraved gold lines**, one light per placed work, live on the Atlas, and every page ends at it.
7. **Commission has two doors**: "For your space" and "A piece for you".
8. **Five menu words**: Works, Spaces, Atlas, Studio, and Commission set apart.

## The site map

Every page keeps its existing URL where one exists. A rename changes the label only, never the address. New routes are marked new.

```
/                                           Opening

WORKS
/creations                                  All works
    ?view=wander                              Wander (floating canvas)
    ?view=all                                 See all (grid, filters, Available)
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
                                              Objects add "In use", worn pieces add "Worn", each only when photographed

SPACES
/gallery                            new     Spaces, opening on the Hall
    /gallery/cabinet                new       Cabinet (small works)
    /gallery/hall                   new       Hall
    /gallery/nave                   new       Nave (large works)
    /gallery/dark-room              new       Dark Room (light works)
    /gallery/built                  new       Built spaces (hidden until one is documented)
/room/:slug                         new     In your room (the piece at true size on a real wall)

ATLAS
/atlas                                      The globe itself, and the list beside it

STUDIO
/making                             new     Coming into form (Drawn, Cut, Painted, Assembled, Lit)
    /making/:entry                  new       One dated bench entry, listed in the Journal
/writings, /writings/:slug                  Journal (Read, Watch, Listen). Every essay keeps its address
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
| `/creations` | All works | The Collection |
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

Navigation, in words: **Works · Spaces · Atlas · Studio · Commission**. Commission sits apart from the other four, at the right. Studio opens three words beneath it: Coming into form · Journal · Adrian. On a phone this is one text "Menu".

```
Opening
  |  one work, drawn, formed, then parted and closed again
  |-- "Available originals" ----> All works, See all, Available on
  |-- "Commission a piece" -----> Commission, two doors
  |-- "Explore the Atlas" ------> Atlas
  v  scroll
All works (Wander <-> See all)
  v  a work comes forward
The piece page
  |  Layer 1  the work: the take-apart, then the views, then the light
  |  Layer 2  the story slot: film, voice or text, shared across a series
  |  Layer 3  the details: size, materials, status, price, two actions
  |-- "View in your room" ------> In your room ----> back to the piece, or For your space
  |-- "See it in the hall" -----> Spaces, the hall that fits its size ----> any work in it
  |-- "Ask about this original" > Inquire
  |-- "How it was made" --------> Coming into form -----> the piece it shows
  |-- "Commission a piece like this" > A piece for you
  v
The globe (the foot of every page) -----> Atlas -----> a placed work -----> The piece page
```

Rules of the journey:

- **Every page ends at the globe.** The foot of every public page is the same small bronze globe with its lights, the count of placed works in words, and one link, "Explore the Atlas".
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
6. **The take-apart.** Five moments (together, separating, open with "3 of 8" captions, one layer forward, back together). Scroll on a computer, a slider on a phone, arrow keys, five stills for reduced motion. The browser only ever gets softened layer pictures, never vectors that could be cut from. No 3D mesh is built. The placeholder stays until Adrian sends his files.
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
