---
layer: plan
status: living
date: 2026-12-16
owner: Adrian
sites: art
supersedes: none
superseded_by: none
---

# The Atlas, woven through the whole site

[Framework](README.md) · [Pages](spaces.md) · [Features](features.md) · [Structure](structure.md) · [Creation list](creation-list.md) · [Picks](../design/picks.md)

Written 16 December 2026 for Adrian, by Fable as design lead. A proposal until Adrian says yes.

His direction, in his words: "Also connecting to the grid and the mandala code, knowing how to design this and integrate this because this is a huge portion of my work. It shouldn't feel like a separate section. It should feel like this is the atlas is where they can find all of my work and discover. They feel that everything it is I do is connected to this much larger art project of leaving their intention, sharing their love into the artwork."

## The design in five lines

1. **The Atlas is the collection.** "All works" and the globe become one place with one switch of three words: WANDER · SEE ALL · GLOBE. The menu word is Atlas.
2. **Every work is a light.** The globe shows every work Adrian has released, not only the placed ones: placed works sit on the surface at their city, all the others turn slowly in a ring around it.
3. **Every work is joined by grid lines** (replaces the thread, 16 December 2026). Brass great circles join every light on the globe into one web; the page's own work is brighter. No line runs from a work to the globe.
4. **Every piece page ends "In the Atlas".** The globe foot of a piece page grows into a short layer: where this piece lives, what it belongs to, its kin, and its companion in the Mandala Codes.
5. **Nothing private moves.** The site shows only what a caretaker chose to place, at city level. No names, no prices paid, no addresses. The collector pages and their locked wording are not touched.

## What the Atlas is

Two things that are really one.

**The place to find the work.** Every piece Adrian has made is in it. A visitor can wander it, scan it as a grid, or see it on the globe. This is what "All works" was.

**The larger project.** Every piece released into the world belongs to one living artwork, which has a proper name in the locked collector wording: The Resonant Grid. A person who lives with a piece is its caretaker. A caretaker can place the piece on the globe, and can put their intention and their love into it. The record of that travels with the piece. This is what "the Atlas" was.

The framework until today kept these apart: Works as one menu word, Atlas as another, with a globe at the foot of each page as the only link. That is exactly the separate section Adrian does not want. The change is to stop treating the globe as a destination and treat it as the shape of the catalogue.

Three names, used the same way everywhere on the public site:

| Name | What it means | Where the words come from |
|---|---|---|
| The Atlas | The place on this site where all the work is found, and the globe that shows it | This framework |
| The Resonant Grid | The living artwork that every released piece belongs to | Locked, `todo/plans/collector-screen-wording.md`. Used as a proper name, never explained in new words |
| Mandala Codes | The companion project at mandalacodes.com, built on the same 64 Universal Language pieces | `CLAUDE.md` |

"Caretaker" is the only word for the person who lives with a piece. Not owner, holder, keeper or collector in any sentence a visitor reads.

## The recommendation, concretely

### 1 · One place, three views

`/creations` and `/atlas` are one page in two addresses. Both carry the same heading, THE ATLAS, the same one line count, and the same switch.

| Switch word | Address | What it is |
|---|---|---|
| WANDER | `/creations?view=wander` | The floating canvas, hung with museum spacing |
| SEE ALL | `/creations?view=all` | The grid, with filters and Available |
| GLOBE | `/atlas` | The globe and the list beside it |

No address moves. `/creations?view=globe` is read as `/atlas`. The browser title of `/creations` stays "All works" so search results still say what the page holds.

The passage between views is the point of the design. Going from Wander to Globe, each work shrinks to a point of light and travels to its place: to a city on the surface if its caretaker placed it, to the studio ember if it is counted at the studio, and into the ring if neither is public. Going back, the lights open into the works again. A visitor sees in one movement that the catalogue and the globe are the same things.

### 2 · The globe holds every work

Today's globe shows only placed works, so with few public placements it looks empty and the catalogue is somewhere else. `/api/atlas` already returns a light for every work in the catalogue, with a city only where a caretaker gave one. The globe should show what the data already says.

