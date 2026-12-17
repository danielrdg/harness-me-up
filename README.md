# harness-me-up

A skill that gets a repository ready for coding agents. It is meant for projects that were built by prompting and never got instructions, tests or a command that says whether the code works.

You open your agent inside the project and call it. It reads the whole repository, runs the commands it finds, and shows a list of changes ordered by how much each one will change your next session. You pick the ones you want, or all of them. Nothing changes before you answer.

## Install

In a terminal, with [Claude Code](https://code.claude.com/docs) installed:

```bash
claude plugin install harness-me-up --marketplace danielrdg/harness-me-up
```

Then open a new session in your project and type:

```
/harness-me-up
```

Asking in your own words also works, in any language: "make this repo ready for AI agents".

<details>
<summary>Older Claude Code, or another agent</summary>

If your version does not know `--marketplace`:

```bash
claude plugin marketplace add danielrdg/harness-me-up
claude plugin install harness-me-up@danielrdg
```

Codex, Cursor and other agents that read the `SKILL.md` format can use the folder `skills/harness-me-up`. Copy it to where your agent keeps its skills. The agent workflow described below is for Claude Code only; the rest works anywhere.

</details>

## What you get

A list like this one, shortened, with the file and line behind every item:

```
CRITICAL: changes your next session
 1. Anyone can open /admin/users and see every account
 2. A payment key saved in src/config.js
 3. AGENTS.md with the commands that really work here
 4. One command that checks everything
HIGH: stops the same mistake from coming back
 5. A test for creating an order, the main thing this app does
 6. Agent workflow and permissions
MEDIUM: cleanup and memory
 7. Comments that repeat the code
 8. A second formatPrice that nobody uses

Which ones? Send numbers, a level, or "all".
```

Your picks go to a new branch, one commit each, so any of them can be undone alone. It never pushes.

## The agent workflow

For Claude Code, one of the items sets up a small team that uses the expensive model only for decisions and risky reviews:

| Who | Model | Job |
|---|---|---|
| Main agent | Sonnet | Does most of the work |
| Advisor | Opus | Second opinion at the decisive moments |
| Explore | Haiku | Searches many files |
| Builder | Sonnet | Builds an independent piece in parallel |
| Reviewer | Sonnet, or Opus for login, payments and data | Reads the finished change without having written it |

The main agent works alone by default and delegates when a task is large enough to pay for it. The rules are saved in your repository, so every later session follows them.

The advisor is an experimental Claude Code feature and is not available through every provider. Without it, the rest still works.

## Good to know

- It asks before installing dependencies and does not run commands that deploy, migrate or publish.
- It reviews security from the code: routes anyone can call, data one user can read from another, prices taken from the browser, open database rules, leaked keys. It does not attack anything that runs, and it does not replace a professional review.
- It does not open `.env` files. If it finds a key in your code, it moves it to an environment variable without printing it. Rotating the key is up to you, because it stays in the git history.
- A small Node script, `scripts/scan.mjs`, does the counting and searching first: which files to read, secrets (by file and line, never the value), commands that deploy or migrate, `.gitignore` gaps and places worth a security look. It reads only and has no dependencies. Before showing the report, the skill runs it again on the draft to catch a `file:line` that does not exist or a secret value that slipped in.
- Reading a whole repository uses tokens. On a large one it splits the reading among cheaper models and says what it did not read.
- Comments that explain a rule, a unit or a workaround stay.

## License

[MIT](LICENSE)
