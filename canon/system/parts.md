---
layer: system
status: living
date: 2026-12-23
owner: Adrian
sites: both
supersedes: none
superseded_by: none
---

# The parts, and what each one relies on

[Start here](../README.md) · [System](README.md) · [Identities](identities.md) · [Permanence](permanence.md)

One row for each part of the living artwork. Before you change a part, look at what relies on it: `node tools/connections/check.mjs --on art:part:piece`. How the names work, here and in the other projects, is in [tools/connections/README.md](../../tools/connections/README.md).

A name never changes once another row uses it. The files behind it can move: change the address in "Its home" and nothing else.

| Part | What it is | Relies on | Its home |
|---|---|---|---|
| work | An artwork in the catalogue. One design, however many pieces are made of it. Its pictures, price and story hang here. A work Adrian adds in Studio (`/admin/new-work`) joins the same list. The story he gives it there (`/admin/piece-story`) is kept beside it | nothing | `data/mockData.ts`, `utils/addedWorks.ts`, `utils/pieceStories.ts` |
| piece | One physical object, with its permanent public code. The registry is its record | `art:part:work` `art:ruling:G28` `art:ruling:P10` | `functions/api/_lib/artworkRegistration.js` |
| ledger | The open record of every piece, as one plain text file: written in, first keeper, passed on. Never a name, a secret code or a price | `art:part:piece` `art:ruling:H30` `art:ruling:H18` | `utils/openLedger.ts` |
| plate | The engraved plate on a piece. Its `/qr/` address opens the piece's page | `art:part:piece` `art:ruling:P10` | `functions/qr/[number].js` |
| gateway | The code engraved in wood beside a piece. It holds only a short address, `/Q/` and four characters, which never changes. The directory decides where it leads | `art:part:piece` `art:part:hearth` `art:ruling:D18` `art:ruling:D19` | `functions/Q/[code].js` |
| hearth | Where a guest who scanned leaves words in a piece's fire. The words stay with the piece through every home | `art:part:piece` `art:part:keeper` `art:ruling:G58` `art:ruling:G59` `art:ruling:G67` `art:ruling:G89` | `functions/api/_lib/pieceWall.js`, `components/v2/wall/GuestBook.tsx`, `components/v2/piece/WordsSide.tsx` |
| account | A person signed in, the same on both sites. It never means they hold a piece | `art:ruling:G27` | `functions/api/_lib/auth.js` |
| keeper | The person who holds a piece, joined to it by claiming or by a passing | `art:part:piece` `art:part:account` `art:ruling:G64` `art:ruling:G11` | `functions/api/_lib/keeperClaim.js` |
| dream | What a keeper places in their piece, once a year | `art:part:piece` `art:part:keeper` `art:ruling:W6` `art:ruling:G17` | `functions/api/_lib/collectorDreams.js` |
| garden | The questions a keeper answers in their piece, and who may see each answer | `art:part:piece` `art:part:keeper` `art:ruling:G55` `art:ruling:G17` | `functions/api/_lib/collectorGarden.js` |
| light | A piece on the globe: its size is the piece, its glow is how much it is fed | `art:part:piece` `art:part:dream` `art:part:garden` `art:part:hearth` `art:ruling:G1` `art:ruling:G2` `art:ruling:A1` | `utils/resonantGrid.ts` |
| atlas | The shared globe and the wall of dreams, where every light meets. The public feed both sites read | `art:part:light` `art:part:dream` `art:ruling:G32` `art:ruling:G28` | `functions/api/atlas.js` |
| card-link | The way from one of the 64 to its card, and back | `art:part:work` `mandala:card-links` | `utils/universalLanguage.ts` |
