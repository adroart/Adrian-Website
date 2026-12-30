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

Redrawn 24 December 2026. The heart of it is one piece with five places, always in this order, always carrying the same piece from one to the next.

```
        ┌────────────────────── one bar on every page ───────────────────────┐
        │  Works · Spaces · Atlas · Writings · Studio            Commission  │
        └────────────────────────────────────────────────────────────────────┘

 OPENING /  ──▶  ALL WORKS /creations  ──▶  one piece, five places

     PIECE ─────── CARD ─────── DREAM ─────── FIRE ─────── GLOBE
       │            │             │             │             │
  /creations/     mandalacodes  /atlas?       /atlas?face=  /atlas?face=
  :piece          .com/         light=<id>    planet&       planet&
                  universal-                  book=<id>     light=<id>
                  language/N                  (no book yet:
                  (the 64 only)               light=<id>#feeding)

 The five stand on the opened dream, the guest book over the globe,
 the garden and the last screen of a scanned fire. One component: PiecePlaces.tsx.
 The piece's own page has its sides instead: how it is made, its card (H40).

 STANDING WITH A PIECE   the engraved code ──▶ /wall/<code> ──▶ its words ──▶ the five
 FROM ANYWHERE           /creations/:piece?side=words, both layers of its words (G89); /wall/<work id> leads there
 HOLDING A PIECE         letter or code ──▶ /works/:id (own rooms, no bar, no selling)
                         the garden /creations/:piece/garden ──▶ the five
 FROM A READING          card ──▶ /creations/:piece?from=mandalacodes&card=N
                         "Return to your reading" stays in every room for that visit
 WRITINGS                each ends with the works it speaks of and their lights
```

## Journey 1 · A first-time visitor

| Step | Where | How they get to the next step | State |
|---|---|---|---|
| Arrive | `/` the studio film, the tag card | Scroll: Doorways, the take-apart, the pull back to the globe. Three words: Available originals, Commission a piece, Explore the Atlas | Works |
| See everything | `/creations` three pieces first (A47), then Wander, See all | Touch a work | Works. The switch reads Wander · See all · Globe |
| One piece | `/creations/:piece` | See it on your wall (the small picture by the sizes, which follows the size chosen), Ask about this original, Commission a piece like this, More from this family, the globe at the foot | Works. Zoom out returns to the canvas around the piece. Each of the 64 carries its card. The globe opens this piece's light |
| At true size | `/room/:piece` | Back to the piece, Ask, Commission | Works |
| On the planet | `/atlas` | Places list, dream board cards | Touch a light to open its piece on the dream board |
| Ask or commission | `/inquire?piece=`, `/commission/*` | Sends a note to Adrian | Works. Asking about an original used to drop into the old site's look (gap J1) |

## Journey 2 · A caretaker

| Step | Where | How they get to the next step | State |
|---|---|---|---|
| Arrive with a letter or a QR | `/works/:id` with their invitation | Accept, sign in, the four screens | Works, in the caretaker's house |
| Arrive with nothing | Any piece page or the Atlas: "Do you live with one of these?" then `/door` | The door walk, then Adrian's letter | Works. "Thank you" leads on to the Atlas |
| Ignition | "You are Light N" on the real globe | "Open its page" | Works |
| Their page | `/works/:id` as its caretaker | The dot, the dream, the garden | Works |
| Feeding the glow | Garden answers, the dream, the year turning | Seen as glow on the Atlas globe and words on the dream board | Works in data |
| Coming back another day | They open the site at `/` | There was no way in from version 2: no Sign in anywhere on the bar or the foot (gap J7) | Fixed in this change |
| From their piece to the planet | "See it on the Atlas" on `/works/:id` | Opens their light on this site's Atlas | Works |
| The garden | `/creations/:piece/garden` | From the piece page, "Sign in to tend it"; from the garden, the five places | Works (gap J10 closed by ruling G57: the page for sale and the garden stay apart) |

## Journey 3 · Crossing into another project

A path rarely ends where a project does. Each row is one place where a person, a piece or its words goes from one project into another, and it has a lasting name, such as `art:crossing:card-to-piece`. From and To name what stands on each side, so a change on either side shows which crossings to walk again. Both ends of a crossing are walked step by step in that project's own playbook.

