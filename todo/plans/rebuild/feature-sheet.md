# Feature sheet · what each feature needs

[Backlog](backlog.md) · [Framework](framework/README.md) · 16 December 2026, from Adrian's ask: for each feature, what Claude needs from him, what Codex renders as a placeholder, the tech it needs, and what changes from desktop to phone.

**The goal (Adrian, 16 December):** not every piece doing this, not a gimmicky site. A few features give the wow, then lead people to the art. Every feature is built now on placeholders; Adrian replaces them with his own work.

## How a placeholder becomes real

1. **Codex renders a placeholder** (ChatGPT image model on Creation), using the render column below, the round 4 style rules, and no copy of Adrian's actual art unless he says so.
2. **Adrian says Like it or Not yet.** Nothing goes in the build without his yes. Taste stays with him.
3. **Claude builds the feature around the approved placeholder**, labelled PLACEHOLDER on the v2 preview.
4. **Adrian makes the real thing** (photo, film, vector) and drops it in the private folder. Claude swaps it in through data, no new code. Placeholders never show on the live site.

## Feature by feature

### Opening, First Line · Wow

Your line draws in brass and the photograph develops through it, then three routes: Available originals, Commission a piece, Explore the Atlas.

- **From Adrian:** Approve one display drawing (Claude traces it). One finished piece to open with.
- **Codex placeholder render:** The opening on a phone and a desktop: one piece on near-black, fine gold line half drawn, thin wide-spaced capitals, three text links.
- **Tech:** Inline SVG and CSS masks. No add-ons.
- **Desktop and phone:** Same on both. Phone stacks the three routes.

### Pull-apart, Creation Unfolding · Wow

The one piece that comes apart into its six layers and goes back together. Leads into its piece page and The Making.

- **From Adrian:** Done: the vector. Still: layer order, real size, the Gallery photo of the piece.
- **Codex placeholder render:** Four frames: assembled, parting, fully open with layer names in thin capitals, closing. Placeholder art, not your piece.
- **Tech:** Blender 4 (headless, on Creation), gltfpack (Meshopt) and KTX2 textures, three.js with @react-three/fiber and drei, loaded only when reached.
- **Desktop and phone:** Desktop: drag to turn, scroll to part. Phone: one slider, smaller model (about 1.5 MB). Older phones get 48 rendered frames instead of live 3D.

### Light study and close-ups · Wow

The same piece under Morning, Raking, Evening and Gallery light, and a lamp you move round it. Five macro close-ups.

- **From Adrian:** Shoot the light set: grey card, 3 moods, 8 raking positions, plus 5 close-ups. Once the rig is set, about an hour a piece.
- **Codex placeholder render:** Four lighting renders of one placeholder piece and a page with the four words under it. Already in round 5.
- **Tech:** Photographs only. Sharp and a small align script on Creation. Your camera or phone on a tripod, one soft light, one hard light, a grey card.
- **Desktop and phone:** Desktop: move the lamp with the pointer. Phone: drag or tap 8 positions. Same photos.

### Story slot · Lead to art

One film, voice note or text per piece, or one shared by a whole series.

- **From Adrian:** A 60 to 120 second film of you, voice memos for series. Phone is fine.
- **Codex placeholder render:** A poster frame: you at the bench, warm light, from behind or hands only (no invented face).
- **Tech:** Native video and audio, ffmpeg for 720p MP4, Whisper on Creation for captions and transcript.
- **Desktop and phone:** Same on both. Phone shows vertical film full width.

### Wander and See all · Lead to art

Wander floats works with museum spacing, zoom out to see all. See all is the grid for finding and buying.

- **From Adrian:** Nothing new. Approve the cut-outs Claude makes.
- **Codex placeholder render:** Wander from above at desktop size, works floating far apart on near-black, and the phone grid.
- **Tech:** Plain HTML and CSS transforms, @use-gesture/react for pinch and drag, rembg on Creation for cut-outs.
- **Desktop and phone:** Desktop: Wander by default. Phone: See all by default, Wander one tap away with pinch.

### Your room and true size · Lead to art

The piece on a real wall at real scale, and a detail at real size on the visitor's phone.