| Kind of light | Where it sits | What it means | Label in the list |
|---|---|---|---|
| Placed | On the surface, at a city | A caretaker chose to place this work on the grid | PLACED · [N] WORKS IN [M] CITIES |
| Venue | On the surface, at a city | A work Adrian placed in a public venue and is free to name (C33) | IN PUBLIC PLACES |
| Studio | One ember at Bali | The studio. Works counted there in the stock record are listed under it | STUDIO |
| Work | In a slow ring around the globe | Every other work. It exists, and nothing public says where | ALL WORKS · [N] |

Rules that keep this honest:

- A ring light claims only that the work exists. It says nothing about whether it sold, to whom, or where it is.
- A light never means for sale. Available originals stay a separate, plainly headed list.
- The sentence under the heading counts pieces, never people. The locked wording says never to claim a crowd, and this follows it.
- Tap any light, on the surface or in the ring, and the sheet rises with the photograph, title, series and "Open this piece". For a placed light the sheet adds the city. It never adds a name.

For people who do not want a globe, the list beside it is the whole catalogue grouped the same four ways. On a weak phone the list is the page and the globe is a still.

### 3 · The thread (superseded 16 December 2026)

**Superseded.** Adrian found the line from a work to the small globe strange. There is no thread. Instead every globe draws thin brass grid lines joining all the works' lights into one web, and the page's own work has the brighter light and lines. See decisions.md, 2026-12-16, and `components/v2/foundation/globe/`.

One brass hairline, 1 px, the accent colour. It is the only new piece of furniture in this whole proposal.

- **On a computer.** The line starts under the work a page is about, runs down the left gutter beside the content, and at the foot curves into the small globe and stops on that work's light. On a page about no single work (the Journal, Adrian, Commission) it starts at the top bar and ends at the studio ember, because everything begins there.
- **On a phone.** There is no gutter, so the line is drawn only in the foot: from the top edge of the foot to the light. Higher up, one small data line under the work does the same job in words and jumps to the foot: IN THE ATLAS · STUDIO, BALI, or IN THE ATLAS · PLACED IN 3 CITIES. Text, not an icon.
- **Where the line ends.** At a city if this work has a public placement. At the studio ember if the stock record counts it at the studio. At its place in the ring otherwise. With several placements the line fans into one hair per city.
- **Reduced motion.** The line is simply there. It never draws itself.
- **Cost.** Inline SVG and CSS. No 3D, no library. The foot stays a still picture of the globe with points drawn over it.

The thread is why the Atlas stops feeling like a section. A visitor never has to go to the Atlas. Every page is already tied to it.

### 4 · "In the Atlas" on every piece page

Adrian picked three layers for the piece page: the work, the story, the details. That stays. What changes is the foot. On a piece page the globe foot grows into a short fourth band, headed IN THE ATLAS, reachable at `#atlas`. It has up to five parts and each one is absent when it has nothing true to say.

1. **Its light.** The small globe turned to this work, with the thread landing on it.
2. **Where it lives.** One sentence, read from records and never typed by hand:
   - from the stock record: this original is at the studio in Bali
   - from `/api/atlas`: how many of this design have been placed, and the cities
   - from Adrian's venue list: the venue and city where one hangs in public
   With none of the three, the sentence is absent. Final wording of these forms is Adrian's to approve (C39).
3. **What it belongs to.** The line from the master wording record that was set aside for reuse on a piece page, quoted exactly and only with Adrian's yes (C38): "Part of the Resonant Grid: every piece Adrian has released into the world belongs to one living artwork. Each piece is a light. Each caretaker feeds it." Under it, when this original has a permanent record, the existing quiet link "This original carries a living record" to `/works/:id`. Anything a caretaker chose to share is read there, on the record, in the record's own locked design. It is not copied onto this page.
4. **Its kin.** The family row moves here from the details layer: three works from the same series, the series page, and for a Universal Language piece its two neighbours by number. For a work with a shared series story, the story is named again here.
5. **Its companion.** For each of the 64 Universal Language pieces: one line naming Mandala Codes and one link out, showing the domain so the visitor knows they are leaving. Proposed form, for Adrian to approve (C39): "Universal Language 48 has a companion card in the Mandala Codes deck" and "Open it at mandalacodes.com". For other works the part is absent unless Adrian pairs them (C40).