| Crossing | What goes across | From | To | Its door here | State |
|---|---|---|---|---|---|
| card-to-piece | Someone holding a card opens its sculpture, `/creations/:piece?from=mandalacodes&card=N` | `mandala:playbook` | `art:journey:behind-my-card` | `utils/reading.ts` | Works: the way back stays in every room of the visit (J17) |
| card-to-asking | Someone holding a card chooses a size and asks for the sculpture | `mandala:playbook` | `art:journey:buy-piece` | `utils/reading.ts` | Works: the piece stays with them, and so does the way back |
| piece-to-card | Someone looking at one of the 64 opens its card. This is the connector Adrian asked for | `art:journey:see-the-art` `art:part:card-link` | `mandala:playbook` | `components/v2/piece/PieceSides.tsx` | Works |
| plaque-to-card | The code on a numbered plaque, `/qr/:n`: 1 to 64 open the card, others open the original's page | `art:part:card-link` | `mandala:playbook` | `functions/qr/[number].js` | Works, permanent, not touched. Someone who holds that piece still has no way on from the card to claiming it |
| two-atlases | Someone on the globe opens the other site's Atlas, with the opened piece | `art:journey:what-is-this` `art:part:atlas` | `mandala:playbook` | `components/v2/atlas/AtlasPage.tsx` | Half: works from here. The line back is Mandala Codes' to write (J11) |
| one-fire | Words left for a piece on either site | `mandala:playbook` | `art:journey:guest-words` `art:part:hearth` | `functions/api/_lib/mandalaWords.js` | Half: the fire here shows both, each saying where it was left. Mandala Codes does not show the words left here yet (J16) |
| one-account | Signing in: the same person on both sites | `art:part:account` | `mandala:playbook` | `functions/api/auth/handoff.js` | Works |
| piece-to-lights | A keeper whose piece has lights goes from its page to the controls, or to help when they stay dark | `art:journey:claim-piece` `art:part:piece` | `led:playbook` | `utils/lightsDoor.ts` | Works |
| lights-to-piece | Someone at the light controls opens the record of the piece they belong to | `led:playbook` `led:registry-keepers` | `art:part:piece` | `functions/qr/[number].js` | Works |

Two rooms here belong to the same crossings:

| Step | Where | How they get to the next step | State |
|---|---|---|---|
| The oracle hub | `/oracle` | Out to mandalacodes.com | Works, but nothing on version 2 leads to it (gap J3) |
| The order people joined | `/atlas?face=planet` | A number on the line, or a light, turns the planet to its piece and opens its record. The open number at each end leads to `/door` (legacy) and `/creations` (new) (G82) | Works. Real numbers wait for migration 074 |

## Journey 4 · Phone and desktop

| Thing | Phone (390) | Desktop (1440) |
|---|---|---|
| The bar | One word, Menu, opening the same five words | The five words in a row, Studio opens three |
| Sideways scroll | None found on any page | None |
| Wander | Drag and pinch; Closer and Further words | Drag and wheel; the same words |
| Piece page | One column: work, look closer, title, details | Work stays put on the left, layers scroll on the right |
| The caretaker's house and the door | Drawn for a phone | The same phone column, centred |
| Old pages (Journal, Inquire, Privacy) | The old site's menu button and footer (gap J1) | The old site's bar and footer (gap J1) |

## Walked step by step

Each of these is walked by a script on a practice copy, with a real screen for every step ([how](../scripts/playbook/README.md)). Before you change a part, `node tools/connections/check.mjs --on art:part:piece` lists the journeys to walk again.

