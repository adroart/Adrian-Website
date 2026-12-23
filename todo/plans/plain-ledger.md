# The ledger as a plain file

Status: **design, waiting for Adrian's yes. Nothing here is built.** Written 23 December 2026. His words and what is settled: [rulings](../../canon/rulings.md) H20. What exists today: [permanence](../../canon/system/permanence.md).

Adrian, 23 December 2026: "the thing probably shouldn't be saved in a Cloudflare database because then it's reliant on Cloudflare, there's no way to have it be low-tech."

## The shape
- **The ledger is `ledger.txt`**, in a GitHub repository of its own. One line for each thing that happened, oldest first, only ever added to: date, code on the piece, what happened, details, mark. The mark is SHA-256 of the mark before it and the line, shortened to 16 characters, so a changed or missing line shows.
- **The database decides, the file records.** The database checks sign-ins and Ownership Codes and lets one person through when two want the same piece. The moment it accepts an event, a line waits to be written, and the site writes it to GitHub.
- **An event is confirmed when its line is in the file.** Until then the page says it is being written.
- **When the two disagree** about a public fact, the file wins. Adrian is told first; nothing is corrected silently.

## What goes where
| In the file | Only in the database |
|---|---|
| Pieces, numbers and codes | Accounts and sign-ins |
| Engraved codes and where they lead | Who keeps each piece, and how to reach them |
| The day a piece was registered, found its first keeper, or passed on | Ownership Codes, even hashed or sealed |
| | Words, dreams, photographs, letters, prices, invoices |

Names stay out because a line in a kept history can never be taken back, and a person must be able to take their name back.

## When things go wrong
| What | Then |
|---|---|
| Two lines at once | GitHub refuses a write made from an old version (409). The site reads again, adds its line and tries again |
| GitHub is down | The line waits in the database. The next event or visit sends it. Nobody is turned away |
| GitHub took the line but the answer was lost | The site finds the line already there and does not write it twice |
| Cloudflare is gone | Pieces, codes and history are rebuilt from the file. Accounts, private words and who holds what are not: they need the locked copy. Without it, whoever has the piece is its keeper (H18) |
| GitHub is gone | Any copy of the file goes on. The database can write the file again |

Tried on 23 December 2026 with a throwaway script, the practice registry and a pretend GitHub: 5 pieces and 13 events rebuilt from the file alone, 40 lines at once, an outage, a lost answer, an altered line. All held. Not tried against the real GitHub.

## What it takes
1. Every event already goes through one table, `artwork_lineage_events`, from about eight places in the code. One trigger there can put the line in a waiting list, so no route has to remember to.
2. Engraved codes (`short_links`) need the same.
3. One function that writes the waiting lines, called after an event and on later visits. It writes to Adrian when lines have waited too long.
4. A GitHub key kept in Cloudflare that can write to that one repository only. A key that lapses must be noticed: GitHub removes tokens unused for a year.
5. `the-ledger.html` is made from the file, as the page to read it on.
6. GitHub reads and writes files up to 1 MB the simple way, room for thousands of lines, and up to 100 MB with a different request.

Each needs Adrian's own yes: the repository, the key, the migration on the live database, making the file public.

## What changes in the rulings if he says yes
- **G28**: the file becomes the ownership record's public part, and this site its only writer. Mandala Codes still reads and never writes.
- **H17**: copies are made when something changed, not every day.
- **Unchanged**: G21 (30 days), S4 (prices stay private), D19 (engraved codes), G24 (one number, forever).

## Still open
- The locked private copy of everything else. Recommended: keep it, made only when something changed.
