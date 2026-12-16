---
layer: system
status: living
date: 2026-12-16
owner: Adrian
sites: both
supersedes: todo/plans/rebuild/framework/grid-system-source.md
superseded_by: none
---

# The Resonant Grid, as Adrian designed it · a source digest

[Framework](../../todo/plans/rebuild/framework/README.md) · [The totality](../why/totality.md) · [The Atlas, woven](../../todo/plans/rebuild/framework/atlas-woven.md)

Written 16 December 2026 by Fable, after Adrian said: "It does not seem like you're familiar with all the details of this system. You should find the files where the system was created and all of the intention and all of the choices into it."

This file is that reading, written down. It invents nothing. Every line points at the file it came from. Where two files disagree, the later ruling is given and the earlier one is named as replaced. It ends with a plain list of where my first totality concept was wrong or thin.

## Ruled. Do not reopen, do not override with a default

These are Adrian's decisions. Any code, plan or default that disagrees with them is wrong and gets fixed, not argued.

| Rule | His words and where | What the code must do |
|---|---|---|
| **The dot's SIZE is the piece: its physical size and its cost** | Adrian, 16 December 2026: "the size of the piece and the cost of the piece determines the size of the dot." First written in JOURNEY step 10: "Size reflects the piece." | Marker size grows with the piece's size and its catalogue price, folded into one continuous scale. Never a number, never a legend, never what a caretaker paid |
| **The dot's GLOW is the love: how much the caretaker interacts with and feeds the piece** | Adrian, 16 December 2026: "The brightness of the glow is determined by how much someone interacts with the piece. And feeds it." JOURNEY step 10: "Brightness reflects how much the holder puts in and chooses to share." WORDING: the glowing meter "deepens with every question answered". glowDot.tsx: "the dot is your interactions with the art." | Brightness rises only with what the caretaker places in the piece: the dream placed, the dream shared, each yearly ritual (and answers in the garden once they are stored). Letters do not feed it: the registry writes them, kin letters exist only for the 64, and years held deepen the GROUND, not the light (WORDING "Growth has no ceiling, and runs on two axes"). It is the same glow on the piece page and on the shared globe. Unregistered works stay a dim ember, on both globes. Corrected 16 December 2026, see `canon/rulings.md` G2 and G4 |
| **Nobody is behind** | WORDING section 6: "the person should never feel less than others that glow brighter." | The glow is a warm continuous scale with a soft cap, no tiers, no counts, no ranking, nothing that reads as a score. A new light is already beautiful |
| **Cannot be farmed** | JOURNEY step 10 | Glow follows real placing and sharing, never visits, clicks or word count |

**Replaced by this rule:** JOURNEY "Tunable after the walk exists" item 4 ("registered pieces are equally lit. Engagement does not change brightness") was a placeholder default and is withdrawn. The Mandala Codes globe (`components/atlas/three/Markers.tsx`, "potency") puts size and price into BRIGHTNESS; by this rule they belong to SIZE, and brightness belongs to feeding. The public feed (`functions/api/_lib/collectorField.js`) still sends one brightness for every registered light and a neutral marker size; it must carry the two values above.

Short names for the sources used below:

| Short name | File |
|---|---|
| CHARTER | `docs/Artwork Registry - A Living Lineage.docx` (July 2026, his vision and stewardship charter; plain text copy in `canon/why/charter.md`) |
| GUIDE | `docs/Artwork Registry - A Living Lineage - Collector Guide.docx` (plain text copy in `canon/why/collector-guide.md`) |
| WORDING | `todo/plans/collector-screen-wording.md` (the master, locked words) |
| WORKBOOK | `todo/plans/collector-wording-workbook.md` |
| JOURNEY | `todo/plans/the-collector-journey.md` |
| BUILD | `todo/plans/the-collector-build.md` |
| EXECUTION | `todo/plans/the-collector-execution.md` |
| MANUAL | `HANDOFF-COLLECTOR.md` |
| LEGACY | `todo/plans/archive/living-legacy.md` (superseded in placement, kept for the dream) |
| REGISTRY | `docs/registry-master-reference.md` and `docs/superpowers/specs/2026-07-13-complete-artwork-registry-design.md` |
| RECONNECT | `docs/superpowers/specs/2026-08-10-artist-verified-sales-and-reconnection-design.md` |
| REHEARSAL | `docs/rehearsal-2026-12-15.md` |
| RECORD | `docs/piece-record-format.md` and `docs/registry-custodian-guide.md` |
| MC-ATLAS | mandalacodes `todo/plans/atlas-interface-redesign.md` |
| MC-DIM | mandalacodes `todo/plans/atlas-dim-world.md` |
| MC-LEGACY | mandalacodes `todo/plans/living-art-legacy.md` |
| MC-CODE | mandalacodes `todo/plans/claim-code-integration.md` |
| MC-THINK | mandalacodes `THINKING.md` |
| MC-PLAN | mandalacodes `todo/plans/overarching-plan.md` and `PRODUCT.md` |

