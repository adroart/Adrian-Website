---
layer: system
status: living
date: 2026-12-16
owner: Adrian
sites: both
supersedes: none
superseded_by: none
---

# Two sites and the other repos · one source, no copies

[System](README.md) · [Rulings](../rulings.md)

**The rule: every fact has one home. Everywhere else holds a link to it, never a copy.** (From [todo/plans/taxonomy/taxonomy.md](../../todo/plans/taxonomy/taxonomy.md), approved by Adrian 16 December 2026, H8.)

> "The oracle and the relationships among the 64 belong here. The Adrian Rasmussen site owns sales and the artwork registry across all series. The Atlas connects those experiences."

Source: Mandala Codes `PRODUCT.md`.

| Thing | Its one home | Everyone else |
|---|---|---|
| The Why, the rulings, the grid system, the identities, the voice | Art site, `canon/` | Mandala Codes, i64os, AR Create and the workspace each hold one line pointing at the front door |
| The locked collector wording | Art site, `todo/plans/collector-screen-wording.md` | Never paraphrased anywhere |
| Who owns which piece, plates, codes, what was paid | Art site, the registry database | Mandala Codes reads the public feed. It never writes (G28) |
| The catalogue of works, prices, stock | Art site, `data/` | Mandala Codes links to the exact work |
| The 64 cards, their names and prose | Mandala Codes, `oracle/cards/` | The art site reads the card name. It never keeps the prose |
| How a card is written | Mandala Codes, `oracle/GUIDELINE.md` | Linked |
| The join between the 64 cards and the catalogue | Mandala Codes, `docs/card-link-contract.md` | The art site is its second input |
| Words guests leave for a piece | Art site, the piece's fire (`functions/api/_lib/pieceWall.js`) | Mandala Codes keeps its own intention wall for the same works; the art site reads those words live and never copies them ([journeys.md](../journeys.md) J16) |
| Commission requests | Art site, the two doors (R3) | The "Make yours" door on Mandala Codes is retired (R8) |
| How Adrian sounds (cadence, positions) | i64os, `substrate/directions/voice-profile.md` and `body-of-work.md` | [voice.md](voice.md) links up to them and holds only his rulings |
| How things should look to him | i64os, `substrate/directions/visual-taste.md` | Linked |
| The art voice note for publishing | AR Create, `editorial/brands/art.md` | Keeps its own shape for that app, and cites [voice.md](voice.md) for rulings |
| The workspace routing table and to do rules | The coding-workspace repo | Linked |

Links between repos are written as full GitHub addresses, never as `../` paths.
