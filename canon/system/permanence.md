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

The first two are in one Cloudflare account. Only the ledger and the list survive losing it. Once the daily safe copies are switched on, all of it leaves every night, as described below.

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
| Nothing left Cloudflare on its own | A nightly job on GitHub ([safe-copies.yml](../../.github/workflows/safe-copies.yml)) puts everything in Adrian's Google Drive and a private GitHub repository. It writes to him when a part fails, and the website writes to him when the job goes silent for three days |
| The encrypted copy left things out | The whole copy ([utils/wholeCopy.ts](../../utils/wholeCopy.ts)) takes every table there is, and names the few it leaves out with the reason. `tests/whole-copy.test.ts` fails when a new table is forgotten. The private files travel locked beside it |
| A non-technical person could not put a site back | The copy is a plain folder. It holds a page to start from, the works, the writings, the records, and a **site** folder any host can show, engraved codes included. The guide: [if-cloudflare-disappears.md](../../docs/if-cloudflare-disappears.md) |

Tried on 23 December 2026 with practice pieces: a copy was taken, the site thrown away, and the site brought back from the copy without Cloudflare ([scripts/copies/rehearse.mjs](../../scripts/copies/rehearse.mjs)). Not tried with the real registry, the real Drive or a real outside host.

**Until the copies are switched on ([how](../../docs/safe-copies-setup.md)) and one bring-back has worked with the real data, do not tell anyone the project survives without Cloudflare.**

Two repositories, never one. The whole copy stays private for good. Adrian may want to share the GitHub copy one day, so the readable part can go to a second repository that never holds anything locked, the ledger included.

What stays out of any copy's reach: the domain, which must be paid for and in reach of the family, and the six words on paper. A copy nobody can open is no copy.

When something new is stored:
- A new table is copied by itself. To leave one out, name it in `LEFT_OUT` with the reason.
- A new file store must be added to `COPIED_BUCKETS` in [safeCopies.js](../../functions/api/_lib/safeCopies.js).

## The part that is handed on
Adrian, 23 December 2026: "Part of this process is being able to hand them and pass them" (H18). So the private part can open, but not all of it, and not for one person alone.

| | The whole copy | The handover file |
|---|---|---|
| Holds | Everything | Accounts, pieces, who keeps each one, their history, what each keeper chose to show. The list, with a reason for all that stays behind: [utils/handover.ts](../../utils/handover.ts) |
| Opens with | The envelope and six words | Some of the cards together, three of five unless he chooses otherwise |
| Is for | Adrian, and whoever settles his affairs | Whoever carries the work on |

- Cards are made and printed at `/admin/succession`. The words are never sent anywhere.
- The nightly job adds the file under `handover/` once cards exist. It goes only to the private places, never to the shareable one.
- The page `open-with-cards.html` opens it with no internet. It can also make new cards and lock the file again for the next people, so no company and no website is needed to hand it on.
- New cards do not undo old ones. Old cards still open the files of their own time.
- The words follow SLIP-39, a published standard, and each card says in print how the key is made. Tried both ways against the standard's own program.
- What keepers wrote and their photographs stay behind. They have not been asked whether that may be handed on.
- A new table stays out until someone decides. `tests/handover.test.ts` fails until they do.

Tried with practice pieces on 23 December 2026: from the file and three cards alone, a site came back, a keeper signed in with their old password and passed a piece to someone new, and the history still verified. **No cards exist, and it has never been tried with the real registry.**

## Seven generations
Adrian, 23 December 2026: "for it to survive it has to have at least seven generations in the plan built in" (H18). That is about 175 to 200 years. Ask this of anything new that the work will depend on:

1. Who holds it, and how do they choose the next?
2. What happens when a whole generation drops it?
3. How does someone pick it up again who never met any of us?

Companies, web addresses, file types and today's locks are bridges. They serve the first generation or two, and nothing may depend on one of them alone. What can last the whole way is the wood, words anyone can read, paper, many copies, and people who hand it on. The full plan is Adrian's to decide: "How the work outlives us", his private doc.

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
