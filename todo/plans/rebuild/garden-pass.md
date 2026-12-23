# The garden, a strong pass (19 December 2026)

Adrian, 09:29 UTC 19 December 2026: "All of your garden questions do not seem correct. They are
not aligned with the vision or what I previously wrote. The way that you enter them and exit them
is also not correct. And the registration and the scrolling and so on also not good." Ruling G55
in `canon/rulings.md`.

This page records what was wrong against his own words, what changed, and what is still his.

## What he had already written

From the wording record (`todo/plans/collector-screen-wording.md`) and his own notes gathered on
his Mac (`private/atlas-research/mac-findings.md`, private, not in this repo):

- **Pick your questions, like Hinge.** "The process of feeding your piece is like Hinge where you
  can have multiple choices of questions of what you want to fill... you click something and it
  lets you fill that aspect in you have a safety gate for everything" (9 August 2026). "You can
  pick your questions. The more of them you fill out, the brighter you get" (18 July 2026).
- **The dream leads.** "The main dream, that should be what guests want to read when they first go
  in there. And something that you can change only once a year... This one is not opt in or opt
  out" (9 August 2026). Settled as G16.
- **Paragraphs, not one line, and questions that live with the piece** (16 December 2026, G40).
- **Past, present, future.** "Honoring of the past, living in the present and creating for the
  future" (9 September 2025). His Art Legacy note (9 February 2025): "Dreams for the future ·
  Dreams for your family · Dreams for society · Wisdom for future generations".
- **Tending the dream.** "Every time they have progress... thoughts, inspirations, kind of
  amendments to the dream" (24 June 2026). "It should be a joy when you add things."
- **The garden lives on the piece page, always**; a caretaker who scans their piece lands there
  with Add to your piece (wording record, section 5).
- **No setup screen ever scrolls. If a screen would scroll, it splits** (9 August 2026).

## What was wrong

| What he saw | Why it was wrong |
| --- | --- |
| Eight placeholder questions ("Where it hangs", "A day in this house", "What it has seen"...) | None were his. "Where it hangs" he had kept off the wall; "Who holds it after you" belongs to the passing |
| The garden opened on one question at a time, landing on number four | Not a choice of questions. "Ask your own" only turned to the next question |
| The dream was question one, under the three homes | The dream has no switch: placing it is showing it (G16) |
| Every question had the same placeholder guidance | Each question is meant to carry its own guidance (section 6) |
| No way into the garden from the piece page, only from the Atlas | The garden lives on the piece page |
| No way out of the garden; "Into the artist's website" dropped people on the old front page | Every exit should return to the piece |
| The whole page scrolled by one bar's height under his frame | Double scrolling on every screen |
| "Who you are" scrolled inside: five identity switches under the birth fields | No setup screen ever scrolls |

## What changed

- **The questions** (`utils/gardenQuestions.ts`). Twelve, drawn from his words, each naming its
  source, grouped in his three times. Three keep their keys (the same question reworded); five
  placeholders are retired and their keys are never reused, so answers already placed still
  read under the words they were asked with.

  | Time | Question | From |
  | --- | --- | --- |
  | The dream | What dream will it hold for you? | "This is a time to put real meaning and put yourself out there and anchor it inside of yourself" (24 June 2026) |
  | Honoring the past | Why did you bring it into your life? | "why you've chosen to bring this piece into your life" (9 August 2026) |
  | | What were you living through when it came to you? | kept from the first set |
  | | When has something taken your breath away? | the Starry Night (23 June 2026) |
  | | Who came before you, and what did they pass on? | "those who have came before us, who have passed on the stories" (9 September 2025) |
  | Living in the present | What are you putting your whole intention into? | cedar into the fire (23 June 2026) |
  | | What do you love, and how did it come into your life? | "Meaning is created by putting love into something" (9 August 2026) |
  | | What do you feel when you look at it? | "Every time you see the art, you will feel everything that it holds" (9 August 2026) |
  | | How is your dream growing? | tending the dream (24 June 2026) |
  | Creating for the future | What is your dream for your family? | Art Legacy note |
  | | What is your dream for your community? | Art Legacy note; "a dream of growing a community together" |
  | | What is your dream for the planet? | "Together our dreams shape. Our reality." (18 July 2026) |
  | | What wisdom would you leave for the ones who come after? | Art Legacy note, "Wisdom for future generations" |