## 1 · What it is for, in his words

The whole system hangs from one paragraph, which the wording master calls the pillar (WORDING, "The pillar"):

> We are drawn to these pieces by resonance. The people who hold them are connected by something that cannot be spoken, and the globe is where that shows: a resonant grid across the planet, people who cherish what these pieces hold. Meaning is made by putting love into something. When you feed the fire, the fire grows. And everything placed inside a piece lives with it beyond any of our lives. What you choose to put in it, and why you brought it into your life, belongs to its whole story: whoever holds it hundreds of years from now inherits what you placed there. So give this process a minute. It will live with the piece forever.

Around that paragraph he said these things, each of which shapes a screen:

- **The object carries its own story.** "An artwork can carry more than a certificate. It can carry a continuous relationship between object, maker, steward, place, material and meaning." And: "The artwork is not represented by a speculative token. The physical object itself carries the permanent credential. The digital system exists to remember, connect and protect the life of that object." (CHARTER)
- **The grid is one living artwork.** "Every piece Adrian has released into the world belongs to one living artwork. Each piece is a light. Each caretaker feeds it." (WORDING, a line kept for reuse on the piece page)
- **The story is the people, not the artist.** He called his own first Atlas opening egotistical. "This is not you getting a piece of the planet. This is bringing your dream and your light into the fire, into the planet." (MC-ATLAS, Part II.5) His replacement lines: "We are one global family of resonance, sharing the dreams we are birthing for the future." and "Together, our dreams shape our reality: set into the creative cauldron, watched as they take form." (MC-ATLAS, "The ratified words")
- **Love is cause and effect, never a debt.** "You feel something with your love, not because it wants something from you. This is something that I never want in my wording. Feeding your love into it is not any management thing." (WORDING section 6)
- **Nobody is behind.** "the person should never feel less than others that glow brighter." (WORDING section 6)
- **The daily gaze.** Everything placed in the piece is connected to it. Each time the caretaker looks at it on their wall they feel what is in there. The piece practises their intentions back at them every day. (WORDING, "The daily gaze")
- **Being seen is part of it.** "Part of this is about being seen. If you don't want to be seen, you can uncheck it." (WORDING section 5)
- **Safety is the city.** "The maximum detail you can get is the city. Never the address. It makes it safe." (WORDING section 5)
- **It is a dream, and it must be readable.** "If you can't read the dream it does not exist." (MC-ATLAS, law 2) A dream, not an intention: the word invites imagination back in. (LEGACY, "THE DREAM")
- **Children and heirs.** "Wouldn't it be heartwarming if your child could post something you never shared, but it moved him to tears after he passed." (WORDING section 6)
- **The whole body of work.** The grid is for every series, "people being part of one resonant family, sharing their dreams, expressing them, collecting this creation." (MC-CODE) And: "The moment that piece is created, regardless of if it's owned or not, it should be on the map somewhere." (MC-THINK, 2 December 2026)
- **How it should feel.** "I like that apple side simplicity, how polished everything is... however I'm a bigger fan of the dark mode and meditative so instead of Apple's icons you would use high polished vectors instead of the bright apple colors you would use the elegant metallic or brass and dark espresso and blacks." And the shape: "I'm actually looking for Apple's setup screens like when you just install a new iPad and you have to walk through it." And the limit: "clean, elegant, minimal But I am a fan of clarity and layout. So not at the expense of that." (BUILD, Stage 1)
- **A piece page is a treasure.** The certificate must read as a prize a caretaker is proud of and cannot wait to show someone, in the grammar of fine legacy print. "Pride through craft, never gamification." (MC-ATLAS, Room two)
- **Who it is for.** "anyone can buy my art." The people in this flow are warm, not cold: they already paid for a physical piece. The screens recognise a member. They do not persuade a stranger. (WORDING, BUILD)

