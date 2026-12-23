---
layer: system
status: living
date: 2026-12-23
owner: Adrian
sites: both
supersedes: none
superseded_by: none
---

# Permanence · the codes engraved in wood

[Start here](../README.md) · [Rulings](../rulings.md) (D18, D19) · [System](README.md)

Adrian, 23 December 2026: "once we set up all these QRs and everything else, it can never move to continue to work."

## The promise
The wood holds only `https://adrianrasmussen.com/Q/<four characters>`. That address never changes. Everything behind it may: the site, the pages, the host, the database.

## What never changes
1. The domain adrianrasmussen.com, served over https.
2. The path `/Q/` with a capital Q, then the code. Letters A to Z and digits 2 to 9, without I, O, 0 and 1.
3. A code once used. It can be led somewhere else. It is never deleted and never given to another piece.
4. The older plates: `/qr/<code>` keeps its own rules ([functions/qr/[number].js](../../functions/qr/[number].js)).

`tests/permanence-guard.test.ts` fails when any of these is removed from the code.

## Where the directory is kept
| Copy | Where | When it is written |
|---|---|---|
| The directory | Table `short_links` in the site's database, with every past change in `short_link_changes`. The database itself refuses a delete | On every save |
| Second copy | The private backup bucket: `short-links/current/<code>.json` and `short-links/history/<code>/<time>.json` | On every save. `/Q/` reads it when the database is down or has lost the row |
| The ledger | `registry-ledger.jsonl`, the chained file of the whole registry, now with every engraved code and where it leads. Kept in Adrian's own folders and Google Drive, away from Cloudflare | By hand today, with the download and sync buttons in the admin pages |
| The list | The list downloaded from the private `/qr` page, kept with Adrian's own files, away from Cloudflare | By hand, whenever new codes are engraved |

The first two are in one Cloudflare account. Only the ledger and the list survive losing it.

## When something moves
- **A page moves or goes away.** Lead its codes to the new address on `/qr`, or leave a redirect. Do this before the old page is removed. Guests' walls are `/wall/<code>` and works are `/works/<id>`: those two addresses stay.
- **The site is rebuilt, or version 2 launches.** Carry over `functions/Q/`, the `/Q/*` line in `public/_routes.json` and the directory. The guard test covers the first two.
- **The host changes.** Any host will do if it answers `/Q/<code>` with a redirect to the address in the list. Move the directory first, try every code on the new host, and only then point the domain at it.
- **The database is lost.** The codes keep working from the second copy. Enter them again on `/qr` from the list, using the same codes.

## What no code can promise
- The domain must stay registered and in Adrian's hands. If it lapses, every engraved code dies, and someone else could own where they lead.
- Some host must answer the address. Today that is Cloudflare. It can be another, but someone has to set it up.
- Someone must be able to do both when Adrian cannot: see [the custodian guide](../../docs/registry-custodian-guide.md).

## If Cloudflare disappeared
Adrian, 23 December 2026: "a company could go under and I would lose the whole project. This is why I wanted the digital ledger"; "Also not everyone know how to do the cloud flare."

What exists: one readable page per registered piece, the chained ledger, an encrypted copy of the private registry, and [the guide for whoever takes over](../../docs/registry-custodian-guide.md). The site's code is on GitHub.

What is missing, found 23 December 2026:
1. Nothing leaves Cloudflare on its own. Every outside copy waits for someone to press a button.
2. The encrypted copy leaves out what was added since it was designed: words left at a piece and its fires (063, 064), garden answers (056), the letters and door for past caretakers (057, 059), the counted originals (053), a piece's added media (039), invoices, inquiries, and these codes (066).
3. A non-technical person can read the copies but cannot put a site back up from them.

Until all three are closed, do not tell anyone the project survives without Cloudflare.

## Before the first piece is engraved
1. Migration 066 is on the live database and this route is on the live site.
2. The page the code leads to is live. `/wall/` exists only once version 2 is.
3. The code is saved on `/qr`, its safety copy succeeded, and the list is downloaded.
4. The engraved test piece opens the right page on a real phone (ruling P10).
