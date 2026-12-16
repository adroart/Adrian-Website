---
layer: plan
status: living
date: 2026-12-16
owner: Adrian
sites: art
supersedes: none
superseded_by: none
---

# From the trial page to version 2

Adrian, 16 December 2026, 09:43: "So I want to bring these all together so I am not editing the wrong ones." Version 2 is the one site. The trial page is retired and kept only as reference.

**Read his picks before you build.** He chooses per space on the private page "One site: pick per space": https://claude.ai/artifact/1kccyXYHkeHESGSUWFUUgm (artifact 0616ef12-1b37-430c-9c93-43dfbae2e446). Each pick is one document in the `picks` collection: `pick` is `trial`, `v2` or `mix`, and `note` says which part when it is a mix. No document means he has not picked yet. A row below is a difference, not an instruction, until he picks.

## Where things are

- **Trial code:** branch `claude/codex-round-7`, folder `canon/blueprint/prototypes/round-8/`. The file names below are in that folder. It is plain JavaScript, so it is a reference to rebuild from, not code to copy in.
- **Pictures:** `canon/blueprint/trial-to-v2/`, named `<name>-trial-desktop.jpg` and `<name>-v2-desktop.jpg`, with `-phone.jpg` for 390 px.
- **What was compared:** the published trial, and version 2 at `505a4cd` (after PR 267), run on Adrian's Mac with his photographs. The studio records were not connected, so stock words such as "None of this one finished" prove nothing here. A still stands in for the opening film.

## Differences, space by space

| Space | What the trial has that version 2 lacks or does differently | Trial code | Pictures | Did Adrian comment? |
|---|---|---|---|---|
| Opening | Opens straight on one piece. Version 2 opens on the studio film with a short line. | `app.js` `START`, `pPiece` | `opening` | No |
| Works | Starts close on one piece with name and price showing. Version 2 starts wider, with no names or prices in the opening view. | `works.js` `words`, `home` | `works` | Yes, 09:42: "I love the infinite. Grid experience with the things on the bottom and whatnot. However, we need to ship the other ones. I need to be able to zoom out and in." |
| Works | Families, colour and find by name are words along the top. Version 2 uses a strip of small pictures and a dock of symbols. | `works.js` `.top`, `.foot` | `works` | Ruling D6, no icons |
| Works | How it is made sits on the left for the piece in the light. | `works.js` `.wm` | `works` | Yes, 08:44: the making "should probably live on the left side of the works also" (P26) |
| A piece | The art is larger. Buy this one carries the piece's picture, size, place and price in one button; Begin yours carries the making. Version 2 splits it into two narrow columns. | `buy.js` `buyBox`, `beginIt` | `piece-top` | Yes, 08:59 and 09:00 (S10, S11) |
| A piece | One door to the making on the left. Version 2 lists all five steps there. | `app.js` `pPiece` | `piece-top` | Yes (P24, P25) |
| A piece, further down | The story comes one thought at a time and the piece travels beside it. Version 2 shows close-ups, story and details together, then lands the piece on the map. | `app.js` `pPiece`, `words.js` | `piece-story`, `piece-sky` (trial), `piece-low` (version 2) | Yes (P25) |
| Planet (Atlas) | Dark globe with city names and a list of what is in view. Touching a light arrives at the piece, its dream and its person in one place. | `world.js` `pWorld`, `globe-renderer.ts.txt` | `planet`, `planet-piece` | Yes, 09:43: "I just clicked Atlas on one preview. It looks very different than on the other" |
| Dreams and people | Its own word in the menu. The planet stays beside the wall. Version 2 keeps the dreams far down the Atlas page. | `world.js` `pWorld('dreams')` | `dreams` | Yes, 08:42 (G42) |
| Dreams and people | A People face you can browse by person, and Which piece is yours?, which puts close people first with a plain reason. Version 2 shows a person and their links only under a dream they signed, and marks connected pieces when one is opened. | `people.js`, `world.js` `closest` | `people` | Yes, 08:42 (G42) |
| Spaces | Nine whole rooms on one page. Version 2 (PR 267) shows one whole room, the held pieces on top, and small pictures of every room. The trial picture is the earlier page, which is how "a bit nicer of the spaces before" was read, not the full-screen redo he disliked. | `spaces.html` (earlier page) | `spaces` (trial), `spaces-held`, `spaces2` (version 2) | Yes, 09:39 (R19) |
| Hanging it in a room | The room fills the screen, and day and evening sit beside each room's name. Version 2 frames the room and has one day and evening switch, with small pictures of the rooms. Both hang several pieces and take your own photograph. | `room.js` `pRoom` | `room` | Yes, 07:52 and 07:53 (R16, R17) |
| Commission | Pictures show sooner, and the questions sit beside the words instead of far below. | `commission.js` | `commission`, `commission-home` | Yes, 09:00: "Also the Customs and Commission section I do not see." |
| The making | One piece goes from lines to finished as you scroll, beside the film. Version 2 opens on a title with circles around a piece. | `app.js` `pMaking` | `making`, `making2` | P26 gives the making its own design pass |
| How one piece is made | The piece stays beside you and a lens moves over it at each step. | `app.js` `pMade` | `made` | Yes (P25) |
| Studio and Adrian | Nothing. The trial has no such page. | none | `about`, `about2` (version 2 only) | No |
| The menu | Works, Spaces, Planet, Dreams, Making, Commission, Cart, all in view on a phone. Version 2 has Works, Spaces, Atlas, Studio, Commission, behind Menu on a phone, with no Cart. | `index.html` | `menu` | No |

## Found in version 2 while comparing

These need no pick from Adrian. Check each still happens before fixing it.

1. **Works cannot hold a piece.** Spaces says "Hold the works you like on Works", but nothing in `components/v2/collection/` calls `hold`. R19 asks for a quick mark on Works. Today a piece can be held only from its own page or from Spaces.
2. **White backgrounds.** The crystal stands in See all and the opening piece on The making show white boxes. Adrian, 09:42: "all the ones with white we need to find a way to remove these whites permanently."
3. **Adrian's page:** at 1280 px wide the list of chapters on the left runs over the first words of the story (`about2-v2-desktop.jpg`).
4. **Spaces with pieces held:** at 1280 by 800 the room does not fit on the screen under the row of pieces, and the Held bar covers its foot (`spaces-held-v2-desktop.jpg`). R19 asks for the whole picture.
5. **A piece:** while it travels down the page, the piece passes behind the story's words (`piece-story-v2-desktop.jpg`). D4 says no words over art.

## Not carried over

- The trial's full-screen Spaces, which Adrian disliked at 09:39.
- Unpublished trial work from after 09:39 (picking on Works, comparing in Spaces, the drag fix). It stopped when version 2 became the one site, and PR 267 covers Spaces, comparing and dropped photos.
- Sample people, dreams and places. They are invented for the trial and must never be shown as real.