- **From Adrian:** Photos of three walls with their measured width.
- **Codex placeholder render:** Three room photographs: a calm living room wall, a hallway, a studio wall, daylight and evening. Clearly labelled ROOM STUDY.
- **Tech:** CSS sizing only. A one-time bank card check for true size.
- **Desktop and phone:** True size is best on a phone. Room view is the same on both.

### Gallery hall · Wow

A slow walk past up to twelve works at true scale.

- **From Adrian:** Nothing until real works are chosen for it.
- **Codex placeholder render:** The hall itself: long, quiet, warm spotlights on dark walls, empty frames where works go.
- **Tech:** Blender for the hall model with baked light, three.js, the same runtime as the pull-apart.
- **Desktop and phone:** Desktop: full 3D walk. Phone: lighter model, or a sideways strip of the same works on older phones.

### Gold globe · Wow, then lead to art

Gold lines on bronze, one light per real placed work. Every page ends at it.

- **From Adrian:** The list of works in public places (venue, city, date).
- **Codex placeholder render:** Already rendered: the gold globe with lines.
- **Tech:** three.js, Natural Earth coastlines (about 100 KB), topojson-client.
- **Desktop and phone:** Desktop: live globe. Phone: live on newer phones, a still globe with lights drawn on it otherwise.

### Two commission doors · Lead to art

Work with me (spaces) and A personal commission (a piece), one question at a time.

- **From Adrian:** One commission story with the client's yes. A photo for each door.
- **Codex placeholder render:** Two door images: an installation in a space, and you at the bench (hands or from behind).
- **Tech:** Plain forms, D1 to store each inquiry, the existing email.
- **Desktop and phone:** Same on both.

### The Making · Wow

Five stations, Drawn, Cut, Painted, Assembled, Lit, ending in the pull-apart.

- **From Adrian:** Five photos from one camera spot across one build, one sentence each.
- **Codex placeholder render:** Five station frames of a placeholder piece from the same angle.
- **Tech:** CSS scroll effects, no add-ons.
- **Desktop and phone:** Same on both, one station per screen on a phone.

### Series rooms · Lead to art

The Sixty-Four, the Round Room, the Nave, the Engraving Cabinet.

- **From Adrian:** Nothing new. Uses your existing photos.
- **Codex placeholder render:** One view of each room to set the mood before building.
- **Tech:** CSS and SVG only.
- **Desktop and phone:** Desktop: wide layouts. Phone: same works in one column.

### Held · Lead to art

A slim tray of what the visitor saved, which becomes the inquiry.

- **From Adrian:** Nothing.
- **Codex placeholder render:** None needed.
- **Tech:** Stored on the visitor's phone only.
- **Desktop and phone:** Same on both.

## The kit

| Kind | What | Status |
|---|---|---|
| Hardware | Creation (Mac): Blender, Codex renders, light set and story scripts. Camera or phone, tripod, one soft light, one hard light, grey card. Innerstellar (Windows PC) for long unattended renders if needed | Have, except the light rig and grey card (about two hours to set up once) |
| Software on Creation | Blender 4, gltfpack (Meshopt), KTX-Software (toktx), ffmpeg, Whisper for captions, rembg for cut-outs, Codex CLI with the ChatGPT image model, Illustrator (Adrian's) | Free, Claude installs them except Illustrator |
| Site add-ons (npm) | three, @react-three/fiber, @react-three/drei, @use-gesture/react, topojson-client, @fontsource/jost, Geist, Source Serif 4, @lhci/cli for speed checks | Free. 3D add-ons load only on the pages that use them |
| Hosting | Cloudflare Pages, D1 (preview database for v2), R2 for media, the media Worker, Access to keep the v2 preview private | Have. The preview needs a Cloudflare token |
| Not needed | Paid plugins, a game engine, a CMS, a 3D scanner | |

## Desktop and phone, in one line

Nothing is lost on a phone: every feature has a phone version. What changes is weight and gesture. Live 3D (pull-apart, hall, globe) runs on newer phones and swaps to rendered frames or a still on older ones, and dragging and scrolling replace the mouse. Wander starts as the grid on a phone. True size works best on a phone.
