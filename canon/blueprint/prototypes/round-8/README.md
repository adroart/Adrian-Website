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
- **Piece:** the art, with sizes on the right and one door on the left, How it is made. The story is words only, under the art. Scrolling down, the piece travels with the page: smaller and dimmer, behind the words, then bright again above the place it lives on the planet. On the way, four passages in Adrian's own settled words (`todo/plans/collector-screen-wording.md`, section 4) introduce the pull, the resonant grid, the love and that it carries on. At the foot: purchase it, or claim it.
- **How it is made:** its own page. The piece stays beside you and a lens shows the drawing, the wood, the colour, the layers and, where the record lists them, the stones, next to his film of that step.
- **Works:** every piece once, all in view, with eased zoom that holds the point under the hand still.
- **Planet:** each light sits on the ground at its place and turns with the planet. A crowd is laid out on the surface, so it narrows at the edge and goes round the back. Lines are the low arcs from the site's own engine (A26).
- **Dreams:** whole paragraphs, filtered by question, place and word, with the place shown on the planet.
- **Putting words in:** choose a question, write at length, choose who reads, read it back, then it goes into the piece.
- **Spaces:** Where they live. Nine spaces, each with a piece already hanging. Pressing one walks into that space (it does not open the room tool); Try other pieces here goes on to the room.
- **Room:** Room and Art tabs. No outline on a chosen piece. To put one away, drag it off the wall or tap it again in the pictures; Put it back undoes it. Your own rooms: add a photo, drag it to move it, scroll or pinch to crop, set the width of the wall. Photos stay in the visitor's browser and show as small previews next time.
- **Making:** lines wipe into the finished piece beside the studio film.

## Not real yet
- Dreams and city placements are samples, marked on screen.
- The related pieces around the planet keep their old layout, uncropped, until Adrian picks one of the four options on the other page.
- Claim opens the dream writing. It does not check a code yet.
- Nothing is charged, sent or saved outside the browser.
- The line drawing is taken from the photograph until Adrian's own drawing exists.
- Room pictures are the existing room studies.
- Metamorphosis, Communion and We Rise have no size on record. The room draws a guess and says so.
- Beyond the Matrix is recorded at the same size as Mystic's Journey, but its photograph is a different shape, so that record looks wrong.
- The making films show the studio in general, not each piece being made, and the lens marks an area of the piece, not a recorded layer.
- Larger series sizes and Custom are marked on request. No price has been set for them.

## Cut-outs
All 152 wall pieces were checked. Nine were cut again from his photographs: SIG-100, SIG-101, SIG-106, SIG-107, MAN-022, MAN-023, MAN-030, MAN-031, UL-119. On Mystic's Journey (SIG-106) grass covered the lower left of the frame in the photograph, so that part of the frame was rebuilt from its own right side. The art was not touched.

## Spaces, for the site build
"Where they live" is the Spaces page (`pSpaces` and `pSpace` in `app.js`, styles `.spg`, `.rm2`, `#space` in `app.css`). Its markup is in `spaces.html`. Before 08:42 its pictures opened the room tool. Now each opens `#spaces--<place>--<piece>`, which matches `/gallery?place=X&work=ID`. The piece page's See it in a space goes to the same view. Pictures: `shots/1280-S0.jpg` (the page) and `shots/1280-S1.jpg` (after pressing one).

## The globe engine
`globe-renderer.ts.txt` and `globe-cluster.ts.txt` are the trial's engine, kept as text because they are not site code. New here: `onGround` lays a crowd on the sphere, `smooth` and `flight` do the zoom.
