# The ledger as a plain file

Status: **built on version 2 and tried with practice pieces. Not switched on.** The repository, its key and anything public each wait for Adrian's yes. Written 23 December 2026. His words and what is settled: [rulings](../../canon/rulings.md) H30. How to switch it on: [setup](../../docs/safe-copies-setup.md).

Adrian, 23 December 2026: "the thing probably shouldn't be saved in a Cloudflare database because then it's reliant on Cloudflare, there's no way to have it be low-tech."

## The shape
- **The ledger is `ledger.txt`**, in a GitHub repository of its own. One line for each thing that happened, oldest first, only ever added to: date, code on the piece, what happened, details, mark. The mark is SHA-256 of the whole line before it and the line, shortened to 16 characters, so a changed or missing line shows.
- **The database decides, the file records.** The database checks sign-ins and Ownership Codes and lets one person through when two want the same piece. Right after it accepts an event, the site writes the line to GitHub.
- **An event is confirmed when its line is in the file.** Today the studio's succession page shows it. The keeper's screens say nothing about it, because their words are locked.
- **When the two disagree** about a public fact, the file wins. When a line was changed or taken out, the site stops writing and tells Adrian; nothing is corrected silently.

## What goes where
| In the file | Only in the database |
|---|---|
| Pieces, numbers and codes | Accounts and sign-ins |
| Engraved codes and where they lead | Who keeps each piece, and how to reach them |
| The day a piece was registered, found its first keeper, or passed on | Ownership Codes, even hashed or sealed |
| | Words, dreams, photographs, letters, prices, invoices |

Words people shared are also kept for good in a page of their own beside the file, `the-words.html`, without names (G80).

Names stay out because a line in a kept history can never be taken back, and a person must be able to take their name back.

## When things go wrong
| What | Then |
|---|---|
| Two lines at once | GitHub refuses a write made from an old version (409). The site reads again, adds its line and tries again |
| GitHub is down | The line is still missing from the file, and the next event or visit writes it. Nobody is turned away. After two days Adrian gets an email |
| GitHub took the line but the answer was lost | The site finds the line already there and does not write it twice |
| Cloudflare is gone | Pieces, codes and history are rebuilt from the file. Accounts, private words and who holds what are not: they need the locked copy. Without it, whoever has the piece is its keeper (H18) |
| GitHub is gone | Any copy of the file goes on. The database can write the file again |

Tried on 23 December 2026 with practice pieces and a pretend GitHub (`tests/plain-ledger.test.ts`, `scripts/copies/rehearse.mjs`). Not tried against the real GitHub or the real registry.

## How it is built
- **Nothing is remembered, everything is compared.** The site works out every line the registry calls for, reads the file, and adds what is missing. So no event can be forgotten, and there is no change to the database. [utils/openLedger.ts](../../utils/openLedger.ts), [plainLedger.js](../../functions/api/_lib/plainLedger.js).
- **When:** after every change that worked ([_middleware.js](../../functions/api/_middleware.js)), and on visits, at most once a minute, for what was missed.
- **A piece without a code yet**, such as the ones brought over from Mandala Codes, gets its lines when it is given one.
- **A line typed in by hand** on GitHub is kept, and the next mark protects it.
- **Back from the file alone:** `npm run ledger:site -- ledger.txt a-new-folder`.
- **The private copy** of everything else stays locked, and is made only when something changed: a job looks once a day. It has to look, because a dream or a guest's words change nothing in the ledger.

## What changes in the rulings when it is switched on
- **G28**: the file becomes the ownership record's public part, and this site its only writer. Mandala Codes still reads and never writes.
- **H17**: copies are made when something changed, not every day.
- **Unchanged**: G21 and G75 (nothing passes by the code alone, or by silence), S4 (prices stay private), D19 (engraved codes), G24 (one number, forever).