The closing sentence of his charter: "The artwork can move, the websites can change, and the steward can disappear, but the piece still carries a path home."

## 2 · The journey, start to end

One breath, from MANUAL: scan, the piece page, Begin, the code, the vault, "The code is true", four screens, the gathering, "You are Light 47", home. Then it grows for as long as the piece is held, and passes on.

| # | Moment | What happens | Locked words |
|---|---|---|---|
| 1 | The piece on the wall | It carries a QR and a written address for life. The QR is a pointer, never a key | |
| 2 | The piece page | One page, one address, for everyone. It is dressed by who is looking: nobody holds it, someone else holds it, signed in but not yours, yours | "Registered · a light in the Resonant Grid" or "Not yet registered". Rows: "The story", "The certificate", "The history", "The dreams". Link: "Into the artist's website" |
| 3 | The way in | Unclaimed: one lit button. Registered: two equal doors, neither above the other | "Begin". "Look through it" · "Sign in to tend it". For a signed in person who is not its caretaker: "I hold this piece" |
| 4 | The code | Its own page. Sixteen characters in two rows of eight, from the underside. One deliberate press once all are filled | "Turn the piece over. The code is written on its underside, and only its caretaker can see it." "Whoever holds the code holds access. Keep it safe." |
| 5 | The vault | The one large motion. Tumblers seat, the dark parts, warm light carries you through. Two to four seconds | "The code is true" or "The code is not true" |
| 6 | The four screens | Fifteen seconds. Nothing is asked. Tap anywhere | "You felt the pull" · "The resonant grid" · "When you focus your love, it grows" · "It carries on", ending "So take a moment, and write your story." |
| 7 | The gathering | Short screens that never scroll. Registration is all or nothing | "Sign its record" · "Where it lives" ("A light must live somewhere.") · "Who you are" · "Your links" · "What shows" |
| 8 | Ignition | The piece becomes a numbered light | "You are Light 47" · "Open its page" |
| 9 | Home | The same piece page, warmed. A glowing dot at its centre. The dream leads. Rows only its caretaker sees | "Add to your piece" · "Piece information" · "The people you love" · "Passing it on" · "Your account" |
| 10 | Feeding | The garden: chosen questions, each its own small screen, any day, for years. Each answer gets one of three homes | "Earth's Breath asks" · "Place it" · "Let it shine" · "Keep it with the piece" · "Seal it" |
| 11 | The year turns | Once a year near their birthday the piece asks once. The dream opens for changing | "The year turns" · "Reinforce the dream it holds" · "Plant a new dream" · "Mark it fulfilled" · "Not this year" |
| 12 | Letters | The piece writes: a kindred piece came to light somewhere, an anniversary, a passing | "Tonight a piece sharing my Water trigram came to light in Buenos Aires." |
| 13 | Passing it on | A gift leaves sealed wishes. A passing hands over caretakership. Nothing moves until the receiver accepts | "Leave your wishes with it" · "Something was left for you" · "Passing it on" · "A passing begins" |
| 14 | It carries on | The next caretaker starts at step 2. Everything shared stays with the piece as its story | |

Three ways a piece gets registered, all landing on the same flow (JOURNEY, "Three doors"): Adrian registers it and hands it over. Adrian invites someone who bought long ago, and the invitation carries the proof because they have no code. A sale starts it. The second is "how the map gets populated".

## 3 · The words