Last, for someone who already lives with one: the line already in the framework, "Do you live with one of these?", to the collector way in.

What this band never does: it never invites a visitor to leave an intention. That belongs to caretakers, inside the ritual, in its own words. The public page shows that it happens. It does not offer it.

### 5 · How every page connects

| Page | What ties it to the Atlas |
|---|---|
| Opening | The work forms, then the thread draws from it to a small globe at the lower right, beside the third route "Explore the Atlas". The first screen already says: this piece is one light among many. One count line in data type: [N] WORKS · PLACED IN [M] CITIES, with the second half absent until a placement is public |
| The Atlas (All works) | It is the Atlas. Three views. See all gains one filter word, PLACED, shown only when at least one public placement exists, and a sort by series, year or place |
| Series pages | Each series page opens its own slice of the globe: `/atlas?series=mandala`. On Universal Language, a row of the 64 numbers where each is a link to its piece, and one line and link for the Mandala Codes |
| The piece page | The thread, and the In the Atlas band |
| Spaces · the halls | A work that comes forward in a hall shows its Atlas data line, same words as on its piece page. Leaving a hall, the foot shows the lights of the works in that hall |
| Spaces · In your room | The foot shows this work's light. No new sentence here: a visitor imagining a wall is not yet a caretaker, and the site does not sell the grid |
| Spaces · Built spaces | Each documented space is a venue light. The page opens from its light and the light opens the page |
| Studio · Coming into form | The five stages end at Lit. The thread then leaves the bench frame and ends at the studio ember: this is where every light starts. One link: "Where the works are now" to the globe |
| Studio · Journal | An entry about a work carries that work's thread. Entries about the larger project are gathered at `/writings?about=atlas`, shown only when one exists |
| Studio · Adrian | The small globe already planned here becomes the same foot globe with the studio ember, and one link to the globe |
| Commission | A commissioned piece is born into the Atlas. One sentence on each door page says so, in Adrian's words (C39), placed after the five word path. A built space made for a host becomes a venue light only with the host's yes |
| Ask about this original | The sent summary includes the Atlas data line the visitor saw. Nothing else |
| The globe foot | Stays on every public page. It now receives the thread, and on a page about a work it is turned to that work |
| Collector pages | Unchanged in every word and pixel. The ritual's globe and this globe read the same data. No thread, menu or foot from version 2 appears inside them |

### 6 · The grid and the Mandala Codes on this site

The rule in `CLAUDE.md` holds without exception: the word for a divination deck never appears on the art series pages, and that framing lives at mandalacodes.com. The woven design needs no exception, because it links by name and number.

- **Say** "Mandala Codes", "the companion deck", "its companion card", "mandalacodes.com". **Never say** the banned word on any version 2 page. The small directory at `/oracle` and the old redirects are the only places it exists, and neither is edited.
- **Universal Language pages** keep their meta descriptions mentioning the companion deck at mandalacodes.com, as the SEO rule already asks.
- **Links out** go to the matching card by number, through the helper that already exists in `utils/universalLanguage.ts` (`https://mandalacodes.com/universal-language/<number>`). That address does not contain the banned word. The banned words test reads visible text, alt text, titles, descriptions and link targets on these pages.
- **The Resonant Grid** is named as a proper name on the Atlas page and in the In the Atlas band, in the locked sentences only. No new sentence in this framework explains it. Where an explanation is wanted, it is the settled pillar paragraph from the master record, used whole and only with Adrian's yes (C38), or new words Adrian speaks himself.
- **One account.** The master record says the same account opens this site and the Mandala Codes. Nothing in version 2 adds a second sign in or a new account prompt.
- **On the globe page**, below the globe and the list, one short section headed THE LARGER PROJECT with three parts: what the Atlas is, the Resonant Grid, the Mandala Codes with its link out. All three are Adrian's words (C38). Until he gives them the section is absent, on the public site, and a placeholder on the preview.