- **The deck** (`components/collector/garden.tsx`). The garden opens on every question at once:
  the dream first (or "Plant it"), "Add to your dream" under it, then the questions as cards
  under the three times, answered ones carrying their first lines, then "Ask it something of
  your own", which now really asks your own and places it (`questionKey: 'own'`). Placing
  returns to the deck with a line saying it landed. The one-at-a-time ask and the numbered
  index are gone.
- **The write page.** The question large, its own guidance under it, room to write a paragraph.
  The three homes fold to the one that holds ("Where these words go" opens them), so the words
  get the room on a phone. The dream has no homes at all: his locked line "There is no switch
  for it: placing it is the choosing" stands in their place.
- **In and out.** The piece page ends with "If it is yours: Begin, with the code under it · Sign
  in to tend it", into the registering journey and the garden. Inside, "Back to the piece" sits
  beside the piece on desktop; on a phone his frame keeps the whole screen, and the garden's own
  Back, its "Back to the piece" at the foot of the deck, and the house's "Into the artist's
  website" all return to the piece's page.
- **No scrolling.** The house fits under the bar exactly. The identity switches moved off "Who
  you are" onto their own short screen after "Your links" (titled with his locked "What shows"):
  name, face and chart, each off until ticked. Work and mission stay on the kept What shows
  surface in the account, off, so the screen fits a phone. The wired journey saves everything on
  that last press. Every registering screen was checked at 390 by 844 and 1440 by 900.