| Word | What it means | Standing | Source |
|---|---|---|---|
| **Caretaker**, caretake | The person who lives with a piece. "Not holder, not keeper, not steward." It arrived unprompted in his most emotional sentence | LOCKED 9 August 2026, every screen, everywhere | WORDING, Vocabulary |
| **The Resonant Grid** | The proper name of the living artwork: all the pieces and the people who cherish them, across the planet | LOCKED, permanent public vocabulary | WORDING |
| **A light** | One registered piece on the grid | Locked in "a light in the Resonant Grid" | WORDING |
| **Light 47** | The permanent number given at first registration, in claim order across all pieces and all series. It can never be taken. Adrian is light 1. Older name: Founding Lights | Locked headline "You are Light 47" | WORDING, MC-LEGACY |
| **Feed**, infuse, place | Putting love into a piece. "When you feed the fire, the fire grows." "Infuse your love into this art and its light shines brighter." What a caretaker does is "place" something in it | Locked in screens | WORDING |
| **Tend** | What a caretaker comes back to do | Locked in "Sign in to tend it" | WORDING |
| **The dream** | The one thing the piece holds this year. It leads the piece page and every guest reads it. Placing it is the choice to show it. It changes once a year. Four scopes in the code: self, family, community, planet | Settled. Its prompt is not yet written | WORDING section 6, LEGACY |
| **The garden** | The chosen questions on the caretaker's page. Never a blank page, never part of registration, never due | Structure settled. The questions are his to write | WORDING section 5 and 6 |
| **Shine** | To be readable by anyone who meets the piece, as words with no name. "Once it shines it stays shining, always." | Locked | WORDING section 6 |
| **Keep it with the piece** | Travels with the piece for whoever holds it. They may let it shine one day | Locked | WORDING section 6 |
| **Seal it** | Nobody opens it again, ever. The piece still holds it | Locked | WORDING section 6 |
| **The ground and the light** | Two things that grow and never add up to a score. Years held deepen the ground. What is placed brightens the light | Settled | WORDING section 6 |
| **The glowing dot** | The centre of the piece page. "the dot is your interactions with the art." | Ruled 20 August 2026 | WORDING section 8 |
| **The year turns** | The yearly return, near the birthday. One occasion, each person at their own birthday | Locked headline | WORDING |
| **Letters** | What the piece writes to its caretaker, in its own voice | Built for three occasions | JOURNEY step 14 |
| **Kin** | Two Universal Language pieces whose codes share a trigram. The source of the threads on the Mandala Codes globe and of the kin letters | Built | MC-LEGACY, `functions/api/_lib/collectorLetters.js` |
| **The people you love**, the household | People a caretaker invites to place their love in the piece. "Placing love is never ownership." | Locked row and rules | WORDING |
| **Passing it on**, a passing | Handing caretakership to the next person. Grave, not softened | Locked | WORDING section 3 |
| **Wishes** | A giver's sealed words for the one who will hold the piece | Locked, under rewrite toward "inscribe your message into its history" | WORDING, WORKBOOK entry 1 |
| **The record**, "Sign its record" | What registration signs. Also the Piece Record: one file per piece, made to outlive the website | Locked words. Record files built | WORDING, RECORD |
| **Lineage**, a living lineage | The piece's append only history. His charter's title | His original name for the whole | CHARTER |
| **The plate** | A 50 by 62 mm metal plate on the piece. Front: a QR and a public code like `AR-XXXXXXXX`. Underside: the Ownership Code. "Plates are never replaced. One number, forever." | Designed and built in software. No production metal yet | CHARTER, WORDING section 8 |
| **The Ownership Code**, the code | Sixteen characters on the underside. It proves the piece is in your hands. Used to claim and to pass, "and otherwise sleeps" | Locked rule | WORDING section 5 |
| **Begin**, **Unlock** | Begin is the first arrival button. Unlock is the word for the code | Locked | WORDING |
| **An ember**, at the studio in Bali | A work no caretaker has registered. It rests dim with the others at the studio, from the day it is made | Ruled 2 December 2026, built on Mandala Codes | MC-THINK |
| **Alive in** a city | How a place is named. "A piece is alive in the place it is alive." It replaced "anchored in" | Ratified for the Mandala Codes Atlas | MC-ATLAS |
| **The Atlas** | The globe and its record of every piece. On Mandala Codes it is a second window onto the same registry | Built there, read only | MC-PLAN |

Words that were tried and retired, so they are not brought back: **steward** (the charter's and the July registry spec's word, replaced by caretaker), **keeper** (still inside the code and on Mandala Codes pages, replaced on every screen), **holder**, **collector** as a name for the person on a screen, **intention** as the name of what is placed (it is a dream), **anchored in**, **Ring** in anything a visitor reads, and any count, bar, streak, badge or percentage.

## 4 · The decisions, and why each was made