### 7 · Menu and addresses

The menu goes from five words to four, with Commission still set apart.

```
Before   Works · Spaces · Atlas · Studio            Commission
After    Atlas · Spaces · Studio                    Commission
```

Atlas opens three words beneath it, the way Studio does: **All works · The globe · Mandala Codes**. "All works" stays in plain sight in the menu, so a buyer who has never heard the word Atlas still finds the grid in one tap. "Mandala Codes" is a link out and shows its domain. On a phone the text Menu lists the same words.

If Adrian would rather keep "Works" as the menu word, nothing else in this file changes: the page, the switch, the globe, the thread and the band are the same. Only the label differs. The recommendation is Atlas, because it is his word for where the work is found.

Site map diff. Nothing is removed and no address moves.

```diff
- WORKS
- /creations                                  All works
-     ?view=wander                              Wander
-     ?view=all                                 See all
+ ATLAS
+ /creations                                  The Atlas (browser title stays "All works")
+     ?view=wander                              Wander
+     ?view=all                                 See all (gains the filter PLACED and a sort by place)
+     ?view=globe                               Read as /atlas
      /creations/multidimensional-art           Series index
          /universal-language ...               (unchanged)
      /creations/:slug                          The piece page
+         #atlas                                  In the Atlas, the foot of every piece page
- ATLAS
- /atlas                                      The globe itself, and the list beside it
+ /atlas                                      The Atlas, Globe view. Every work is a light
+     ?work=UL-102                              Opens turned to one work, its sheet raised
+     ?series=mandala                           One series lit, the rest dimmed
+     ?city=<id>                                One city, from the curated list only
+ /writings?about=atlas                       Journal entries about the larger project (when one exists)
  SPACES, STUDIO, COMMISSION, collector and small pages: unchanged
```

`?city` accepts only ids from the curated city list that the API already returns under `facets.places`. Anything else is ignored.

## Public and private

This is the part that must not be wrong. The site reads one public feed, `/api/atlas`, and never the registry tables.

| Shown on the public site | Source | Condition |
|---|---|---|
| A work's title, series, year, photograph | The catalogue | Always |
| That a work exists as a light in the ring | `/api/atlas` `lights` | Always. It says nothing about any person |
| A city, at city level, on the curated list | `/api/atlas` | Only where the caretaker turned placement on for that piece. Off by default. The API already checks that the piece is claimed, not released, and the caretaker is an adult |
| A count of placed works and cities | The same rows | Only counted from rows that passed that condition |
| A public venue and its city | `data/v2/globe/venues.ts` | Only works Adrian placed himself and is free to name (C33) |
| "At the studio in Bali" | The stock record | Only for a counted original |
| That an original carries a living record, with a link | The registry's public record page | Only where the record page is itself public |

| Never on a public page, in a log, or in a URL | |
|---|---|
| Who a caretaker is: name, face, email, account | Even where a caretaker chose to share a name on their own record, version 2 pages do not read or show it. The feed's `placedBy` field is not read by `useAtlasField` and a test keeps it that way. Identity and city never meet on one surface without a separate opt in, as the collector journey rules say |
| What anyone paid | Never. Published prices of available originals are a different thing and stay |
| Addresses, streets, exact coordinates | Never. A city label and the city's own centre point only |
| Birth details, charts, the private record, anything by or about a child | Never |
| Ownership codes, tokens, transfer history with names | Never |
| What a caretaker wrote | Read only on the record page, under the record's own switches. Never copied onto a sales page, the globe sheet or the foot |
| What a visitor asked in an inquiry | Never |

Three working rules follow.

- **Placement is opt in and can be undone.** The feed is not cached, so a caretaker who turns placement off loses the light at the next page load. The foot's still picture is the bare globe only. Lights are always drawn live over it and are never baked into an image or a prerendered page.
- **Small numbers.** One placed work in one city is exactly what the caretaker agreed to show, and nothing more is joined to it. A work is never shown with both a city and a date of sale, a size or an edition number that could point at one household.
- **Previews.** The preview reads the production feed read only, or fixtures. It never writes.

