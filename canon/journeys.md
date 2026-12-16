---
layer: plan
status: living
date: 2026-12-16
owner: Adrian
sites: both
supersedes: none
superseded_by: none
---

# The journeys · how a person moves through version 2

> One page for anyone joining a space to another. The [blueprint](blueprint.md) says what each space is. This page says how people cross between them, and where they still get stuck. Above this file: [the why](why/totality.md) and [the rulings](rulings.md) (they win). When you fix a gap, change its row here in the same pull request.

Walked on 16 December 2026: every page of the `v2` branch crawled on a desktop (1440 wide) and a phone (390 wide), 36 kinds of page, every link followed, plus the code behind each crossing. The walk ran on a local build of `v2`, so anything that needs the live record (real lights, real dreams, a signed-in caretaker) was read in code and not seen live.

## The map

```
                         ┌──────────── one bar on every page ────────────┐
                         │  Works · Spaces · Atlas · Studio · Commission │
                         └───────────────────────────────────────────────┘

 OPENING  ──▶  ALL WORKS  ◀──────────▶  PIECE  ──▶  ROOM VIEW
   /           /creations   zoom out    /creations/:piece   /room/:piece
   │           Wander · See all · Globe     │  │  │
   │                 ▲                       │  │  └──▶ ITS CARD on mandalacodes.com (the 64)
   │                 │ switch                │  └─────▶ ASK · COMMISSION  /inquire · /commission
   ▼                 ▼                       ▼
 ATLAS  /atlas ◀──── its light ──────── globe under the piece, globe foot
   ├─ Globe (lights, embers at the studio)
   ├─ Feed the fire
   ├─ Dream board ──▶ a piece opened in place ──▶ PIECE
   └─ "Do you live with one of these?" ──▶ THE DOOR /door

 THE CARETAKER'S HOUSE (its own dark rooms, no bar, no selling)
   letter or QR ──▶ /works/:id ──▶ the four screens ──▶ "You are Light N" ──▶ their page
                                                                        │
        their page: the dot · the dream · the garden ──▶ glow on the Atlas globe
        ways out: "Into the artist's website" ──▶ /  ·  "See it on the Atlas" ──▶ /atlas

 STUDIO: Coming into form /making · Journal /writings · Adrian /about      every page ends at the globe
```

## Journey 1 · A first-time visitor

| Step | Where | How they get to the next step | State |
|---|---|---|---|
| Arrive | `/` the studio film, the tag card | Scroll: Doorways, the take-apart, the pull back to the globe. Three words: Available originals, Commission a piece, Explore the Atlas | Works |
| See everything | `/creations` Wander, See all | Touch a work | Works. No word for the globe in the switch (gap J4) |
| One piece | `/creations/:piece` | View in your room, Ask about this original, Commission a piece like this, More from this family, the globe at the foot | Works. Zoom back out to the canvas arrives with PR 227. No card for the 64 (gap J2). The globe at the foot opens the Atlas, not this piece's light (gap J6) |
| At true size | `/room/:piece` | Back to the piece, Ask, Commission | Works |
| On the planet | `/atlas` | Places list, dream board cards | The lights on the globe cannot be touched (gap J5) |
| Ask or commission | `/inquire?piece=`, `/commission/*` | Sends a note to Adrian | Works. Asking about an original used to drop into the old site's look (gap J1) |

## Journey 2 · A caretaker

| Step | Where | How they get to the next step | State |
|---|---|---|---|
| Arrive with a letter or a QR | `/works/:id` with their invitation | Accept, sign in, the four screens | Works, in the caretaker's house |
| Arrive with nothing | Any piece page or the Atlas: "Do you live with one of these?" then `/door` | The door walk, then Adrian's letter | Works. After "Thank you" the only way on is back to the opening (gap J9) |
| Ignition | "You are Light N" on the real globe | "Open its page" | Works |
| Their page | `/works/:id` as its caretaker | The dot, the dream, the garden | Works |
| Feeding the glow | Garden answers, the dream, the year turning | Seen as glow on the Atlas globe and words on the dream board | Works in data |
| Coming back another day | They open the site at `/` | There was no way in from version 2: no Sign in anywhere on the bar or the foot (gap J7) | Fixed in this change |
| From their piece to the planet | "See it on the Atlas" on `/works/:id` | Went to mandalacodes.com, though version 2 has its own Atlas (gap J8) | Open |
| The garden on the piece page | `/creations/:piece` | A caretaker looking at their own work on the public page sees nothing of what they placed (gap J10) | Open, dreams thread |

## Journey 3 · Mandala Codes and the oracle

