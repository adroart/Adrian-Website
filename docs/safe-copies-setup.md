# Switching on the daily safe copies

Every night everything the project is leaves Cloudflare and lands in Adrian's Google Drive and in a private GitHub repository. Why, and what is still true if it is off: [permanence](../canon/system/permanence.md). Nothing here is done yet. Every step touches Adrian's accounts, so each needs his yes.

The copies run only from `main`. Merging to `v2` starts nothing.

## In this order

1. **Six words on paper.** Signed in as the studio, open `/admin/succession` and make the custody envelope. It needs `REGISTRY_RECOVERY_EXPORT_KEY` and `REGISTRY_RECOVERY_EXPORT_KEY_ID` set on Cloudflare. Write the words on paper twice, keep the two papers in two places, and keep `custody-envelope.json` with the folder. **Do this first:** until the envelope exists, the only key to the locked copies is inside Cloudflare, and the copies are worth nothing without it.
2. **The key between the site and the job.** Make one with `openssl rand -hex 32`. Set it as `COPIES_SERVICE_KEY` on the Cloudflare Pages project (production) and as a repository secret of the same name on GitHub. Without it the site answers as if the page did not exist.
3. **Google Drive.** In the Google Cloud project behind the site's sign-in: enable the Drive API, and on the consent screen set the app to **In production**. Left in "Testing", Google ends the permission after seven days. Then get a refresh token with [finish-setup, step 7](finish-setup.md), scope `drive.file`. Put `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `GOOGLE_DRIVE_REFRESH_TOKEN` in the GitHub repository secrets. The job makes its own folder, "Adrian Rasmussen, safe copy". It cannot see anything else in the Drive.
4. **The second place.** A private repository with one first commit (a README is enough). Add a deploy key **with write access** to it, put the private half in the secret `COPIES_DEPLOY_KEY`, and the name (`owner/name`) in the repository variable `COPIES_REPOSITORY`. **This one never becomes public.** It holds the locked records, and a repository made public shows them to anyone who wants to spend years on the lock.
   - *The part that may be shared one day (optional).* Adrian, 23 December 2026: "The GitHub could be made public or shared at a certain point." That is a second repository with its own deploy key: the secret `COPIES_SHARED_DEPLOY_KEY` and the variable `COPIES_SHARED_REPOSITORY`. It gets only what visitors can already read: the works, the writings, the piece records, the guide and the site with its codes. The list is `SHAREABLE` in `scripts/copies/places.mjs`. The ledger is not in it, because each piece's line carries its Ownership Code sealed. Keep it private until he says otherwise. Once public, what someone has copied from it cannot be taken back.
5. **The warning.** `RESEND_API_KEY` as a GitHub secret, and `COPIES_WARN_TO` (the address to write to) as a GitHub secret and on Cloudflare.
6. **On.** Set the repository variable `SAFE_COPIES_ENABLED` to `true`, then Actions, Safe copies, Run workflow.

## The cards, whenever the people have come

Nothing above waits for this. Until cards exist, the nightly job makes no handover file, and that is not a fault. How they work: [permanence](../canon/system/permanence.md).

1. Signed in as the studio, open `/admin/succession`, choose how many cards and how many open it together, and print. The site starts using them only after four words are typed back from the paper.
2. Give each person their card, the page `open-with-cards.html` and the file ("Save the file for the card holders"). They keep the card apart from the file.
3. Try it once with three real people. Only that proves the cards.
4. Give them a new copy of the file once a year. When a card is lost or someone leaves, make a new set.

## The name, apart from the copies

adrianrasmussen.com is registered at Cloudflare and paid until 28 January 2027. Automatic renewal is on, for 29 December 2026 (seen 23 December). Afterwards, check that it went through. Moving the name to another company is Adrian's decision: see [permanence](../canon/system/permanence.md).

## The first night, check all of this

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
| Part of a copy fails, or one of the two places | The job writes the same night, and the run is red |
| The job stops running at all | The website writes after three silent days |
| Many files vanish at once | The job writes, and keeps the old copies |
| Cloudflare itself is gone | The job cannot reach the site, and writes |

## How long copies are kept

Every night for 30 days, then one for each month for a year. A file deleted on the site leaves the copies after 30 days. A person who asks to be erased is therefore gone from the nightly copies in 30 days, and from the last monthly one within a year. GitHub may hold replaced versions a little longer; they stay locked.

## If a key changes

A new `REGISTRY_RECOVERY_EXPORT_KEY` needs a new envelope. Old copies still need the old key, so keep the old envelope and its words.
