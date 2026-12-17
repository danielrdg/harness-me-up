# Templates

Shapes to fill with what you found. Delete any section with nothing real to say; an empty heading teaches the agent to skim.

## AGENTS.md

This file is loaded in every session, so each line has a running cost. Keep it under 100 lines for a small project and never above 200. Test each line: would an agent get something wrong without it, and could it have found this in the first file it opened? Keep the line only for yes, then no.

```markdown
# <project>

<What it does and for whom, in one or two sentences. Stack, without version numbers.>

## Commands

- Install: `<command>`
- Run: `<command>` (<address or what appears>)
- Check everything: `<command>`. Run it before saying a change is done.
- One test: `<command with a real path>`

## Where things live

- <responsibility>: `<folder>`
- New <kind of thing>: copy the shape of `<best real example>`

## Rules

- <rule the code follows, with the reason when it is not obvious>

## Traps

- <what looks wrong or safe and is not, with the consequence>

## Done means

- The check command passes, and you show its output.
- <what else this project needs, such as opening the changed screen>
- Comments only for what the code cannot say: a unit, a required order, a workaround and its cause.
```

Writing it:

- Take rules from what most of the code does and name an example file. If there is no majority, ask.
- State the action: "Money is stored in cents (`src/cart.ts`)" beats "Be careful with money".
- Leave out file inventories, general advice ("write clean code"), version numbers, and anything the linter already enforces.
- Use "the agent" or the imperative, never a vendor's name. Several tools read this file.
- If a command was not verified, leave it out of the file and mention it in the report.

## CLAUDE.md

Claude Code reads `AGENTS.md` by itself only in some versions and setups. An import works in all of them. The whole file, at the repository root:

```markdown
@AGENTS.md
```

A link or a sentence such as "read AGENTS.md" does not load anything.

If `CLAUDE.md` already has content, move what is true to `AGENTS.md`, drop what is false, and leave the import. Lines that only make sense to Claude Code may stay under the import. If `.claude/CLAUDE.md` exists, do the same there with `@../AGENTS.md` and do not keep both.

Other tools that insist on their own file get one line pointing to `AGENTS.md`.

## The check command

Put it where the stack already keeps commands: a `check` script in `package.json`, a `check` target in an existing `Makefile` or `justfile`, a task in `pyproject.toml`. Chain what already exists, fastest first, and stop at the first failure.

```json
"check": "npm run typecheck && npm run lint && npm test"
```

- Use the package manager of the lockfile.
- Make sure the test tool runs once and exits. Watch mode hangs an agent.
- If it fails today, do not hide the failure. Fix it when it is small; otherwise leave that step out and make it a finding.
- Prove it works: break something on purpose, see a non-zero exit, undo it.

## .claude/settings.json

Merge into the file if it exists. Allow only commands you ran in step 3.

```json
{
  "$schema": "https://json.schemastore.org/claude-code-settings.json",
  "permissions": {
    "allow": ["Bash(npm run check)", "Bash(npm test *)"],
    "deny": ["Read(./.env)", "Read(./.env.*)", "Bash(git push --force *)"]
  }
}
```

- Add to `deny` the commands this repository has that deploy, reset a database or publish.
- Deny rules stop accidents. They are not a security boundary, so say that if the person asks whether the agent is now locked down.
- If `.env.example` exists, `Read(./.env.*)` blocks it as well. List the real files instead.
- Check `.gitignore`: a line `.claude/` hides these files from git. Replace it with `.claude/settings.local.json`.

## docs/CONTEXT.md

Description only: what the product is, its terms, how the parts relate. Orders belong in `AGENTS.md`. Avoid counts and versions, which go stale without anyone noticing.

## docs/decisions/

One file per decision, `NNNN-short-title.md`:

```markdown
# <decision>

Date: <date>

<What was decided.> <Why, in the person's words.> <What would make us change it.>
```

## docs/DESIGN.md

The colours, type sizes, spacing and components the UI already uses, each with the file that defines it, and which one to reuse for what. Do not invent a system the code does not have.

## Nested AGENTS.md

Only what differs from the root, usually under 40 lines. Claude Code reads a folder's `CLAUDE.md` when it works there, so add the same one-line import beside it.
