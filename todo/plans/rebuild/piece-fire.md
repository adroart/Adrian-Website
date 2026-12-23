# A piece's fire: guests feed it, its holder looks after it

Adrian, 00:05 UTC 20 December 2026 (canon/rulings.md G58):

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

Then, 00:31: "You can remove abusive words. This is true. But I don't like the idea of
someone deleting non-abusive things from my previous owner... the whole idea is it holds the
record... only allow moderation of abuse." And 00:31 to 00:33: "This needs to be a much cooler
experience... This is not done through words necessarily... They might not really even have
to see the picture in a big way... It's like a treasure that they found since they scanned it
and no one's gonna read a book." (G59)

22 December, 13:08: "This sounds super egotistical. Every piece I make is a light on earth.
Also, the lights that you have, they look like a ball. They're supposed to look more like a
glow. We need to make this look a hundred times better... Remember, this is the first
contact people have to the art." So no line speaks of the artist, every light is a glow
with no edge (`components/v2/wall/SoftGlow.tsx`, in the globe's light colours), and the
first screen is the art forming out of that glow.

22 December, 13:41: "Think of this for someone understanding the totality of the scope of
the project and wanting to engage, them wanting to potentially purchase, but first them
wanting to interact. And the morning to follow." Interact first (the five screens); the scope
as a count of every light on the planet screen; owning one as its kin and "Have one made for
you" on the last screen. Open: what follows after they leave (proposed: "Tell me when its
fire grows" by email through the Kit list, and greeting a returning guest by their light),
waiting on Adrian's yes.

23 December, 00:04 and 00:08 (G62): the goal is not an account. A guest leaves their mark
with no sign in, sees what others left first ("be the first" when empty, the first words
marked for good), shows a first name and, if they like, an Instagram handle beside their
words on the public wall, and can share a story card of their words beside the piece. No
likes, no counts, no messages from the artist. Without accounts: a hashed device token
(so they can take their own words down), a hidden field for machines, sixty posts an hour
from one connection (raised from six, 23 December, so a full gallery fits). Migration 065 `piece_wall_guests`; until it is applied, guests are asked
to sign in as before. The hold is about one second.

23 December, 12:01 (G70): the keeper gets a letter when someone feeds the fire, with the words
in it and one link to stop. The first words go at once; what comes in the next day is gathered
into one. Words that nothing follows wait for the timed run (`collector/letters-runner.js`),
which has to be switched on at launch.

## How it works

1. **The card.** The caretaker downloads a small standing card (100 by 140 mm) from their
   piece's fire: the piece's name, "Feed its fire", and a code that opens
   `adrianrasmussen.com/wall/<public code>`. They print it and set it beside the piece. The
   plate on the back keeps its own permanent code (`/qr/<public code>`), untouched.
2. **Finding it (G59).** Scanning opens a found treasure, not a page: five dark screens tapped
   through like a story, one line each (`components/v2/wall/FireFound.tsx`). The first
   contact is the art: a glow in the dark, and the piece gathering out of it grain by grain
   in its own colours (the opening's forming), then its photograph. The planet, every piece a light. Others' words rising
   like embers. "Now you": press and hold, the light grows and embers stream into it, the
   phone pulses; then a few words if they want (signing in only to place them; the draft is
   kept). Then the ways deeper: this piece, the grid, one of your own, follow Adrian, bring
   someone here. Skip goes straight to the fire, and the fire's words read below.
3. **The holder.** Signed in on their own piece's fire, the caretaker sees "You look after
   this fire": open or closed to new words, the card, and how many guests marked a word. For
   a piece still Adrian's (no caretaker: in a shop, in the studio) the studio is the holder,
   signed in with his admin account.
4. **It holds the record.** The only moderation is of abuse. The holder can take down a word
   only as abuse, naming which kind (hateful or harassing, sexual, spam or a scam, someone's
   private details), and only words left while the piece was in their care. An earlier
   caretaker's era is beyond their reach. Nothing is deleted (the database refuses), the
   studio's list shows each take down, and the studio can put back what was not abuse.
5. **Forever.** Words are keyed by the physical piece, so they pass with it. A passing closes
   the fire to new words (a new home, a new choice) until the new caretaker opens it;
   closing never hides what it holds.
6. **The light.** Each guest whose words still stand warms the piece's glow a little: people,
   never posts or words, and at most two (`GUEST_FEEDING_CAP`), so a piece with few visitors
   is never behind and the caretaker's own acts stay the heart of the light.

## Decided on his behalf (change any of these)

- Closed to new words until the holder opens it (their home, their choice).
- The four kinds of abuse, and that the studio can put back what was not abuse.
- The studio keeps its own removal on abuse everywhere but never opens or closes a
  caretaker's fire.
- Guests warm the glow, capped at two.
- The five screens, their order and the hold to feed (G59), and every line on them.

## The guest book (G67, G68, 23 December 2026)

Dark glass, his pick of ten, in two places: the scanning screens with the page under them, and the globe
(`/atlas?face=planet&book=<key>`). Decided on his behalf, any of these can change:

- A light whose guests left words opens its book when touched, with "Read its dream" to its record. Any other light opens its record as before.
- A piece in someone's home shows its book on the globe only if its keeper placed it on the map.
- Words are read on the globe, never left there (G63).
- A guest may leave Instagram, a website and an email. The address is never shown: people see "Write to Mara". One email asks its owner first, and every letter carries the way to stop. Letters are passed on, never kept.
- The holder can take down one link as abuse and leave the words. The studio can put it back.

## Waiting on Adrian

- His words for the five screens (`FOUND` in `components/v2/wall/FireFound.tsx`), the card
  (`FIRE_CARD_WORDS` in `utils/fireCard.ts`) and the holder's panel (`FIRE` in
  `components/v2/wall/WallPage.tsx`).
- ~~Whether guests should be able to feed without an account (a name only). Today they need one.~~ Superseded 23 December 2026: they do, with a first name and an optional Instagram handle (G62, below).
- Migrations 063 to 068 applied (preview first), with his typed yes. Until then nothing real can be left or sent.
- The guest book's drafted words (`BOOK` in `GuestBook.tsx`, `WORDS` in `AtlasBook.tsx`, the letters lines in `WallPage.tsx`) and the two emails in `guestWays.js`.

## Where

- Rules: `functions/api/_lib/pieceWall.js`; API `functions/api/wall/[artworkId].js`.
- Page: `components/v2/wall/WallPage.tsx`; preview samples `/wall/<work id>?as=guest` and `?as=keeper`.
- Guest book: `components/v2/wall/GuestBook.tsx`, `components/v2/atlas/AtlasBook.tsx`, `functions/api/_lib/guestWays.js`, `GET /api/wall` (which pieces have words).
- Card: `utils/fireCard.ts`. The caretaker's way there: `components/v2/wall/PieceFireDoor.tsx`,
  to be placed on their own piece's page (`components/v2/caretaker/GardenPiece.tsx`, the
  garden thread's new page).
- Pictures: `todo/plans/rebuild/screens/piece-fire/`.
- Tests: `tests/piece-fire.test.ts`, `tests/piece-wall.v2.ts`.