| Journey | What the person wants | Relies on | Its walk |
|---|---|---|---|
| see-the-art | "I want to see the art": from the opening to one piece on a wall | `art:part:work` | `scripts/playbook/walk.mjs` |
| what-is-this | "I want to know what this is about": the studio, About and the globe | `art:part:light` `art:part:atlas` `art:part:dream` | `scripts/playbook/walk.mjs` |
| buy-piece | "I want to buy this piece": from a size to a request in the studio | `art:part:work` | `scripts/playbook/walk.mjs` |
| choose-for-me | "I want to see what Adrian chose for me": from a private link to a request | `art:part:work` | `scripts/playbook/walk.mjs` |
| pay-for-piece | "I said yes. I want to pay and have it come home": from the invoice to a light | `art:part:piece` `art:part:account` `art:part:keeper` `art:part:light` `art:part:ledger` | `scripts/playbook/walk.mjs` |
| commission | "I want one made for my home": from a sentence to a conversation | `art:part:work` | `scripts/playbook/walk.mjs` |
| claim-piece | "I want to claim my piece": from scanning the plate to the keeper's own page | `art:part:piece` `art:part:plate` `art:part:account` `art:part:keeper` `art:part:light` `art:part:ledger` | `scripts/playbook/walk.mjs` |
| pass-on | "I want to pass my piece on": two people together, one half hour | `art:part:piece` `art:part:keeper` `art:part:account` `art:part:light` `art:part:ledger` | `scripts/playbook/walk.mjs` |
| gift | "I want to give one as a gift": wishes sealed in a piece, read by the one who makes it theirs | `art:part:piece` `art:part:account` `art:part:keeper` | `scripts/playbook/walk.mjs` |
| join-again | "I want my piece to join": a piece sold long ago, from the door to accepting the letter | `art:part:piece` `art:part:account` `art:part:keeper` `art:part:light` | `scripts/playbook/walk.mjs` |
| keeper-gone | "Its keeper is gone, and the piece is with me now": sixty silent days, then theirs, with the words left in it | `art:part:piece` `art:part:plate` `art:part:account` `art:part:keeper` `art:part:ledger` | `scripts/playbook/walk.mjs` |
| its-lights | "My piece has lights. Turn them on, or tell me why it is dark": from its page to the light controls, and from its plate to help | `art:part:piece` `art:part:keeper` `art:part:plate` | `scripts/playbook/walk.mjs`; Lightweaver walks its own side |
| guest-words | "I want to leave words for this piece": from the code beside a piece to words in its fire | `art:part:piece` `art:part:gateway` `art:part:hearth` `art:part:light` | `scripts/playbook/walk.mjs` |
| words-from-anywhere | "I am not near this piece. I want to leave words for it": from a piece's page to words in the layer left from anywhere (G89) | `art:part:piece` | `scripts/playbook/walk.mjs` |
| behind-my-card | "I want to see the piece behind my card": from a card to its piece and back | `art:part:work` `art:part:card-link` | `scripts/playbook/walk.mjs` |

## The gaps

Fixed means merged into `v2`. Each open gap names who it belongs to.

