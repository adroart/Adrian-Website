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

| **Catalogue sweep (Persistent mode).** Look at every image of all 173 records plus jewelry, and return one structured row per work: dominant colors, scale class, whether light is built in, best hero image, photo gaps, draft alt text in the CLAUDE.md format, and suggested families for Wall and Grid | **Astra** | Claude validates against the catalogue, writes the PR, Adrian approves | Adrian's reason for the ∞ mode. It is long, visual and read only, which is where Astra is strongest |

Rule for both: Astra proposes or tests; it does not merge. Any Astra commit goes through a PR that Claude or Adrian reviews.

## Is Astra better at design?

Partly. Astra is stronger at **seeing**: judging images, video, and a live page on a phone. That makes it a good second pair of eyes on color, composition, crop and layout. Claude is stronger at **making**: turning a design decision into clean code that follows this repo's rules and the locked collector wording. Neither has measured taste. Adrian's eye decides, and both should show him options rather than pick.

How the two work together: Claude writes the brief and the code. Astra looks and reports in a fixed format (a JSON schema), so its output can be checked automatically. Claude merges what passes and shows Adrian the rest.

## How Claude can call Astra

Four ways, simplest first. Each needs one thing from Adrian.

1. **Codex review on GitHub.** Adrian connects this repo in ChatGPT Codex settings. Then a PR comment `@codex review` asks for a review, and review rules can live in a `## Code Review Rules` section of `AGENTS.md` ([docs](https://learn.chatgpt.com/docs/third-party/github.md)). Claude can post that comment on its own PRs. Which model runs reviews is not documented.
2. **Codex CLI from Claude's container.** Adrian adds an OpenAI API key as an environment secret (`CODEX_API_KEY`) in the Claude environment settings. Claude then runs, for example, `codex exec -m gpt-6.3-astra --sandbox read-only "Open https://v2.adrian-website.pages.dev on a 390 px phone and ..." -o report.md` and folds the report into the evidence log ([docs](https://learn.chatgpt.com/docs/non-interactive-mode.md)). The CLI is not installed in the container yet, and model access depends on the account.
3. **Codex as a tool inside Claude Code.** OpenAI publishes a Claude Code plugin (`/plugin marketplace add openai/codex-plugin-cc`, then `/plugin install codex@openai-codex`), and `codex mcp-server` can be registered with `claude mcp add codex -- codex mcp-server`. Either gives Claude a `codex` tool that accepts a `model` per call. Both need the Codex CLI and a ChatGPT login or OpenAI key. Pin the model explicitly, since Codex otherwise picks its own default ([Cullerton](https://mattcullerton.com/tokdocs/can-you-run-gpt-6-astra-inside-claude-code-how-the-codex-plugin-works/), [setup notes](https://github.com/aliyzl/claude-code-codex-mcp), [ask_astra](https://github.com/jacklansing/ask_astra)). Third-party wrappers are unaudited; prefer OpenAI's own plugin or plain `codex exec`.
4. **Responses API directly** with the same key, model `gpt-6.3-astra`, for video and image review tasks.

The v2 preview sits behind Cloudflare Access (see [v2](v2.md)), so Astra needs a service token or an invited account to browse it.

**Recommended for this project:** option 2 in cloud threads (one secret, no plugin), and OpenAI's plugin (option 3) on Adrian's own computer. Persistent mode is a Codex app feature; from the CLI, split the catalogue sweep into batches of about 20 works so each run is checkable and cheap. Persistent runs can burn many tokens, so set a budget before starting one.

Keep the key out of the repo. Never give Astra production credentials, registry secrets or real keeper data.