1. **The registry on adrianrasmussen.com is the one ownership record.** Ratified 9 August 2026, reversing an earlier plan. Why: the Atlas holds every series, not only the mandalas, and there had been two ownership writers, "the one thing a provenance system cannot have". Mandala Codes "becomes a portal into the registry, not a holder of records". (JOURNEY, "Decision A, overturned")
2. **Three boxes for all data.** The person (name, contact, birth details, choices), the piece (its history and what was stored in it), a reading or a moment (derived, disposable). Test: "a person is never asked the same question twice." (JOURNEY)
3. **Two identifiers.** The public code is for looking and may sit in a link. The Ownership Code proves possession and is only ever typed. "The printed code is a pointer, not a credential." (REGISTRY, JOURNEY)
4. **One page, ever.** "We don't need two different home places." The piece page is home, dressed by relationship. Nothing public is a teaser for the private side. (WORDING section 5 and 6)
5. **The code is true is its own moment.** He split entry from confirmation so the entry stays ritual and the confirmation names the project. (WORDING section 3)
6. **The four screens have no skip and ask nothing.** "People abandon forms, not stories." Fifteen words a screen defeats skimming. (WORDING section 4)
7. **Data first, story later.** Name and place are gathered while momentum is high. The story takes years and "must never gate registration". Registration is binary. (WORDING section 5 and 6)
8. **No setup screen ever scrolls.** One breath, one idea, one tap. (WORDING section 5)
9. **The invitation is the page itself, never a prompt.** A line asking for more "makes the piece a creditor and the caretaker a debtor". Ruled out for good: counts, bars, streaks, badges, percentages, "x of y complete", notification marks, any line that asks. (WORDING section 6)
10. **Growth has no ceiling, and two axes.** A ceiling would mean the piece is finished. His test for any threshold: "could two caretakers compare pieces and one feel behind? If yes, it is a level, and it is wrong." Deep in, the page becomes the people and the piece becomes the frame. (WORDING section 6)
11. **Season, hour and the birthday month tint the ground only.** Brass never shifts, because "Brass means you can act on this". (WORDING section 6)
12. **The dream leads and locks for a year.** "A line anyone can edit at any time carries no weight." Caretakers with no birth details fall back to their registration anniversary without seeing a difference. (WORDING section 6)
13. **Three homes for anything placed, and no sorting screen at a passing.** Publishing is a per item act on an ordinary day. (WORDING section 6)
14. **The heirs' right is on by default.** The writer decides in advance, "because the writer is the only person who knows which thing is which". Seal it is the place for what must never be read. (WORDING section 6)
15. **No approval step before a dream shows.** "An approval step demotes the project." Adrian tends after publication and may remove abuse. He is "never the editor of anyone's piece". Family words pass through the caretaker once, "for typos, never for permission". (JOURNEY step 11, WORDING)
16. **No visible support counts, ever.** It is "the fastest path to becoming social media for prayers". Witnessing, not applause. (JOURNEY, LEGACY)
17. **The code alone never moves a piece.** Claiming a held piece writes to its caretaker. Thirty silent days with reminders pass it on, so "a piece is never orphaned". Only an active refusal reaches Adrian. A caretaker's own passing waits for the receiver to accept and can be stopped. (WORDING sections 3 and 8)
18. **Placing love is never ownership.** An invited person gets their own account and their own birthday, and no code, no transfer right, no inheritance. Naming someone next is private, one tap inside a person, because it "is a will". (WORDING)
19. **One account across everything.** The same sign in opens Mandala Codes readings and ordering. "it makes people have an easy time ordering as well." (WORDING section 6)
20. **Honest scale.** "Never claim a crowd. Claim the pieces." Being early is the privilege. "Do not build a surface whose magic depends on a crowd that does not exist yet." "A filter must dim, never empty, the map." (WORDING, JOURNEY)
21. **Honest permanence.** "Forever" is allowed in his voice because the record travels with the piece. It is never promised for hosting of heavy media. The backing is real: a Piece Record file per piece that opens with no website, a chained ledger, an encrypted archive, a successor's handbook. (WORDING, RECORD)
22. **The registry does not depend on a sale.** A piece can be registered with no payment at all. A sale is one more door, never the door. (JOURNEY, REGISTRY)
23. **Every work is on the map from the day it is made.** Unregistered works rest dim at the studio in Bali. "never attach a holder, a sale or a dream to an ember." (MC-THINK)
24. **The hexagram ring is not the way in.** Stated twice. "What does not survive the move. The hexagram ring as the way to browse. It is the index of the 64. All other work needs a different way in, by series or year or where it lives." (JOURNEY) And on the Mandala Codes globe itself: "The orbit ring of code glyphs is a mess and leaves the default experience." "Cohesion before interconnection." (MC-ATLAS, Part II.5) The 64 keep "their beloved index" as a list below the globe.
25. **The dream text lives in the opened piece only.** Rotating dreams on the globe, dream hopping and timed hints were retired on 16 November 2026. The connection lines stayed. (mandalacodes `todo/plans/atlas-simplification-2026-11-16.md`)
26. **No plate is engraved until one marked test piece proves the whole path.** (JOURNEY, CHARTER)