| # | Gap | What a person feels | Who | State |
|---|---|---|---|---|
| J1 | Two sites in one. Journal, Inquire ("Ask about this original"), Privacy, Terms, the old series pages, Poetry, the oracle hub and the not-found page wore the old site's bar (Creations · Writings · Oracle · Inquire · About) and its footer | Touching Journal or Ask changes the whole menu, the Atlas and Commission vanish, and the page no longer ends at the globe | Journeys thread | Fixed: on version 2 every public page wears the one bar and ends at the globe. The account pages belong to the caretaker's house: no menu, one way back, "Into the artist's website" (provisional) |
| J2 | No card connector. A Universal Language piece page on version 2 has no door to its card on mandalacodes.com, and no way back for someone who came from a reading | "The mandala ones are connected to the oracle. I don't see a connector" | Journeys thread | Fixed: one line under the title of each of the 64, in the words the live page already uses, and "Return to your reading on Mandala Codes" for someone who came from a card |
| J3 | Nothing on version 2 leads to `/oracle` or to Mandala Codes as a whole | The second half of the body of work is invisible from the first | Journeys thread | Fixed, provisional: one line on the Atlas above the dream board opens mandalacodes.com (stand-in words) |
| J4 | The All works switch has no word for the globe, and the Atlas has no word back to the grid | The catalogue and the planet read as two sections | Journeys thread | Fixed: Wander · See all · Globe on See all, and the same three words on the Atlas. Wander itself now shows art and no words (ruling A22), so its way to the globe is the grid thread's to place in the dock |
| J5 | A light on the Atlas globe cannot be touched to open its piece. Pieces open only from the Places list or the dream board | The globe is a picture, not a way in | Core mechanics | Fixed in PR 237: touching a light opens that piece on the dream board |
| J6 | The globe at the foot of a piece page opens the Atlas in general, not that piece's light (`/atlas?light=<id>` exists and is unused here) | They lose the piece the moment they follow it to the planet | Journeys thread (the foot), core mechanics (the globe under the piece, PR 237) | Fixed: the foot and the globe under the piece open `/atlas?light=<work id>`, and the Atlas opens that piece |
| J7 | No way in for a returning caretaker: version 2 had no Sign in | Someone who lives with a piece has to remember an address | Journeys thread | Fixed: Sign in sits in the foot line of every page, beside Privacy and Terms |
| J8 | An original's own page says the Atlas is "kept on Mandala Codes" and sends people there | They leave the site to see their own light | Journeys thread | Fixed: on version 2 "See it on the Atlas" opens `/atlas?light=<work id>` here |
| J9 | The door ends at "Return to the site" and reloads the opening | After giving their piece they are shown the front door, not the grid they were just promised | Past caretakers | Fixed in PR 238: "See the grid" goes to the Atlas (stand-in words) |
| J10 | The garden and the dream are not on the version 2 piece page for its caretaker | Their page and the public page feel like two different pieces | Dreams wall and garden (already their next step) | Closed: ruling G57 keeps the garden off the page for sale. The garden has its own page, and the five places join it to the rest |
| J11 | The Atlas here and the Atlas on Mandala Codes do not point at each other | Two maps of one grid | Journeys thread here; Mandala Codes repo for the line back | Fixed here: this Atlas's line to Mandala Codes carries the opened piece. The line back is number 1 in the list for Mandala Codes below |
| J12 | "Ask about this original" goes to the old Inquire form while Commission has its own rebuilt form | Two forms that look alike and behave differently | Remaining sections | Fixed 25 Dec: `/inquire` with no piece opens `/commission`. The older form stays only for asking about one piece, whose size and extras travel with it |
| J13 | The old series pages (`/creations/multidimensional-art/*`) still stand as a second catalogue, reached from Journal entries and search | A second way to browse that ignores Wander, See all and the globe | Journeys thread: point them at All works with the series chosen, keeping the Universal Language page for search | Mostly fixed 24 Dec: nothing on version 2 leads into the second catalogue. The old addresses still open, for search. Whether they redirect at launch is in the launch plan |
| J15 | On a Universal Language piece the line above the work reads its place in the alphabet ("15 of 64") while the title line reads its code (48) | Two numbers for one piece | Grid thread: order the 64 by their number | Fixed 24 Dec: the 64 stand in the order of their own numbers, so both lines read 48 and the arrow keys go to 47 and 49 (`components/v2/piece/neighbours.ts`) |
| J14 | A Journal entry about a work does not lead to that work or its light | The writing floats apart from the art | Remaining sections | Fixed 19 Dec: on version 2 every writing ends with "The works it speaks of", each piece with its light on the Atlas, read from the same scopes that put a story on a piece page (`components/v2/writings/WritingWorks.tsx`, `data/v2/stories.ts`). Ye Ming Zhu, Path of Tea and the poetry story name no works yet |
| J16 | The dream, the fire, the card and the globe each knew the piece and not each other. The same piece had two books of words, one on each site, and neither showed the other | "I'm trying to integrate the dream system and the fire and all this together. What is it located in?" (Adrian, 24 December 2026) | Garden and fire thread | Fixed here 24 Dec: the five places (`components/v2/foundation/PiecePlaces.tsx`), and words left on Mandala Codes read into the same piece's fire (`functions/api/_lib/mandalaWords.js`), read live and never copied. Number 2 below is the other half |
| J17 | The way back to a reading was only on the first page someone landed on | One step further into the site and the reading was lost | Garden and fire thread | Fixed 24 Dec: the card is kept for the visit, in that tab only (`utils/reading.ts`, `ReadingReturn.tsx`) |
| J18 | Words left at a fire, a dream or a garden answer had no way back for whoever wrote them | Nothing to return to, and nothing to add to | Garden and fire thread | Fixed 24 Dec: `/words`, reached from the last fire screen, their own card at the fire, the garden and the account (G78) |
| J19 | A private viewing link that was wrong, or still loading, showed the sample made for "Daniel" | A buyer reads someone else's name, pieces and a letter that is not theirs | Walk, 25 December | Fixed: nothing shows until the viewing is read, and a wrong link says so (`components/viewing/Viewing.tsx`) |
| J20 | A piece's record (`/works/:id`), where a plate leads, and the code index still wore the old site's menu, footer and typefaces | Scanning a piece drops you into another site | Walk, 25 December | Fixed: like the account, no menu, one way back, "Your account" beside it, and version 2's two faces (R7, D20) |
| J21 | The Atlas and the code index could be dragged sideways on a phone | The page slides off the edge | Walk, 25 December | Fixed; the test now measures it in a way a phone cannot hide |
| J22 | On a phone "All works" lay over the piece's name or price before any scroll | The first thing to read is covered | Walk, 25 December | Fixed: it stands beside the line above the piece until the visitor scrolls (P49 stands) |
| J23 | Invented praise, signed as a hotel owner, showed on Installations with its Sample stamp hidden, and so did the stamp on sample dreams | Visitors to /v2 read made-up people as real | Walk, 25 December | Fixed: sample praise shows only with `?notes=1`; the stamp on sample dreams and wall words always shows (G47, W16) |
| J24 | Once keepers can register (`livingLegacy`), `/atlas` turned back into the older collector field page | The globe and the dream board vanish on launch day | Walk, 25 December | Fixed: version 2 has one Atlas in every state |
| J25 | A piece's garden and its fire had no heading, so a screen reader was never told which piece it was | A blind visitor stands in front of nothing | Walk, 25 December | Fixed: the piece's own name is the heading, heard and not shown |
| J26 | Asking for a piece lost the piece: the purchase page slid past its picture, a custom size opened on an unrelated photograph, and the estimate started at medium whatever size was chosen | The moment someone asks, what they fell for is gone and the price contradicts them | Adrian 23 December, "fifty times better"; walked 25 December | Fixed: the picture stays, a chosen size opens at its own conversation, the estimate starts from that size and is sent only once chosen, and both pages lead back to the piece |
| J27 | The page that asks for a piece showed it small above an older form, or not at all for a custom size, and buying and commissioning looked like two sites | People stop looking at what they fell for just as they decide | Adrian 23 December, "fifty times better"; his pick from now beside new, 25 December | Built: both ways of asking open on the piece itself, whole, with its size and price, beside one espresso panel (`AskStage.tsx`); the picture travels there from the piece page and back |