Pictures: `todo/plans/rebuild/screens/garden-pass/` (desktop and phone: the deck, writing, the
dream, Who you are, What shows, the piece page's doors).

## Second pass: his own spec, gone through again (19 December 2026, after "go through what I already created and help me improve")

Read against the wording record §5 and §6 ("A question, opened"):

- **Built: the three states on every card.** His record: "Three states per question ... answered,
  waiting, and answered-and-shining", and "Each garden card carries a small lit mark meaning
  'this will shine'". Answered cards now carry a lit point and "Shining with the piece", or a
  hollow point and "Kept with the piece" / "Sealed". Waiting cards carry nothing: waiting is
  never overdue. `gardenTiers()` in `components/collector/garden.tsx`.
- **Built: the garden's own light.** "The more questions answered, the brighter the light."
  His glowing dot (`glowDot.tsx`) heads the deck and warms with each distinct answer, soft
  capped, never a number (`gardenWarmth()`). Tests: `tests/collector-garden-marks.test.ts`.
- **Built after his yes (G56): one page, ever.** His record says the garden "lives on the
  piece page, always", opened in place by the glowing meter or "Add to your piece", and that a
  signed-in caretaker sees the same page warmed with no Unlock. The piece page now asks
  `GET /api/keeper/piece?work=` (the asker's own codes only) and, for its caretaker, swaps the
  Claim / Begin / Sign in doors for the glow and "Add to your piece"; tapping it opens his garden
  in place (`components/v2/piece/YourPiece.tsx`). The live garden opens on the garden room
  (`startRoom` in `wired.tsx`). While the caretaker switch is off, `?as=caretaker` shows it as a
  stamped sample that sends nothing. Pictures 8 and 9.

Pictures: `desktop-7-deck-marks.jpg`, `phone-7-deck-marks.jpg`, then 8 (the piece page warmed) and 9 (the garden open in place).

## Third pass: a large beautiful piece (20 December 2026, ruling G57)

Adrian, 00:03 UTC: the in-place band on the for-sale page was wrong (the piece is for sale;
only someone with a piece can feed its fire), and the garden read as "this center panel that you
enter things into instead of a large beautiful piece". So: the band is gone from the piece page
(`YourPiece.tsx` deleted). The garden page is now `components/v2/caretaker/GardenPiece.tsx`: the
piece large and held still, a halo that warms with what it holds, the dream under it, his
questions by his three times as lines of the page, and the writing opening beside the piece in
the page's own type. Words unchanged. It shows the sample; the live garden keeps his wired
journey until he agrees the look, then the same data (place, review, homes) wires into it.

Pictures: `*-10-garden-piece.jpg`, `*-11-garden-writing.jpg`.

## Fourth pass: a dream you feed, not work (22 December 2026, ruling G60)

Adrian, 13:09 UTC: "When I look at this, to me it feels like work. I don't want this to look like
work. I want it to be a dream of empowering your life and putting it into something that you love
and feeding it. It needs to look a hundred times better, more refined, not just like a text, but
like a inspiring project that we are a part of."

So the garden is no longer a page of questions beside a picture. `GardenPiece.tsx` and the `.gx`
block in `src/master.css` now make it one scene:

- The piece is the centre, breathing in a halo that warms with every answer (his `gardenWarmth`).
- His twelve questions are lights on a ring around it, grouped by his three times (honoring the
  past to the left, living in the present above, creating for the future to the right). An
  unanswered question is a faint ring; an answered one is a light joined to the piece by a thin
  thread, bright if it shines, softer if kept, dim if sealed (his three homes).
- Behind it, a sky: one faint drifting light for every piece in his archive, so the caretaker sees
  they are part of something larger. Still under reduced motion.
- Touching a light whispers its question under the piece; touching again opens the writing. The
  piece shrinks above, the question becomes the heading, the words go in, and the three homes are
  chosen as quiet words, not a form.
- "Place it" lifts the words off the page as a spark that flies into the piece. The halo flares,
  the light appears on the ring, and the garden returns.

Words: every locked line still comes from `copy.ts` ("Place it", "Finish later", "Ask it something
of your own", the homes and their bodies). New drafted lines (unapproved, on the wording list):
"Every light is a piece, held by someone, fed by what they place in it.", "Touch a light to answer
it", and the landed line. It still shows the sample and sends nothing; live wiring follows his yes.

Pictures after his notes: `*-16-garden-quieter.jpg`, `*-17-three-homes.jpg`, `*-18-what-it-carries.jpg`. Earlier: `*-12-garden-sky.jpg`, `*-13-garden-writing.jpg`, `*-14-garden-placed.jpg`,
`desktop-15-light-whispers.jpg`, and the film `garden-placing.mp4`.

Same day, 13:44 to 13:46, Adrian: the stars felt gimmicky ("they don't need to be as extreme. Maybe
they're twinkling, maybe there's not as many"); "Let it shine. Keep it with the piece and seal it is
kind of hard to understand"; and where does a caretaker see what the piece is connected to. So:
the sky is now one small fixed light for every third piece, mostly faint, each brightening now and
then. The three homes are three side-by-side choices under "Where these words go", each with its
own locked meaning always showing. Under the title, the piece's own first paragraph and the piece
page's own link to its companion card on Mandala Codes. "Its dream" became "The dream it holds"
(echoing his prompt "What dream will it hold for you?"). The sky line was removed.

## Questions that grow from the piece's card (22 December 2026, ruling G61)

Adrian picked "Yes, draft all 64". The wording now lives in `utils/gardenPieceQuestions.ts` (the questions thread, PR 387); the garden reads `pieceQuestions(number)` and shows them as dotted lights marked "From its card". The early drafts below were folded into that file.

Adrian asked where a caretaker sees the piece's connection to its card ("show me this, help me with
it"). The garden now links to the card. The proposal goes further: each Universal Language piece
gets three more questions, one per time, drafted from its own finished card on Mandala Codes
(`adroart/mandalacodes` `oracle/cards/NN.md`: the `meta.centre` line, CODE, the gift), and they
sit on the ring as lights marked "From its card". Drafts for card 48 (Doorways of the Unknown):

- Honoring the past: "When were you asked for more than you had, and found it anyway?"
- Living in the present: "What are you being asked for now that you do not yet know how to give?"
- Creating for the future: "What do you hope the people who come to you will find when they draw from you?"

Pieces outside Universal Language have no card and keep the twelve. Pictures:
`proposal-19-card-questions.jpg`, `desktop-20-card-question-in-garden.jpg` (a staged look, not built).

## Still his

- Yes or changes to the twelve questions, their guidance lines, and the dream's prompt (the
  highest-stakes line in the flow: every guest reads its answer).
- The small drafted labels: "Shining with the piece", "Kept with the piece", "Sealed", "Fold it away", the sample line, "Its dream", "Plant it", "Add to your dream", "Your own questions",
  the landed line, "The dream it holds", "Touch a light to answer it", the third gathering screen's body, "Begin, with the code under it".
- The four circles of a dream (self, family, community, planet) as a choice on the dream itself is
  still an open call; the future questions carry them for now.
