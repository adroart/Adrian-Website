# The permanent public copy

Adrian, 2026-12-23: the registry should live on even if he and his friends are
gone. Friends, the keepers, or a museum may carry it on, so it cannot depend on
one heir or one secret. He chose what the copy holds: the pieces, their history,
and the nameless words keepers let shine.

## What it is

A folder that opens in any browser with no internet: a front page with every
piece, each Piece Record exactly as the site serves it, one photograph per
artwork, `registry.json`, and the Successor's Handbook. Built by
`scripts/permanent-copy-files.ts` from public endpoints only.

`registry.json` carries the SHA-256 of each Ownership Code. The code cannot be
worked back out of it, and claims accept only the code itself. It lets a future
registry recognise a true keeper without the private backup or the six words.

Never in it: names, emails, who keeps what, where a piece is now, private notes,
sealed or withheld words, practice (`ZZ-`) pieces, voided plates.

## What cannot be taken back

Words that shine are already permanent by rule ("Once it shines, it stays"), and
the Piece Record already enforces who may be in it. Once a copy is saved outside
the site, removing abusive words (`/api/admin/shine-removals`) clears them from
the next copy but cannot recall copies other people hold.

A child's words are the one kind that may be withdrawn at any time
(`todo/plans/collector-screen-wording.md`). The database does not hold them yet.
When it does, they must be kept out of the Piece Record or out of this copy.

## Where it is saved

`.github/workflows/permanent-copy.yml` saves it to:

1. the `permanent-copy` branch of this public repository;
2. the Internet Archive, item `adrian-rasmussen-artwork-registry`, with the
   website's code;
3. Software Heritage, which is asked to keep this repository.

It refuses to save if a piece in the last copy has gone missing, or if any
record does not match its own hash. If the site ever stops, the runs fail and
the last copy stays where it is.

GitHub turns off scheduled runs in a public repository after 60 days with no
activity, so after a long quiet spell, run it once by hand.

## Turning it on, at launch

1. Adrian approves the front page words, including the permission line
   (`PERMISSION` in `scripts/permanent-copy-files.ts`).
2. Adrian makes a free archive.org account and saves its two keys as repository
   secrets, `IA_ACCESS_KEY` and `IA_SECRET_KEY`. Never paste them into a chat.
3. `livingLegacy` is on and **Rebuild all records** has finished, so no record
   still says the living record is unpublished.
4. Set the repository variable `PERMANENT_COPY_ENABLED` to `true`, add the
   schedule shown in the workflow, and run it once by hand.
5. Open the Internet Archive page and one record from it.
