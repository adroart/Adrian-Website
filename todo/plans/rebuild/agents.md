# Who builds what · Claude and Astra

[Build plan](../art-experience.md) · Researched 15 December 2026. Check again before relying on it: Astra 6.3 was released four days earlier.

"Astra" here is OpenAI's GPT-6 Astra family, current model `gpt-6.3-astra`, available in ChatGPT, Codex (app, CLI, IDE) and the Responses API ([OpenAI notes](https://learn.chatgpt.com/docs/whats-new/gpt-63-astra)). Google's Project Astra is a closed research prototype with no developer access, so it is not an option ([DeepMind](https://deepmind.google/models/project-astra/)).

## What each is good at, for this project

**Astra, by vendor benchmarks and practitioner reports:** computer and browser use, reading screenshots and video, front-end QA, and pushing long tasks to completion. Persistent mode can run one task for 24 hours or more. Practitioners report poor code hygiene and costly long unattended runs that delivered little ([Ronacher](https://lucumr.pocoo.org/2026/9/7/astra-why/)), and OpenAI notes it sometimes acts beyond the request. Most benchmarks are OpenAI's own. Pricing at release: $8 per million input tokens, $40 per million output ([VentureBeat](https://venturebeat.com/technology/openai-launches-gpt-6-3-astra-with-native-audio-video-perception-and-24-hour-persistent-mode)).

**Claude (this agent):** the repo, its rules and the locked collector wording, careful changes with tests, plan upkeep, and reviewing diffs.

## Proposed split

| Work | Lead | Second | Why |
|---|---|---|---|
| B0 audit, plan upkeep, decision log | Claude | | Needs the repo rules and history |
| B1 inventory, selector, work page | Claude | Astra review on the PR | Registry and consent rules are subtle |
| Phone QA of every v2 build: tap through the [experience](experience.md) on a real browser, report confusion with screenshots | **Astra** | | Its strongest area. Read only, no commits |
| Footage review for B2 and B3: watch Adrian's clips, propose poster frames, chapter times, caption drafts, and check that a layer overlay matches the photograph | **Astra** | Adrian approves | Native video input |
| Visual check against the [references](visuals.md): borrow and leave lists, contrast, real color | **Astra** | Claude fixes | Image reading |
| B4 Wall, Globe and Grid code across both repos | Claude | Astra browser test of back, refresh and cross-domain return | Cross-repo contracts |
| B5 inquiry and private viewing | Claude | Astra end to end test on the v2 preview | |
| B6 rehearsal script and route parity sweep | Claude writes, **Astra** runs | | Long browser runs |

Rule for both: Astra proposes or tests; it does not merge. Any Astra commit goes through a PR that Claude or Adrian reviews.

## How Claude can call Astra

Three ways, simplest first. Each needs one thing from Adrian.

1. **Codex review on GitHub.** Adrian connects this repo in ChatGPT Codex settings. Then a PR comment `@codex review` asks for a review, and review rules can live in a `## Code Review Rules` section of `AGENTS.md` ([docs](https://learn.chatgpt.com/docs/third-party/github.md)). Claude can post that comment on its own PRs. Which model runs reviews is not documented.
2. **Codex CLI from Claude's container.** Adrian adds an OpenAI API key as an environment secret (`CODEX_API_KEY`) in the Claude environment settings. Claude then runs, for example, `codex exec -m gpt-6.3-astra --sandbox read-only "Open https://v2.adrian-website.pages.dev on a 390 px phone and ..." -o report.md` and folds the report into the evidence log ([docs](https://learn.chatgpt.com/docs/non-interactive-mode.md)). The CLI is not installed in the container yet, and model access depends on the account.
3. **Responses API directly** with the same key, model `gpt-6.3-astra`, for video and image review tasks.

The v2 preview sits behind Cloudflare Access (see [v2](v2.md)), so Astra needs a service token or an invited account to browse it.

Keep the key out of the repo. Never give Astra production credentials, registry secrets or real keeper data.