## What has to be built · Phase 2

Each step is its own change and merges when its tests pass. Steps 1 to 5 need no 3D and no new content, so they can start now.

| Step | What | Where | Test that guards it |
|---|---|---|---|
| AW1 | Menu becomes Atlas (All works · The globe · Mandala Codes) · Spaces · Studio, Commission apart. The switch gains GLOBE. `/creations?view=globe` is read as `/atlas`. Heading THE ATLAS on both | `foundation/V2Layout.tsx`, `collection/CollectionPage.tsx`, `atlas/AtlasPage.tsx` | Menu words, the three addresses, no old address broken |
| AW2 | One selector, `whereItLives(workId)`, that joins the stock record, the public feed and the venue list into one of the four kinds of light and one sentence. `useAtlasField` returns every light, not only placed ones | `foundation/useAtlasField.ts`, new `atlas/whereItLives.ts` | Fixtures for each kind. `placedBy` never read. No sentence without a record behind it |
| AW3 | The In the Atlas band on the piece page, with the still globe. The family row and the living record link move into it | new `piece/InTheAtlas.tsx`, `piece/DetailsLayer.tsx` | Each part absent without data. Banned words on its visible text |
| AW4 | The thread: the gutter line on a computer, the data line and foot line on a phone | new `foundation/Thread.tsx`, `foundation/GlobeFoot` | Present on every public page, absent on every collector page, still under reduced motion |
| AW5 | The Mandala Codes pairing: the link from a Universal Language piece to its card, using the existing helper in `utils/universalLanguage.ts`, plus an empty list for any other pairings Adrian names (C40) | new `data/v2/mandalaCodes.ts` | 64 links, each to its own number, the banned word in no visible string or link target |
| AW6 | The globe page joined with the collector field page so there is one Atlas. `?work`, `?series`, `?city`. The four way list. THE LARGER PROJECT section, absent until C38 | `atlas/AtlasPage.tsx`, `components/AtlasPage.tsx`, the `livingLegacy` route priority in `App.tsx` | One page answers `/atlas` under both flags. Unknown `?city` ignored |
| AW7 | The live globe with the ring, on the 3D runtime (this is step 5 of the existing Phase 2 order, with the ring added) | `atlas/GlobeScene.tsx` | Frame rate and weight report. Falls back to the still and the list |
| AW8 | The passage between Wander and Globe: works become lights and back | `foundation/Passage`, `collection/WanderCanvas.tsx` | Reduced motion gets a fade. Back returns to the same place |
| AW9 | The remaining ties: series slices, halls, Built spaces, Coming into form, Journal filter, the two commission sentences | the page of each | Content first: nothing renders without its record or its approved sentence |
| AW10 | Prerendered heads, sitemap and share images for `/atlas` and its series slices, at launch | the prerender step | The SEO rules in `CLAUDE.md` |

Where this sits in the existing order in [structure.md](structure.md): AW1 to AW5 come first, straight after the label pass, because they need nothing from Adrian. AW6 and AW7 are the existing step 5. AW8 follows the Wander step. AW9 follows each page it touches.

## What this needs from Adrian

Three small things, added to the end of the [creation list](creation-list.md) as C38 to C40 (C41 and C42 belong to the other picks of the same day).

- **C38 · The Atlas in your words.** Either a yes to reuse two passages from the collector wording on public pages (the "Part of the Resonant Grid" line, and the pillar paragraph), or three short passages spoken as a voice note: what the Atlas is, what the Resonant Grid is, what the Mandala Codes are.
- **C39 · A few short lines to approve.** The forms of the "where it lives" sentence, and one sentence for each commission door about a piece being born into the Atlas.
- **C40 · Mandala Codes pairings.** The 64 Universal Language pieces already pair with their cards by number in the code. Say whether any work outside the 64 should carry a Mandala Codes link.

## Open questions for Adrian

1. Menu word: Atlas (recommended) or keep Works?
2. The ring of every work around the globe: yes, or only placed works on the globe as now?
3. May the "Part of the Resonant Grid" line and the pillar paragraph be used on public pages exactly as written?
