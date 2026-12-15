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

## How Claude works with Astra

**Adrian's rules (15 December 2026): Astra runs on his ChatGPT subscription, never an API key, and not through GitHub. Both agents work on his own computer.**

Options researched on 15 December 2026, best first:

1. **Claude Code on Adrian's computer, calling Codex signed in with ChatGPT.** Install the Codex CLI and run `codex login` with "Sign in with ChatGPT", which draws on the plan, not API billing ([auth docs](https://learn.chatgpt.com/docs/auth)). Then add OpenAI's official Claude Code plugin (`/plugin marketplace add openai/codex-plugin-cc`, `/plugin install codex@openai-codex`), which gives Claude `/codex:review`, `/codex:rescue` and `/codex:transfer` ([guide](https://elvex.ai/guides/make-claude-code-and-codex-talk-to-each-other)). Pin Astra by model name. Most reliable. One way: Claude drives, Codex answers.
2. **Claude driving the ChatGPT app with computer use.** A Claude thread connected to Adrian's Mac can open the ChatGPT or Codex app, paste a brief, choose Astra and start Persistent mode, then read the result off the screen. Uses the real app, including Persistent mode. Slower and more fragile than option 1, and Adrian approves the app once ([Claude computer use](https://code.claude.com/docs/en/computer-use)). The ChatGPT app has its own computer use too, so the reverse direction is possible ([OpenAI](https://learn.chatgpt.com/docs/computer-use)).
3. **Two-way chat between Claude Code and the Codex app.** AgentPeers installs a plugin in both and works with the Codex desktop app on macOS, no API key ([repo](https://github.com/agenteer/agentpeers)). Preview quality with almost no users yet. Watch, do not depend on it.
4. **Shared files.** Claude writes a brief to `todo/astra/<slug>.md`; Astra in the app writes its output next to it. Always works, but Adrian carries it between the apps.

Recommended: option 1 for reviews and short tasks, option 2 when a task needs Persistent mode (the catalogue sweep). Keep each Persistent run to a batch of about 20 works with a stop condition, since long runs can use many tokens.

## Setup on Adrian's two computers (decided 15 December 2026)

Adrian approved this setup. Claude runs on both machines.

Machines (from Adrian's Tailscale list, 15 December 2026):

| Machine | What it is | Role here |
|---|---|---|
| `creation` | Adrian's Mac, hands-on. Tailscale Funnel is on, and it serves an MCP endpoint at `creation.taile3a9a2.ts.net/mcp`. Already linked to Claude for Remote Control (folders under `4 Coding`) | Daily building and review |
| `innerstellar` | Windows 11 desktop in the workshop, unattended, on the tailnet, set to never sleep on mains power. **Linked: Claude on `creation` reaches it with `ssh innerstellar`** | Long Astra runs |
| `srv1609343` | Linux server, on the tailnet, linked to Claude for Remote Control | Not used for this work |

**How Claude reaches innerstellar (working, tested 15 December 2026).** Claude on `creation` uses `ssh innerstellar` over Tailscale. Nothing needs to be clicked at the workshop and nothing is exposed to the internet. Codex there is signed in with ChatGPT, with no API key on the machine. Remote Control on innerstellar is not needed for this. The Claude command line there is not signed in (the desktop app is separate), and these runs do not use it.

From the repo on `creation`:

```
node scripts/astra-pc.mjs start 01      # start batch 01 and return at once
node scripts/astra-pc.mjs status        # running, finished, failed or stopped
node scripts/astra-pc.mjs collect 01    # bring the answer here and run astra:check
```

`start 01 2` runs only the first two items, as a cheap test; `collect` then reports the other items as missing. The run continues after the connection closes, one at a time, with a 90 minute limit.

**The MCP endpoint on creation.** It is AR Create's own remote connector (login item `com.arcreate.remote-8876`), not a link to innerstellar. Funnel makes the address public, but requests without a sign-in token get a 401, and its code accepts new apps only during a setup window opened on the Mac. Checked against the local service. Leave it alone for this work.

**Hands-on computer.** Daily building and review.

Done on 15 December 2026: Codex CLI updated from 0.153.4 to 0.177.4 (the old one was refused `gpt-6.3-astra`), signed in with ChatGPT, plugin installed. The default model in its settings is still `gpt-6.2-astra`, so name `gpt-6.3-astra` when a job needs it.

1. Install the Codex CLI (`npm install -g @openai/codex`), then run `codex login` and choose **Sign in with ChatGPT**. This uses his plan, not an API key.
2. In Claude Code: `/plugin marketplace add openai/codex-plugin-cc`, `/reload-plugins`, `/plugin install codex@openai-codex`.
3. Working pattern: Claude builds on a `v2` work branch, runs `/codex:review --base v2`, then checks each comment against the code and fixes only the real ones. Do not enable the automatic review gate.

**Workshop computer, `innerstellar` (Windows 11, unattended).** Long Astra runs. Set up 15 December 2026:

- Codex CLI updated from 0.128.0 to 0.177.4. The old one could not read the Codex app's settings file.
- Astra-only clone at `C:\astra\Adrian-Website`, on `docs/art-experience-plan`, with its push address disabled. Photos are kept in `C:\astra\images` and runs in `C:\astra\runs`.
- Astra runs read-only. The runner downloads the photos, Astra looks at them and answers, and the runner saves the answer. Astra does not write files, commit or push. This replaces the commit step in [the catalogue brief](../../astra/catalogue-sweep.md) for runs started this way.
- Known limit: shell commands inside Codex's sandbox time out when a run is started over SSH, so the runner tells Astra not to use them. Viewing images works. `npm` packages are not installed in the clone; the checker runs on `creation` instead.
- These runs use `codex exec`, not Persistent mode, which is a Codex app feature. One batch of about 20 works per run does not need it.

After `collect` passes, Claude opens one PR per batch for Adrian. Accepted rows are merged into the catalogue by hand in a separate PR, never automatically.

## Using Astra only where it is needed (Adrian, 15 December 2026)

Batch 01 was the first full run: 20 works, 20 photos, 92 seconds, every row passed the checker. The weekly allowance read 3% before and after.

What it showed: when a work has one photo and known dimensions, most fields add nothing. The hero image is the only image, the scale comes from the dimensions, and all 20 works got the same list of photo gaps. The useful answers were the colors and the visual families. Families are named separately in each batch, so they need one pass across all works before Wall or Grid can use them.

| Batches | Use Astra? | Why |
|---|---|---|
| 04, 08, 09 | Yes, next | The only ones where works have several photos, so choosing a hero image is a real question. 08 and 09 also lack most dimensions |
| 05 | Later, if 04 was useful | 4 of its 20 works have more than one photo |
| 06, 07, 10 | Only if alt text drafts are wanted | One photo each |
| 02, 03 | Skip | Same kind of work as batch 01: one photo, known dimensions, alt text made by the site |

Rules:

- Claude does planning, code, copy and layout. Astra gets a job only when it must look at many photos, watch video, or tap through a finished page.
- One visual check per finished v2 screen, not one per change. No Persistent mode and no automatic review gate.
- One batch at a time, started by Claude after Adrian says yes. Never on a schedule.
- `astra-pc.mjs` will not start a batch once 40% of the weekly allowance is used, and `status` shows the current figure.

## What people recommend · past month (researched 15 December 2026)

- **Claude builds, Codex reviews, Claude filters.** The common daily pattern with OpenAI's plugin: run `/codex:review` on Claude's changes, then have Claude check each comment against the code and drop false positives before fixing. Avoid the automatic review gate, which loops and drains both plans ([Nathan Onn](https://www.nathanonn.com/codex-plugin-claude-code-review/)).
- **Persistent mode only for bounded, tedious jobs with a visible finish line.** Write down what must stay true first, give it a stopping rule, and have it restate scope and acceptance criteria before the long run. Turn it off for small tasks, which it over-polishes ([Claire Vo, 14 Dec](https://www.chatprd.ai/how-i-ai/gpt-6-3-astra-won-me-back-but-i-m-still-reviewing-the-diff)).
- **Astra is strong at video and browser QA, uneven at design.** It catches details in recordings and its sites look more distinctive, but it falls into stock aesthetics without precise references, and Claude was faster on simple UI edits ([Flavio Copes](https://flaviocopes.com/gpt-6-3-astra/), Claire Vo above).
- **Fence long runs.** Run on a separate copy with only the workspace writable, no deploy keys, a time and spend cap, and every push behind human review ([DEV, 13 Dec](https://dev.to/paxtechnologyservices/gpt-63-astra-can-work-for-a-day-who-checks-what-it-did-at-hour-14-1g11)).
- **Split big results into small PRs** and never trust the agent's estimate of review time.

For this project that means: the catalogue sweep runs on a separate folder copy, read only on the catalogue, writing one output file per batch of about 20 works, with the visual references from [visuals](visuals.md) and the CLAUDE.md alt text format in the brief, and Claude validating each batch before Adrian sees it.

The v2 preview sits behind Cloudflare Access (see [v2](v2.md)), so Astra needs a service token or an invited account to browse it.

**Recommended for this project:** option 2 in cloud threads (one secret, no plugin), and OpenAI's plugin (option 3) on Adrian's own computer. Persistent mode is a Codex app feature; from the CLI, split the catalogue sweep into batches of about 20 works so each run is checkable and cheap. Persistent runs can burn many tokens, so set a budget before starting one.

Keep the key out of the repo. Never give Astra production credentials, registry secrets or real keeper data.