| Step | Where | How they get to the next step | State |
|---|---|---|---|
| From a card to the sculpture | mandalacodes.com card, "see the piece" | Lands on `/creations/:piece?from=mandalacodes&card=N` | Lands, but version 2 gave no way back to their reading (gap J2) |
| From a sculpture to its card | A Universal Language piece page | "Explore this piece's companion card on Mandala Codes" on the live site | Missing on version 2 (gap J2). This is the connector Adrian asked for |
| The QR on a plaque | `/qr/:n` | 1 to 64 open the card, others open the original's page | Works, permanent, not touched |
| The oracle hub | `/oracle` | Out to mandalacodes.com | Works, but nothing on version 2 leads to it (gap J3) |
| One account | Sign in on either site | The same person on both | Works |
| The dream board | `/atlas` | Built after the Mandala Codes wall | Works. The two Atlases do not point at each other (gap J11) |

## Journey 4 · Phone and desktop

| Thing | Phone (390) | Desktop (1440) |
|---|---|---|
| The bar | One word, Menu, opening the same five words | The five words in a row, Studio opens three |
| Sideways scroll | None found on any page | None |
| Wander | Drag and pinch; Closer and Further words | Drag and wheel; the same words |
| Piece page | One column: work, look closer, title, details | Work stays put on the left, layers scroll on the right |
| The caretaker's house and the door | Drawn for a phone | The same phone column, centred |
| Old pages (Journal, Inquire, Privacy) | The old site's menu button and footer (gap J1) | The old site's bar and footer (gap J1) |

## The gaps

Fixed means merged into `v2`. Each open gap names who it belongs to.

| # | Gap | What a person feels | Who | State |
|---|---|---|---|---|
| J1 | Two sites in one. Journal, Inquire ("Ask about this original"), Privacy, Terms, the old series pages, Poetry, the oracle hub and the not-found page wore the old site's bar (Creations · Writings · Oracle · Inquire · About) and its footer | Touching Journal or Ask changes the whole menu, the Atlas and Commission vanish, and the page no longer ends at the globe | Journeys thread | Fixed: on version 2 every public page wears the one bar and ends at the globe. The account pages still wear the old bar: a test counts them as the caretaker's house, which has no menu at all (R7), so they wait for that house's own dress |
| J2 | No card connector. A Universal Language piece page on version 2 has no door to its card on mandalacodes.com, and no way back for someone who came from a reading | "The mandala ones are connected to the oracle. I don't see a connector" | Journeys thread | Open, next |
| J3 | Nothing on version 2 leads to `/oracle` or to Mandala Codes as a whole | The second half of the body of work is invisible from the first | Needs Adrian's word on where the door sits | Open |
| J4 | The All works switch has no word for the globe, and the Atlas has no word back to the grid | The catalogue and the planet read as two sections | Journeys thread | Open, next |
| J5 | A light on the Atlas globe cannot be touched to open its piece. Pieces open only from the Places list or the dream board | The globe is a picture, not a way in | Core mechanics | Open, asked |
| J6 | The globe at the foot of a piece page opens the Atlas in general, not that piece's light (`/atlas?light=<id>` exists and is unused here) | They lose the piece the moment they follow it to the planet | Journeys thread, then core mechanics for the globe under the piece | Open, next |
| J7 | No way in for a returning caretaker: version 2 had no Sign in | Someone who lives with a piece has to remember an address | Journeys thread | Fixed: Sign in sits in the foot line of every page, beside Privacy and Terms |
| J8 | An original's own page says the Atlas is "kept on Mandala Codes" and sends people there | They leave the site to see their own light | Journeys thread | Open |
| J9 | The door ends at "Return to the site" and reloads the opening | After giving their piece they are shown the front door, not the grid they were just promised | Past caretakers | Open, asked |
| J10 | The garden and the dream are not on the version 2 piece page for its caretaker | Their page and the public page feel like two different pieces | Dreams wall and garden (already their next step) | Open |
| J11 | The Atlas here and the Atlas on Mandala Codes do not point at each other | Two maps of one grid | Needs Adrian's word (which is the front one) | Open |
| J12 | "Ask about this original" goes to the old Inquire form while Commission has its own rebuilt form | Two forms that look alike and behave differently | Remaining sections | Open, asked |
| J13 | The old series pages (`/creations/multidimensional-art/*`) still stand as a second catalogue, reached from Journal entries and search | A second way to browse that ignores Wander, See all and the globe | Journeys thread: point them at All works with the series chosen, keeping the Universal Language page for search | Open |
| J14 | A Journal entry about a work does not lead to that work or its light | The writing floats apart from the art | Remaining sections | Open |

## Rules for anyone adding a crossing

1. One bar. A public page on version 2 is inside the version 2 bar and ends at the globe. The caretaker's house (`/works`, `/collector`, `/door`, `/viewing`, `/qr`) stays its own rooms with no bar and no selling (ruling R7).
2. Carry the piece. A link from a piece to the Atlas names the piece (`/atlas?light=<id>`); a link from the Atlas to a piece goes to its page. Nobody should have to find the same work twice.
3. A way back. Every zoom in has a zoom out: canvas to piece to globe, and back.
4. Words are his. A new line that is not already Adrian's is marked as a stand-in where it lives, and listed for him.
5. Few words (ruling D9). A crossing is one word or the picture itself, never a paragraph.
