# Keeping and passing on, rehearsed on 25 December 2026

The rehearsal of [15 December](rehearsal-2026-12-15.md) came before the underside scan, the backup email, second keepers and the wait for Adrian (canon G71 to G76). This one runs those, with `livingLegacy` and `pieceIsKey` both on, in a throwaway copy. Everything was made up and local: no real email, no live database, no deploy. Both switches stay off in the repository.

## How to run it

```
npm run build
REHEARSAL_KEEP=1 npm run rehearsal:keep
REHEARSAL_DIR=/home/claude/rehearsal-keep npx tsx scripts/copies/rehearse.mjs
```

The second command drives the real functions and catches the letters itself; a header moves the site's clock, so sixty silent days take seconds. The third copies that practice site, deletes it, and brings it back from the copy alone.

## What was run

A first keeper with sealed wishes, a wrong code, a backup email and a second keeper. A sale by invitation. A no and a yes from a letter. A hand-over in person. Sixty silent days with every letter counted. Adrian's yes and no. A keeper who turns up late. Two people asking for one piece. Adrian moving a piece by hand. A letter that did not go out. A lost email. The encrypted registry backup, and a full restore.

**Result after the fixes: every check passed.** The restore passed all 38 of its checks here, and again on the wider site that `npm run rehearsal` leaves, which itself passed 167 checks and failed none.

## What broke, and is fixed

| What happened | Now |
| --- | --- |
| The encrypted registry backup could no longer be made once silence, or Adrian from a letter, had answered a request. It looked for an account behind the system's own name | It knows those names and is made (`functions/api/_lib/systemActors.js`) |
| When silence passed a piece, anyone else asking for it stayed in line for good, was told nothing, and asking again reached nobody | Every other request ends with the move, by whichever route it moves, and each person is told once. Asking again reaches the new keeper (`functions/api/_lib/closeRequests.js`) |
| After a hand-over or a yes, the others' requests ended but nobody told them | They are told |
| When Adrian moved a piece by hand, an open request stayed against the new keeper with its days already counted | It ends with the move |
| When Adrian moved a piece by hand, nobody was written to | Both keepers, the backup email, the second keeper and anyone asking are |
| A keeper opening the piece began the thirty days again for the oldest request only | For every open request |
| After a yes, a letter that did not go out was never tried again | The daily run tries it again |
| The daily job read only the first 25 open requests, the same ones each day | It goes on until it has read them all (`.github/workflows/collector-letters.yml`) |

The new letter to someone whose request ended, and the one to a keeper when Adrian moves the piece, use words written for this fix. They wait for Adrian's look, like the other letters.

## Good to know

- The encrypted registry backup has a fixed list of tables. It does not hold backup emails, invitations to join a piece, sealed wishes or the days counted. The whole copy ([permanence.md](../canon/system/permanence.md)) holds every table, so that is the one to restore from.
- The restore rehearsal now uses a stand-in for the Mandala Codes wall. Before, it read the live one, and failed where that could not be reached.

## Not covered

Real letters arriving in real inboxes, a real plate scanned on iPhone and Android, the migrations on the live database, and Adrian's look at the words.