## 5 · Privacy, as it stands today

This moved three times. The current state, newest ruling first:

- **Placement is its own choice and starts off** (19 November 2026). A caretaker places their own artwork on the grid on purpose, with "Place this artwork on the grid" beside the city. Entering a city does not publish it. It can be removed. (WORDING, "Placement and identity clarification")
- **City only.** Never an address, never a neighbourhood. The wider region option was removed on 20 August 2026. The city comes from a curated list. (WORDING section 8)
- **Who you are is separate and starts hidden.** Name, face, links and work are each their own choice. Choosing to place a piece never turns on a name, and the reverse. "the join is the danger, not either half."
- **What is placed in the piece shines by default, as words with no name.** The control is how you hold something back.
- **Birth date, time and place are shown to nobody, ever.** "No switch exists." Only what they produce can be shown, and only by choice. They quietly feed the oracle reading and the yearly moment.
- **What was paid is for the caretaker only, always.** The current signed in caretaker sees the full private price history. A former caretaker loses it at once. (RECONNECT)
- **A child's words** can shine only as words alone, with no name and no age, and can be withdrawn. On adulthood the choice becomes theirs.
- **At a passing** the previous caretaker decides whether their private entries come with the piece, and may decide later. (WORDING, owner update 19 November 2026)
- **The chain holds no personal data.** No name, email, free text, birth datum or photo ever goes into a hashed event. (JOURNEY, "The rules that survive")
- **The public feed** (`/api/atlas`) shows a city only when placement is on, the caretaker is an adult, and the city is on the trusted list. It carries a name only when the caretaker also opened their name. Public transfer history carries random references and a kind, nothing else. (`functions/api/atlas.js`, REHEARSAL check 4 and P7)

Older models, named so nobody rebuilds them: the four rings with everything off (June 2026), and the short period when the light on the map was on by default (9 August 2026).

## 6 · What is built, and what is not

Everything below sits behind one switch, `livingLegacy`, which is off. Nothing of the collector experience is public yet. The rehearsal of 15 December ran the real functions end to end on a private copy: 166 checks passed, none failed.

**Built and rehearsed**

- Registering an artwork with its permanent public code and encrypted Ownership Code, with or without a plate. The QR resolver. The public record and certificate.
- First registration by code, wrong code, already held, the second claimant, safe retries.
- Placement and name choices, and the public feed that honours them.
- The Light number, permanent, in claim order.
- The dream with its four scopes, the yearly ritual, letters for kin, anniversaries and passings.
- The invitation for a piece with no code: single use, tied to one piece and one verified email, with expiry and revoke. Its letter screen and words.
- **The reconnection workspace for pieces sold long ago** (Studio, Collector sales). Adrian can start with nothing but an email and a memory, keep a case open for years, add the collector's photograph privately, identify the piece later, register it and send the invitation. A sale records prices and buyer privately. A creator's message and a chosen certificate picture stay sealed until the piece is claimed, then show.
- A paid sale now makes the buyer's invitation in the same step.
- A caretaker's passing by email: read back, accept, decline, cancel, thirty day expiry. The artist's own transfer. The thirty day silence path.
- People invited onto a piece: access, invitations, removal.
- The piece's physical light (its name and colours, written by the lighting software) shown on the record and the globe, and the caretaker's choice to hide it.
- The Piece Record files, the ledger, the encrypted archive, the successor's handbook.
- The collector look and walk as a shell at `/collector`: 57 surfaces.

**Not built, or not finished**

