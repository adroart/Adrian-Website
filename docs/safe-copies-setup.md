# Switching on the ledger file and the safe copies

Two things, each on its own. **The ledger file** writes a line on GitHub the moment a piece is registered or passed on. **The safe copy** looks once a day whether anything changed, and if so puts what changed in Adrian's Google Drive and in a private GitHub repository. When nothing changed, it writes nothing (H30). Why, and what is still true if it is off: [permanence](../canon/system/permanence.md). Nothing here is done yet. Every step touches Adrian's accounts, so each needs his yes.

Both work only on the live site and from `main`. Merging to `v2` starts nothing.

## The ledger file

1. A new private GitHub repository for it, for example `adroart/the-ledger`, with nothing private in it ever. It can be made public later. That is a separate yes.
2. A GitHub key that reaches **only that repository**, with permission to read and write its contents and nothing else: Settings, Developer settings, Fine-grained tokens. If the key has an end date, put the date in the calendar. When it stops working, the website writes to Adrian after two days, and no line is lost.
3. On the Cloudflare Pages project (production): `LEDGER_REPOSITORY` as `owner/name`, and `LEDGER_GITHUB_KEY` as a secret. The next change or visit writes every line there is so far.
4. Check `/admin/succession`: "The ledger on GitHub, every line is written". Open the file and read it.

There is no database change. To switch it off, remove the two settings. The file stays.

To get it back from the file alone: `npm run ledger:site -- ledger.txt a-new-folder` makes a small website of the ledger, with every engraved and printed code opening its piece.

## The safe copy, in this order

1. **Six words on paper.** Signed in as the studio, open `/admin/succession` and make the custody envelope. It needs `REGISTRY_RECOVERY_EXPORT_KEY` and `REGISTRY_RECOVERY_EXPORT_KEY_ID` set on Cloudflare. Write the words on paper twice, keep the two papers in two places, and keep `custody-envelope.json` with the folder. **Do this first:** until the envelope exists, the only key to the locked copies is inside Cloudflare, and the copies are worth nothing without it.
2. **The key between the site and the job.** Make one with `openssl rand -hex 32`. Set it as `COPIES_SERVICE_KEY` on the Cloudflare Pages project (production) and as a repository secret of the same name on GitHub. Without it the site answers as if the page did not exist.
3. **Google Drive.** In the Google Cloud project behind the site's sign-in: enable the Drive API, and on the consent screen set the app to **In production**. Left in "Testing", Google ends the permission after seven days. Then get a refresh token with [finish-setup, step 7](finish-setup.md), scope `drive.file`. Put `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `GOOGLE_DRIVE_REFRESH_TOKEN` in the GitHub repository secrets. The job makes its own folder, "Adrian Rasmussen, safe copy". It cannot see anything else in the Drive.
4. **The second place.** A private repository with one first commit (a README is enough). Add a deploy key **with write access** to it, put the private half in the secret `COPIES_DEPLOY_KEY`, and the name (`owner/name`) in the repository variable `COPIES_REPOSITORY`. **This one never becomes public.** It holds the locked records, and a repository made public shows them to anyone who wants to spend years on the lock.
   - *The part that may be shared one day (optional).* Adrian, 23 December 2026: "The GitHub could be made public or shared at a certain point." That is a second repository with its own deploy key: the secret `COPIES_SHARED_DEPLOY_KEY` and the variable `COPIES_SHARED_REPOSITORY`. It gets the works, the writings, the guide, the open ledger, the words people shared (`the-words.html`, below) and the site with its codes. The list is `SHAREABLE` in `scripts/copies/places.mjs`. Names, towns, private words and the piece records are not in it: people may take those back, and could not from a copy. The registry's own ledger is not in it either, because each piece's line carries its Ownership Code sealed. Keep it private until he says otherwise. Once public, what someone has copied from it cannot be taken back.
   - *The words people shared.* Adrian, 24 December 2026: "If someone posts something that should live forever. End of story." ([G80](../canon/rulings.md)). `the-words.html` holds them beside `ledger.txt`, never inside it, piece by piece and without names. It gathers everything people left where everyone can read it: dreams and shared notes (from the piece records), garden answers that shine, words at the fires and on the walls, and the wall on Mandala Codes. Answers to garden questions that never reach the public wall (G48) stay out. It is made only once `data/v2/lastingLine.ts` holds the line that tells people, before they share, that it is for good, and the day from which everybody saw it (`LASTING_SINCE`: the day after it went live). Words from before that day stay out, because nobody told those people. Mandala Codes has the same two settings of its own, in `utils/lastingLine.ts` there. Both are set: Adrian chose the line on 25 December 2026, and words count from 27 December.
5. **The warning.** `RESEND_API_KEY` as a GitHub secret, and `COPIES_WARN_TO` (the address to write to) as a GitHub secret and on Cloudflare.
6. **On.** Set the repository variable `SAFE_COPIES_ENABLED` to `true`, then Actions, Safe copies, Run workflow.

## The name, apart from the copies

adrianrasmussen.com is registered at Cloudflare and paid until 28 January 2027. Automatic renewal is on, for 29 December 2026 (seen 23 December). Afterwards, check that it went through. Moving the name to another company is Adrian's decision: see [permanence](../canon/system/permanence.md).

## The first copy, check all of this

- The run is green, and `/admin/succession` says when the last copy was made.
- The Drive folder opens. `START-HERE.html` reads well after downloading the folder.
- `open-the-private-records.html` opens the newest file with the envelope and the words. This is the only proof that the words on paper are right.
- Compare a few counts with the live site: registered pieces, letters, engraved codes.
- Look at how long the database step took and whether the site refused it. The site limits how much one request may read, and Cloudflare limits its working time. The real database has never been tried.
- Break it once on purpose: change `GOOGLE_DRIVE_REFRESH_TOKEN` to a wrong value, run it, see the email arrive, put it back.

Then do one real bring-back from the Drive folder: `npm run copies:bring-back`, and the **site** folder on a host that is not Cloudflare. Only after that may anyone say the project survives without Cloudflare.

## What the warnings cover

| What goes wrong | Who notices |
|---|---|
| Part of a copy fails, or one of the two places | The job writes the same day, and the run is red |
| The job stops running at all | The website writes after three silent days |
| Many files vanish at once | The job writes, and keeps the old copies |
| Cloudflare itself is gone | The job cannot reach the site, and writes |

## How long copies are kept

The database is saved again only when something in it changed, at most once a day. Those copies stay for 30 days, then one for each month for a year, and the newest always stays. A file deleted on the site leaves the copies after 30 days. A person who asks to be erased is therefore gone from the copies in 30 days, and from the last monthly one within a year. GitHub may hold replaced versions a little longer; they stay locked. Words that were shared stay in `the-words.html` for good, without a name. Words the moderator takes down leave it the next time a copy is made, but not from a copy somebody else already has.

## If a key changes

A new `REGISTRY_RECOVERY_EXPORT_KEY` needs a new envelope. Old copies still need the old key, so keep the old envelope and its words.
