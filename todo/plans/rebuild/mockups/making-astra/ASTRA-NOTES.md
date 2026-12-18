# Astra pictures for the making page

Made 18 December 2026 with ChatGPT image generation through the Codex CLI (`codex exec -m gpt-6.3-astra`), signed in with Adrian's ChatGPT plan, no API key. Sketches used the Creation Unfolding photograph (SIG-105, `todo/plans/rebuild/revamp-art/SIG-105.jpg` from commit 5e0defc2) as the reference image. Walls had no reference image.

ChatGPT redraws the pattern closely but not exactly, so treat the sketches as a drawing stage, not as a record of the real piece.

## Files

- `sketch-SIG-105-a.webp` (BEST): pale pencil, transparent background, from round 2. The most hand-drawn of the dark ones: restated lines, crossing overshoots, worked centre, outer ring only blocked in. Floats on any dark page with no box edge. Has one small graphite smudge top left.
- `sketch-SIG-105-b.webp`: dark pencil on cream paper, from round 2. Reads most like a real sketchbook page; use it if the step sits on a light panel.
- `sketch-SIG-105-c.webp`: second pale pencil take, transparent, round 2. More even and quieter than a; a fallback.
- `../renders/making/wall-a.jpg` (BEST): dark hand-plastered wall, one soft spotlight pooled high centre, a sliver of concrete floor. Calmest, least likely to read as AI, and the light sits where the piece hangs.
- `../renders/making/wall-b.jpg`: dark vertical timber boards in a Bali evening, palms and dusk sky at the far left, spotlight centre. The most "place", but the boards look a little rendered.
- `../renders/making/wall-c.jpg`: rammed earth wall with a beam of late light and a dark stone ledge along the bottom. The richest texture; the beam is left of centre, so place the piece slightly left or crop.

All three sketches are 1600 x 1186, the same canvas as the photograph, scaled (never stretched) and moved so the outline sits on the photo's outline: checked by overlaying each on the photo. Cross-fade them directly over the photograph at the same box size. Walls are 2400 x 1600 (generated at 1536 x 1024 and enlarged).

Rejected: round 1 sketches (too polished, read as a 3D render with a fade on the right), wall-c round 1 (a cut-off table lamp, stock-like), wall-b round 1 (flat, no light on the centre).

## Final prompts

### Sketch, round 2, dark ground (files a and c)

```
Use your image generation tool to make ONE image. Do not write code, do not edit files other than saving the image.

Reference: the attached photograph is "Creation Unfolding", a layered laser-cut wooden mandala wall piece, photographed straight on.

Make a graphite pencil drawing of EXACTLY this piece, as the artist's own preparatory sketch before it was cut. Same outer outline (the sixteen pointed petals with their rounded shoulders), same proportions, same eightfold symmetry, same nested chevron and arch layers, seen straight on, in the same position and size within the frame as the photograph, so it can cross-fade into the photograph. Landscape, same aspect ratio as the photograph (about 1.35:1).

Hand-drawn feel, like a page from a master craftsman's sketchbook, NOT a polished rendering: line-led drawing, every edge drawn as visible individual pencil strokes with slight natural wobble, overshoot at the corners where lines cross, a few lines restated two or three times, cross-hatching (not smooth airbrush gradients) for the shadows between layers, a few faint erased ghost lines and a light graphite smudge. Visible construction underneath: faint centre axes, diagonals, compass arcs and two or three faint guide circles, a tiny compass pin mark at the centre. PARTLY UNFINISHED in a natural way: the centre star and the inner ring are fully worked with dense hatching; the middle ring is drawn in clean line with only light hatching; the outer petals are only lightly blocked in, outline and construction lines, mostly unshaded, and on the lower-right quarter the outer petals are barely started. Keep the outer silhouette complete enough that the full shape of the piece is readable. It must look like real pencil on paper made by a human hand, not a photo filter, not edge detection, not a 3D render.

Medium: pale warm graphite / silverpoint-like light lines on a very dark warm ground (solid colour #14100c, like a dark toned paper), so the drawing glows softly on a dark website. Ground must be flat, even and plain at the edges.

No text, no signature, no hands, no pencils, no ruler, no extra objects, no border, no frame, no shadow of the paper. Do not stretch or distort the piece.

```

### Sketch, round 2, cream paper (file b)

Same as above, with the medium line replaced by: "dark graphite pencil (2H to 4B) on warm cream drawing paper with a subtle paper tooth. The paper fills the whole image, flat and evenly lit, no paper edges visible."

### Wall a

```
Use your image generation tool to make ONE photographic image. Do not write code.

An EMPTY interior wall, photographed perfectly straight on (camera square to the wall, no perspective tilt, verticals vertical), landscape 3:2. Nothing hangs on the wall: clear open space in the centre for an artwork about 70 cm wide, the wall area around the centre calm and uncluttered. A dark, warm, hand-plastered gallery wall (tadelakt or lime plaster, deep umber and charcoal, trowel marks visible). One soft warm spotlight from above pools in the middle of the wall where the art will go, fading gently to near-darkness at the edges. A hint of a dark polished concrete floor at the very bottom edge. Real architectural photography for a premium art gallery or a collector's home: natural imperfections, real light falloff, subtle grain, believable materials. No people, no text, no logos, no furniture in the centre, no plants in front of the centre, no artwork, no frames, no hooks. Nothing that looks like stock photography or AI rendering: avoid glossy perfection, symmetrical props and over-saturated colour.

```

### Wall b

```
Use your image generation tool to make ONE photographic image. Do not write code.

An EMPTY interior wall, photographed perfectly straight on (camera square to the wall, no perspective tilt, verticals vertical), landscape 3:2. Nothing hangs on the wall: clear open space in the centre for an artwork about 70 cm wide, the wall area around the centre calm and uncluttered. A dark timber wall (vertical dark-stained teak or ironwood boards) or dark volcanic stone, in a calm tropical evening interior in Bali. One warm, soft, low spotlight from above pools on the centre of the boards where the art will hang, with natural light falloff to darker wood at the sides, a sliver of dusky blue evening sky and a few palm silhouettes visible at the far left edge through an open side, the centre of the wall calm and dark warm. Real architectural photography for a premium art gallery or a collector's home: natural imperfections, real light falloff, subtle grain, believable materials. No people, no text, no logos, no furniture in the centre, no plants in front of the centre, no artwork, no frames, no hooks. Nothing that looks like stock photography or AI rendering: avoid glossy perfection, symmetrical props and over-saturated colour.

```

### Wall c

```
Use your image generation tool to make ONE photographic image. Do not write code.

An EMPTY interior wall, photographed perfectly straight on (camera square to the wall, no perspective tilt, verticals vertical), landscape 3:2. Nothing hangs on the wall: clear open space in the centre for an artwork about 70 cm wide. A wall of dark warm rammed earth with fine horizontal strata in umber, ochre and charcoal, in a quiet collector's home at dusk. A single narrow beam of warm late light falls softly across the centre of the wall from a high slot window out of frame, leaving the edges in deep warm shadow. A low dark stone plinth or bench runs along the very bottom edge only. Real architectural photography (shot on a medium-format camera, natural light), natural imperfections, real light falloff, subtle grain. No people, no text, no logos, no lamps, no furniture in the centre, no plants, no artwork, no frames, no hooks. Nothing that looks like stock photography or AI rendering.

```