- The dream's prompt and the garden's questions. His to write. Eight sample questions stand in.
- The third home, "Seal it", and the heirs' choice are settled in words and missing from the drawn control.
- Attributed words from invited people. Waiting on his decision about their shape.
- The video capsule. Cost research says it is affordable with a length and count cap. No wording yet.
- The certificate facts for each piece: wood, stones, makers, place. Every one of the 64 still reads "Laser Cut Wood, Acrylic".
- Sending the invitation by email. Today Adrian is shown a token once and passes it on by hand.
- A public door for someone holding a piece Adrian has lost track of. It was designed for Mandala Codes as "Bring your piece home" (MC-DIM, Phase 2.5) and its writes there are frozen. It does not exist on this site.
- Real coastlines on the collector's own grid screen. The ritual globe and the version 2 globe are two separate drawings today.
- Production: no migration, no real plate, no flag change. All of it is Adrian's deliberate step.

## 7 · How the oracle side connects

Mandala Codes is the oracle: 64 cards, readings, a birth profile of eleven positions across the 64 codes, and the Atlas globe. "The oracle and the relationships among the 64 belong here. The Adrian Rasmussen site owns sales and the artwork registry across all series. The Atlas connects those experiences." (MC-PLAN)

The real joins, each already in code:

1. **A piece is a card.** Each of the 64 Universal Language sculptures is one code. "The name of the card is what I call the universal language. The title of the artwork. This is my system." (MC-THINK, 24 September 2026)
2. **The object opens its card.** The printed plaques on the 64 carry `/qr/1` to `/qr/64`, which open that card on Mandala Codes. Any other code opens the piece's own record here. Printed and permanent. (`data/qrRegistry.ts`)
3. **Card to sculpture and back.** A card page links to the original artwork on this site. A visitor who came from a card is offered the way back to it. (`utils/universalLanguage.ts`)
4. **Card to globe.** Each card has an "On the Atlas" seat showing where that code's pieces are. The globe's side panel has "Read Code N". (mandalacodes `todo/plans/interconnection-followups.md`)
5. **Kin.** Two pieces are kin when their codes share a trigram. On the Mandala Codes globe the threads join kin, each trigram family in its own warm earth colour. When a kindred piece is first registered, the others' pieces write to their caretakers. This is the working link between the mandala and the planet. (mandalacodes `utils/kinship.ts`, `functions/api/_lib/collectorLetters.js`)
6. **Your codes on the planet.** A visitor with a birth profile can see the lights whose codes match their own positions glow as theirs, worked out on their own device. Ratified, not yet built. (MC-LEGACY, Lens 3)
7. **One person.** One account. Birth details asked once on this site feed the reading there. A signed in caretaker on Mandala Codes has "Your pieces", each with a link to its card. Their dream can show on their oracle pages. (MC-PLAN, MC-DIM Phase 3)
8. **One record, two windows.** "Two maps can show different points of view while remaining faithful to one ledger." Mandala Codes reads this site's public feed and cannot write. If it vanished, the registry would still be whole. (CHARTER)
9. **Every code exists as wood.** At least one piece of every code is already made and sits somewhere real. A code that is not lit never means "not yet made". (MC-LEGACY, M6 ratification)

What only the 64 can do: kin threads, kin letters and "your codes" need a code, and "a painting has no trigram". That limit is ratified as permanent. Every other series joins the grid by place, by Light number and by its dream.

## 8 · Where my totality concept was wrong or thin

