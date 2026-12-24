# Handoff: how Adrian's work outlives any company or person

Written 23 December 2026, for another Claude (or person) who has a plan of its own for the same thing. Read this page, compare, and make one plan of the two. It stands alone: you need nothing from the conversation it came from.

This page is a snapshot. Where it and [the rulings](../../canon/rulings.md) differ, the rulings win.

## What Adrian asked for, in his words
- "a company could go under and I would lose the whole project. This is why I wanted the digital ledger"
- "Also not everyone know how to do the cloud flare."
- "for it to survive it has to have at least seven generations in the plan built in"
- "It's too much security. I think AI will be able to crack this before this happens. This is an art project. That allows a ledger to live."
- "the thing probably shouldn't be saved in a Cloudflare database because then it's reliant on Cloudflare, there's no way to have it be low-tech."
- "It doesn't necessarily need nightly copies though"
- On the book: "It should be what all my web pages feed off of."

## The plan
| Part | What it is | Where it lives |
|---|---|---|
| The ledger | What exists: every registered piece, its codes, the day it was registered, found its first keeper, or passed on. One plain text file, one line for each thing that happened, only ever added to | `ledger.txt` in a GitHub repository of its own (not made yet) |
| The book | What it means: his stories, writings and teachings, once. Web pages, videos and posts draw from it. Only text he approved reaches the site | `adroart/artistdreams`, private (called `body-of-work` until 23 December). Kept by the thread "Build my body of work" |
| The website | Where people meet the work. Its database checks who may pass a piece on and keeps what is private, then writes the line in the ledger | This repository |
| The private copy | Accounts, keepers' names, letters, dreams, invoices. Locked, outside Cloudflare, saved only when something changed | Google Drive and a private GitHub repository. Never public |
| The wood | An engraved dandelion code beside each piece. It holds only `https://adrianrasmussen.com/Q/<four characters>`, which never changes | `functions/Q/[code].js`, [permanence](../../canon/system/permanence.md) |

The ledger and the book are joined by the catalogue number, such as `UL-102`. A fact has one home; everything else points to it or is a copy.

**If the website is gone,** whoever has the piece is its keeper. The two people write a line in the ledger. No account and no code to check.

## What is settled
- One ledger and one book. Everything else is a copy (H30).
- The ledger does not rely on Cloudflare's database. It is low-tech (H30). The way it is done, a text file on GitHub that the site writes in, was chosen by Claude. Adrian was shown it and has not objected or formally approved it.
- No nightly copies (H30).
- Seven generations. No will now. No printed cards, shared keys or custodians: they were built and he refused them (H18).
- An engraved code works for good and is never reused (D19). The dandelion is the chosen design (D18).
- The person who holds a piece is its **keeper** (G64).
- Silence never passes a piece. After thirty silent days the case comes to Adrian (G75, 24 December). Who decides when he no longer can is open.
- Mandala Codes reads who holds what from this site. It never writes it (G28).
- Never in the ledger: a keeper's name, address or words, a price, or an Ownership Code, also not a sealed one. Those people were not asked, and a public line cannot be taken back.

## Where it stands
| Part | State |
|---|---|
| Ledger file, and the site writing in it | Built, tried with practice pieces and a pretend GitHub. **Off** |
| Bringing the ledger and codes back from the file alone | Built and tried with practice pieces |
| Private copy | Built and tried with practice pieces. **Off** |
| The book | Exists. The seven writings are the first text set up to come from it |
| Engraved codes | Design chosen. Waiting for Adrian's test burn. `/Q/` is on `v2`, not on the live site |
| A letter to keepers after a year of silence | Drafted only. Keepers have not been asked |

Not tried: the real registry, the real GitHub as the ledger's place, Google Drive, a real outside host. **Do not tell anyone the project survives without Cloudflare yet.**

The work is in [pull request 399](https://github.com/adroart/Adrian-Website/pull/399), into `v2`, not merged when this was written.

## What needs Adrian's own yes
1. A read-only look at the live registry, to show him the ledger with his real pieces. Asked, not answered.
2. The ledger's repository, and a key that can write only there.
3. Putting this on the live site.
4. Switching on the private copy: six words on paper, Google Drive connected.
5. Making the ledger public. Separate, and later.
6. His name and the piece's four characters engraved beside each code. This comes before any finished piece is engraved.
7. Paying for the web address ahead. He leans to five years. He sees the exact price before anything is charged.

## For whoever joins the two plans
1. List what your plan has that this one lacks, what both have, and where they disagree.
2. Look first for a **second ledger**. If Mandala Codes keeps its own list of pieces, keepers or passings, it should read this one, not run beside it. Its older Atlas history was already prepared for import here (`utils/atlasSourceImport.ts`).
3. Keep one home for each fact. The meaning of the 64 codes belongs to Mandala Codes. The pieces and who passed them on belong here. His stories and writings belong to the book.
4. Where the plans disagree, a ruling decides. Where there is no ruling, recommend one answer and ask Adrian once.
5. Write the result into [plain-ledger.md](plain-ledger.md) or [permanence](../../canon/system/permanence.md), with a row in the rulings for anything new he decides. Do not start a third plan.
6. Change nothing live, publish nothing and switch nothing on while joining them.

## Read next
- [plain-ledger.md](plain-ledger.md): how the ledger file works, and what happens when something fails
- [permanence](../../canon/system/permanence.md): the codes in the wood, the copies, the web address
- [Setting it up](../../docs/safe-copies-setup.md), and [the page for his family](../../docs/if-cloudflare-disappears.md)
- [Map of the parts](../../canon/system/parts.md): what relies on what
