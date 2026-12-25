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

[Start here](../README.md) · [Rulings](../rulings.md) (D18, D19, H17, H18) · [System](README.md)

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

The first two are in one Cloudflare account. Only the ledger and the list survive losing it. Once the ledger file and the safe copies are switched on, all of it leaves by itself, as described below.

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

Three gaps were found on 23 December 2026. All three are built. **None is switched on.**

| The gap | What closes it |
|---|---|
| Nothing left Cloudflare on its own | A job on GitHub ([safe-copies.yml](../../.github/workflows/safe-copies.yml)) looks once a day and, when something changed, puts it in Adrian's Google Drive and a private GitHub repository. It writes to him when a part fails, and the website writes to him when the job goes silent for three days |
| The encrypted copy left things out | The whole copy ([utils/wholeCopy.ts](../../utils/wholeCopy.ts)) takes every table there is, and names the few it leaves out with the reason. `tests/whole-copy.test.ts` fails when a new table is forgotten. The private files travel locked beside it |
| A non-technical person could not put a site back | The copy is a plain folder. It holds a page to start from, the works, the writings, the records, and a **site** folder any host can show, engraved codes included. The guide: [if-cloudflare-disappears.md](../../docs/if-cloudflare-disappears.md) |

Tried on 23 December 2026 with practice pieces: a copy was taken, the site thrown away, and the site brought back from the copy without Cloudflare ([scripts/copies/rehearse.mjs](../../scripts/copies/rehearse.mjs)). Not tried with the real registry, the real Drive or a real outside host.

**Until the copies are switched on ([how](../../docs/safe-copies-setup.md)) and one bring-back has worked with the real data, do not tell anyone the project survives without Cloudflare.**

Two repositories, never one. The whole copy stays private for good. Adrian may want to share the GitHub copy one day, so his own work, with [the open ledger](#the-open-ledger), can go to a second repository. It never holds anything locked, private words, names or towns.

**Words people share live forever, so they go in it too (G80).** Adrian, 24 December 2026: "If someone posts something that should live forever. End of story." They are in `the-words.html`, beside `ledger.txt` and never inside it, by piece and without names: dreams, shared notes, garden answers that shine, and words left at a fire or a wall, Mandala Codes included ([wordsPage](../../scripts/copies/plain-folder.mjs)). It is made only once people are told, before they share, that it is for good, and holds only what was shared from then on. Built, not switched on. Until this answer this page said the opposite: nothing people chose to show went into a copy that could be shared.

What stays out of any copy's reach: the domain, which must be paid for and in reach of the family, and the six words on paper. A copy nobody can open is no copy.

When something new is stored:
- A new table is copied by itself. To leave one out, name it in `LEFT_OUT` with the reason.
- A new file store must be added to `COPIED_BUCKETS` in [safeCopies.js](../../functions/api/_lib/safeCopies.js).

## The open ledger
**One plain file, not in Cloudflare (H30).** Adrian, 23 December 2026: "the thing probably shouldn't be saved in a Cloudflare database because then it's reliant on Cloudflare, there's no way to have it be low-tech." So the ledger is `ledger.txt`, plain text in a GitHub repository of its own, one line for each thing that happened. The website's database decides who may pass a piece on, and writes the line the moment it says yes ([plainLedger.js](../../functions/api/_lib/plainLedger.js)). Built and tried with practice pieces, not switched on: it needs the repository and its key ([how](../../docs/safe-copies-setup.md#the-ledger-file), [design](../../todo/plans/plain-ledger.md)).

Adrian, 23 December 2026, on printed cards that would open a locked file: "It's too much security. I think AI will be able to crack this before this happens. This is an art project. That allows a ledger to live." The cards are gone (they were built the same day and never used). Nothing that must last is behind a lock.

`the-ledger.html` is that file as a page. Anyone can open it without internet, read it, add a line, save it and give it to the next person. It is made from `ledger.txt` ([utils/openLedger.ts](../../utils/openLedger.ts), [the page](../../scripts/copies/open-ledger.html)).

| Shows | Leaves out |
|---|---|
| Each registered piece, its number, its code and its engraved code | Keepers' names, email addresses and places |
| The day it was registered, found its first keeper, or passed on | What keepers wrote (what they shared is in `the-words.html`), letters, photographs |
| What people add by hand, with a name only if that person wants it there | Prices, invoices, and every Ownership Code, the sealed ones too |

- **Passing a piece today** is done on the website, as before.
- **Without the website**, whoever has the piece is its keeper. The two people write a line in the ledger. No account, no code to check.
- Anyone can write a line, so it can hold a mistake or a lie. Each line carries a mark made from the line before, so a line changed or removed in one copy shows. The proof is the piece in someone's hands, and the other copies.
- A new kind of record stays out until it is named in `openEntries`. `tests/open-ledger.test.ts` guards what must not show.
- The registry's own `registry-ledger.jsonl` is not the open one: its lines carry each Ownership Code sealed. It stays in the private places.

The locked copy is only for bringing the whole site back, accounts included, and for settling Adrian's affairs. The work does not depend on anyone opening it.

Tried with practice pieces on 23 December 2026: the site deleted, the ledger opened from the disk, a piece passed on, the file saved, and the saved copy opened again with the line in it.

## Seven generations
Adrian, 23 December 2026: "for it to survive it has to have at least seven generations in the plan built in" (H18). That is about 175 to 200 years. Ask of anything new that the work will depend on: who holds it, what happens when a generation drops it, and how someone who never met us picks it up. Companies, web addresses and file types are bridges, and nothing may depend on one of them alone. The plan is Adrian's to decide: "How the work outlives us", his private doc.

## The name
**It is at Cloudflare too.** Looked up in the public registry of .com names on 23 December 2026: adrianrasmussen.com is registered with Cloudflare, paid until 28 January 2027, set to renew by itself on 29 December 2026 (seen in his account the same day). So one company holds both the site and the address in the wood. While it is registered there, it can only use [Cloudflare's own nameservers](https://developers.cloudflare.com/registrar/faq/), so the name cannot point anywhere without a working Cloudflare account.
- If Cloudflare went out of business, ICANN would [hand its names to another registrar](https://icann.org/resources/pages/bulk-transfers-2017-10-06-en) and Adrian would keep the name. That takes time.
- If only his account were locked or lost, nobody would step in. That is the likelier trouble.
- The remedy is to [move the name](https://developers.cloudflare.com/registrar/account-options/transfer-out-from-cloudflare/) to a registrar that does nothing else for the site. It needs Adrian's yes. Renew first, copy every DNS record, then move.

## Before the first piece is engraved
1. Migration 066 is on the live database and this route is on the live site.
2. The page the code leads to is live. `/wall/` exists only once version 2 is.
3. The code is saved on `/qr`, its safety copy succeeded, and the list is downloaded.
4. The engraved test piece opens the right page on a real phone (ruling P10).