## Where each part lives

| Part | Its home | The other site |
|---|---|---|
| The cards and the readings | Mandala Codes | Here: a door to the piece's own card, and the way back to a reading |
| The piece, its page, its price, who holds it | Here | Mandala Codes links to the exact work |
| The dream and the garden | Here, with the registry | Mandala Codes reads the public feed |
| The fire and its guest book | Here | Mandala Codes has its own intention wall for the same works. Its words show here; it should show these |
| The globe | Here is the front one | Mandala Codes draws the same lights from this site's feed |

## What the Mandala Codes side needs

Nothing was changed there. Read from its code at `cec8d19`, 24 December 2026. In order of what a person would feel. Its own project decides and words these. Numbers 1 to 4 wait until version 2 is the live site, because the addresses they use do not exist on the live site yet.

1. **A line back from its Atlas.** An opened piece there links to `https://adrianrasmussen.com/atlas?light=<work id>`. The work ids are the same on both sites. Closes J11. `CollectorBoundaryPage.tsx` avoids linking to this Atlas on purpose, because today it only points back; that reason ends at launch.
2. **One fire.** Its wall page (`IntentionWall.tsx`) also shows the words left here, read on its server from `GET /api/wall/<work id>`. When it reads them it must leave out any post marked `from: "mandalacodes"`, which are its own words coming back.
3. **One place to leave words.** "Place your intention" at the end of a reading (`ArtworkPath.tsx`, step 3) could open the fire here, `/wall/<work id>?from=mandalacodes&card=N`. Today it carries the question someone asked into its own wall; do not put that question in an address, it is private. Until there is a safe way to hand it over, keep step 3 there.
4. **Carry the card on every way over.** `artDesignHref` already adds `from=mandalacodes&card=N`. The links in `SiteFooter`, `OracleGateway`, `LightCodesPages`, `AboutPage`, `AccountPieces` and the empty state of `TheWall` do not, and most open the old series page. `/atlas?from=mandalacodes&card=N` works on its own: the Atlas here opens on that card's piece.
5. **Make its wall last.** Its words are one file (`intention-wall/intentions.json`) that keeps the newest 5,000 and drops the oldest, and it is not in the nightly copies of this site's database. Words are meant to stay with a piece for good (G58). Move them into the shared database beside `piece_wall_posts`, or at least stop the drop and copy the file each night.
6. **The same words for the same things.** Its screens still say intention, steward and collector where the rulings say dream, words and keeper (G64). Those lines are Adrian's to choose.

## Provisional decisions, Adrian may overturn any of them

These were not decided by Adrian. They were taken on 16 December 2026 so the work could go on, each is one line to undo, and none is a ruling until he says so.

1. The door to Mandala Codes as a whole is one line on the Atlas, beside the dream board. Not a menu word.
2. This site's Atlas is the front one. Each Atlas names the other with one quiet line.
3. The account pages wear the caretaker's house look on version 2: no menu, one way back.

## Rules for anyone adding a crossing

1. One bar. A public page on version 2 is inside the version 2 bar and ends at the globe. The caretaker's house (`/works`, `/collector`, `/door`, `/viewing`, `/qr`) stays its own rooms with no bar and no selling (ruling R7).
2. Carry the piece. Where one piece is in view, use the five places (`PiecePlaces`) rather than new links. A link from a piece to the Atlas names the piece (`/atlas?light=<id>`); a link from the Atlas to a piece goes to its page. Nobody should have to find the same work twice.
3. A way back. Every zoom in has a zoom out: canvas to piece to globe, and back.
4. Words are his. A new line that is not already Adrian's is marked as a stand-in where it lives, and listed for him.
5. Few words (ruling D9). A crossing is one word or the picture itself, never a paragraph.