1. **The picture was one Adrian has already turned down.** I made a ring of 64 codes around the globe the centre of everything. He removed that ring from the Mandala Codes globe as "a mess", and the journey file says the ring does not survive as the way to browse. The real link between the mandala and the planet is kin: threads between pieces that share a code family, and the letters they cause.
2. **I invented a word, "the bearings", and a line of data to carry it.** The system already has its own words for the same things: its code, where it is alive, its Light number, its dream. A new label was not needed.
3. **I proposed the wrong counts.** "12 dreams held" counts love, which the source rules out on any screen. "46 others lit · 19 cities" on the ignition screen claims a crowd at the moment the grid is smallest. What he did ratify is one plain line of pieces on the Atlas at rest, "64 pieces · 9 lights lit · touch a light to read its dream", and the Light number, which already tells a caretaker how many came before.
4. **I had the public page hold the love at arm's length.** I wrote that a caretaker's words are never on a piece page. In his design the piece page is the one page: the dream is the first thing any guest reads, and "The dreams" is a public row. Shared words with no name are the heart of the public face.
5. **I treated feeding as one line on a ritual screen.** I did not know the garden, the three homes, the glowing dot, the ground and the light, the household, the yearly turn, or the rule that the page invites and no line asks.
6. **I described bringing in past caretakers as new work.** The reconnection workspace already does most of it, including starting from only an email and waiting years. I also proposed a reminder, and his spec defers "Automated reminders or pressure to register".
7. **I gave past caretakers too little reason to come.** The source has four: a permanent early Light number, a sealed message from Adrian that opens when they register, the private history of their piece, and for the 64 the kin letters.
8. **I missed the letter he already ratified.** "Years ago one of my works came to rest with you." He means to expand it himself as his artist update and the launch of the project.
9. **I missed that every work is already on the map as an ember at the studio in Bali,** and that the globe opens facing Bali until the first light is lit.
10. **I used the wrong strength of privacy language in places.** I said placement was the only source of a city, which is right, but I did not know the adult check, the name rule, or that a past caretaker can still read their own journal after a passing.
11. **I asked him things the files already answer.** Whether the love shows publicly (yes, on the piece's own page, as light and words with no name). Whether pieces outside the 64 belong to a card (no: only the 64 carry a code, ratified as permanent).
12. **I did not use his own Atlas words.** "Alive in", the community first opening lines, the treasure grammar of the certificate, the rule that the dream is the largest text wherever it appears.
13. **I missed the physical light.** Some pieces carry a real light with a named look and colours, and it already reaches the public record and the feed. That is a true thing a globe light can take its colour from.
14. **I wrote "the locked invitation screen" too loosely.** Its words are marked locked in the code, and the wording master still lists that screen among sketches awaiting his line by line pass. They are used here exactly, and flagged.

## 9 · What the first reading missed (added 16 December 2026)

Adrian asked whether every file had been found. These had not. They live outside this repo, in his own notes, so they are summarised here rather than copied.

| Source | Date | What it settles or adds |
|---|---|---|
| Living Legacy, Vision | 23 June 2026 | **The first statement of the size rule:** a light's size reflects the investment in the piece, and everyone belongs |
| Living Legacy, Build Handoff | 23 June 2026 | The same rule as "depth-tier lights". One source of truth, two windows |
| Atlas experience notes | 12 July 2026 | Put size and cost into BRIGHTNESS. The Mandala Codes globe was built from this. Replaced by the 9 August and 16 December rulings |
| The dream model | 24 June 2026 | Dream, not intention. Four scopes. Adding is never owed |

### How the rule got lost

23 June, size is the piece → 12 July, size and cost as brightness → 9 August, JOURNEY step 10 and WORDING ("the more questions answered, the brighter the light") → later build plans, "equal resting brightness" → the live code. The build plans are now corrected in place, not only flagged at the top.

### Where the new site still misses his rulings

Measured on `v2` at `354f23b` by running `utils/resonantGrid.ts`.

**Status, later on 16 December:** items 1, 2 and 4 are fixed (feeding counts only the dream placed, the dream shared and rituals, thresholds 0, 2, 4, 7, so a dream placed and shared reaches the second step; letters no longer count; caretaker on both Atlas pages). Items 3, 5 and 6 remain open and are tracked in `canon/rulings.md`.

1. **Feeding does not move the glow.** A dream placed and shared is two acts, and the first step needs three, so the glow stays at 0.6, the same as a new light.
2. **Letters move it, and nobody placed them.** The registry writes letters itself. Three letters with no caretaker action give 0.83, ten give 1. By the ruling, only what people place should count.
3. **The garden holds one answer.** `GardenLive.place` creates or updates the single standing dream, so "the more questions answered" cannot happen yet. Answers need their own place to be saved before the glow can follow them.
4. **"Keeper" is on the page.** `components/v2/atlas/AtlasPage.tsx` and `components/AtlasPage.tsx` say "its keeper calls home". The word is caretaker.
5. **The new Atlas shows no dreams.** His rule: the dream is read inside an opened piece, large.
6. **The waiting pieces are one studio light,** not a gathering of dim ones.

The Mandala Codes globe (`components/atlas/three/Markers.tsx`, `brightFor`) still turns size and price into brightness. That repo needs the same correction.

### Ideas of his not carried into any current plan

The voice of the grid (a few honest paragraphs on what everyone is dreaming). His yearly letter to all caretakers. One dream held across two linked pieces. A wordless, private acknowledgment with no count. A replay of the grid lighting up from Light 1. None is approved for building here; they are listed so they are not lost again.
