# A piece's fire: guests feed it, its holder looks after it

Adrian, 00:05 UTC 20 December 2026 (canon/rulings.md G57):

> This concept is about the process of someone seeing an art piece on the wall, scanning it
> in and getting to really understand this concept and feed the fire of the art piece
> themselves. In fact, every art piece that someone has in their house, if they decide to
> display the QR by it, their friends and family can really share their impact and feed the
> energy of it. What a beautiful thing that you can feed a fire of someone else's piece and it
> lives with the piece forever. The owner of the piece, of course, is a moderator. So if it's
> me, Adrian, who created the piece and it's in a public place waiting to be sold, I can
> moderate it. If it's someone who bought the piece and a friend put something weird in
> there, they can moderate it.

Built on what was already there: the wall of G45 (PR 283, migration 063), which until now
belonged only to pieces Adrian placed in public (G49).

## How it works

1. **The card.** The caretaker downloads a small standing card (100 by 140 mm) from their
   piece's fire: the piece's name, "Feed its fire", and a code that opens
   `adrianrasmussen.com/wall/<public code>`. They print it and set it beside the piece. The
   plate on the back keeps its own permanent code (`/qr/<public code>`), untouched.
2. **The guest.** Scanning opens the piece large, the pillar paragraph (the grid, and "when you
   feed the fire, the fire grows"), the four ways in (feed its fire, see the grid, follow
   Adrian, join) and what others left. Writing needs an account with a confirmed email, as
   every wall does (G45); the guest's name and tag show, their links only if they chose.
3. **The holder.** Signed in on their own piece's fire, the caretaker sees "You look after
   this fire": open or closed to guests, read guests' words before they show, the card. On
   each word: let it show (when waiting), take it down. They also see how many guests
   marked a word. For a piece still Adrian's (no caretaker: in a shop, in the studio) the
   studio is the holder, signed in with his admin account.
4. **Forever.** Words are keyed by the physical piece, so they pass with it. A passing closes
   the fire (a new home, a new choice) until the new caretaker opens it; every word stays.
5. **The light.** Each guest whose words still stand warms the piece's glow a little: people,
   never posts or words, and at most two (`GUEST_FEEDING_CAP`), so a piece with few visitors
   is never behind and the caretaker's own acts stay the heart of the light.

## Decided on his behalf (change any of these)

- Closed until the holder opens it (their home, their choice).
- Words show at once unless the holder ticks read first (his G45 pick "At once, you can
  remove" stays the default).
- Taken down means hidden and kept on record, never deleted; the studio's list shows who
  took it down and why.
- The studio keeps its removal on abuse everywhere (wording record: "Admin can edit or remove
  ... on abuse") but is never the day to day editor of a caretaker's piece.
- Guests warm the glow, capped at two.

## Waiting on Adrian

- His words for the card, the guest's intro, the holder's panel (all drafted in
  `components/v2/wall/WallPage.tsx` `FIRE` and `utils/fireCard.ts` `FIRE_CARD_WORDS`).
- Whether guests should be able to feed without an account (a name only). Today they need one.
- Migrations 063 and 064 applied (preview first), with his typed yes.

## Where

- Rules: `functions/api/_lib/pieceWall.js`; API `functions/api/wall/[artworkId].js`.
- Page: `components/v2/wall/WallPage.tsx`; preview samples `/wall/<work id>?as=guest` and `?as=keeper`.
- Card: `utils/fireCard.ts`. The caretaker's way there: `components/v2/wall/PieceFireDoor.tsx`,
  to be placed on their own piece's page (`components/v2/caretaker/GardenPiece.tsx`, the
  garden thread's new page).
- Pictures: `todo/plans/rebuild/screens/piece-fire/`.
- Tests: `tests/piece-fire.test.ts`, `tests/piece-wall.v2.ts`.
