---
layer: system
status: living
date: 2026-12-16
owner: Adrian
sites: art
supersedes: none
superseded_by: none
---

# Round 8: working screens

Built 16 December 2026 from Adrian's nine notes on the round 7 pictures, then updated the same day from his follow-up notes. He asked for a real web UI, not AI pictures.

Live, private to Adrian: https://claude.ai/artifact/Ca4Zv8WdGJ4jLRS7d6QtmY

Every artwork picture is his own photograph. The code here is the trial's own page (plain HTML, CSS and JavaScript), kept for reference, not site code. It also loads the site's own globe engine, the catalogue and the photographs, which are already in this project, so the folder does not run alone.

## What it shows
- **Piece:** the art, with one door on the left, How it is made, and two ways to have it on the right. *Buy this one* is the actual piece, with its size and the place it is, and shows only when the piece has a recorded size and a counted original (today only the 90 cm Doorways of the Unknown, at a shop in Canggu). Other originals read Confirm availability. *Begin yours* is the made sizes, then Custom; choosing one returns the art to its lines and paints it again. Commission a piece like this goes on to Commission with the piece attached. The story is words only, under the art. Scrolling down, the piece travels with the page: smaller and dimmer, behind the words, then bright again above the place it lives on the planet. On the way, four passages in Adrian's own settled words (`todo/plans/collector-screen-wording.md`, section 4). At the foot: the same two ways to have it, or claim it.
- **Commission:** in the top menu. Two doors, Installations and Artworks, with the words taken unchanged from v2's `components/v2/commission/doors.ts`.
- **How it is made:** its own page. The piece stays beside you and a lens shows the drawing, the wood, the colour, the layers and, where the record lists them, the stones, next to his film of that step.
- **Works:** every piece once. It begins at the centre with a few pieces, sharp, then draws back slowly while the rest arrive outward (`works.js`). The light is brightest in the middle, or under the hand, and gets darker further out. The pictures come in six rings (9, 16, 20, 28, 36 and 64 pieces), the nearest first, and a large picture is fetched only for a piece that is close. On a 4 Mbit connection the centre arrived in 0.8 seconds and everything in 12. On the left, How it is made follows the piece in the light. See them all shows all 173.
- **Planet and Dreams:** one page (`world.js`). The globe never reloads: going to Dreams it draws back to the left while the wall slides in, and the place, the person and the piece carry over both ways. Each light sits on the ground at its place. Lines are the low arcs from the site's own engine (A26).
- **The wall:** three faces, Dreams, Art and People, filtered by question, place and word. A person shows their name, what they do, what they are open to and their links, only if they chose to. Which piece is yours? puts the closest people first, each with a plain reason: you wrote about the same question, the same city, the same family of work, or, among the 64, the opposite, the upside down or a shared half. No counts and no scores on screen.
- **Putting words in:** choose a question, write at length, choose who reads, then Who you are (name, what you do, Instagram, website, each hidden until turned on, or Skip for now), read it back, then it goes into the piece.
- **Spaces:** opens straight inside a space (`spaces.js`). The others wait along the foot, each with its piece already hanging. Scroll, swipe or arrow to walk on, day fades to evening, and Outside is Adrian's own photograph of Path of the Ordinary in a garden gateway.
- **Room:** Room and Art tabs. No outline on a chosen piece. To put one away, drag it off the wall or tap it again in the pictures; Put it back undoes it. Your own rooms: add a photo, drag it to move it, scroll or pinch to crop, set the width of the wall. Photos stay in the visitor's browser and show as small previews next time.
- **Making:** lines wipe into the finished piece beside the studio film.

## Not real yet
- Dreams, people, their links and city placements are samples, marked on screen. Say hello sends nothing.
- People are not matched by birth chart. The closeness uses the words, the places and the pieces only.
- The related pieces around the planet keep their old layout, uncropped, until Adrian picks one of the four options on the other page.
- Claim opens the dream writing. It does not check a code yet.
- Nothing is charged, sent or saved outside the browser.
- The line drawing is taken from the photograph until Adrian's own drawing exists.
- Room pictures are the existing room studies.
- Metamorphosis and We Rise have no size on record. The room draws a guess and says so. Communion is 23 in (58 cm), from Adrian's catalogue export.
- Beyond the Matrix hangs at its recorded height, 81 in. Its photograph is wider in shape than the recorded 38 in, and the photograph was not stretched.
- The making films show the studio in general, not each piece being made, and the lens marks an area of the piece, not a recorded layer.
- Larger series sizes and Custom are marked on request. No price has been set for them.

## Cut-outs
All 152 wall pieces were checked. Nine were cut again from his photographs: SIG-100, SIG-101, SIG-106, SIG-107, MAN-022, MAN-023, MAN-030, MAN-031, UL-119. On Mystic's Journey (SIG-106) grass covered the lower left of the frame in the photograph, so that part of the frame was rebuilt from its own right side. The art was not touched.

## Spaces, for the site build
Spaces is `pSpaces` in `spaces.js`, styles `#space`, `.film`, `.rm3` in `app.css`. Each space opens at `#spaces--<place>--<piece>`, which matches `/gallery?place=X&work=ID`. The piece page's See it in a space goes to the same view. `spaces.html` is the markup of the earlier page of nine pictures, replaced on 16 December. Pictures: `shots/1280-S0.jpg` (arriving), `shots/1280-S3.jpg` (evening), `shots/1280-S4.jpg` (Outside).

## The globe engine
`globe-renderer.ts.txt` and `globe-cluster.ts.txt` are the trial's engine, kept as text because they are not site code. New here: `onGround` lays a crowd on the sphere, `smooth` and `flight` do the zoom.
