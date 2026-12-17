# Agent workflow

For repositories used with Claude Code. Other tools do not read these files, so skip this item if the person does not use it.

## What it does

One main agent does most of the work on Sonnet and asks Opus, as advisor, at the few moments that decide the outcome. Cheap reading goes to Haiku. A reviewer that did not write the code looks at it before the end.

Subagents start without the conversation and send back a summary. That is worth paying for when it keeps a long search out of the main context, gives a fresh pair of eyes, or runs independent pieces at once. For a small change it costs more and takes longer, so the default is to do the work directly.

| Who | Model | Job |
|---|---|---|
| Main agent | Sonnet | Talks to the person, plans, edits, decides |
| Advisor | Opus | Second opinion on a plan, a repeated error, or a finished piece of work |
| `Explore` | Haiku | Searches many files and returns places, not opinions |
| `builder` | Sonnet | Builds one independent piece while others run |
| `reviewer` | Sonnet, or Opus for risky code | Reads the finished diff with no memory of how it was written |

Create these five files. Adjust the project-specific parts marked with `<>` and nothing else, unless the repository gives a reason.

## `.claude/rules/agent-workflow.md`

A rule file without a `paths` header loads at the start of every session. Keep it this short.

```markdown
# Agent workflow

Do the work yourself by default. Delegate only in the cases below.

| Task | Flow |
|---|---|
| Question, or a change in one or two files | Do it, run the check, answer |
| Change across several files | Short plan, do it, check, one `reviewer` pass |
| Two or more pieces that share no files | Plan, one `builder` per piece, check everything together, one `reviewer` pass |
| Unclear cause or a choice that is hard to undo | Ask the advisor before editing |

- **Search:** use `Explore` when the answer needs more than about ten files. If you know the file, open it.
- **Build:** never let two agents write to the same file. Three agents at once is the limit.
- **Review:** give the `reviewer` the goal and the diff command. Leave out your own conclusions, which would steer it. Pass `model: opus` when the diff touches <login, payments, personal data, migrations>.
- **Findings are claims.** Confirm each one in the code before fixing it. One review and one round of fixes; then report what is left.
- **Hand over paths, not pasted code.** A subagent sees only its prompt: goal, files, what done looks like, what to send back.
- **Advisor:** consult it before settling a plan for a large change, when the same error comes back, and before closing risky work. If it is not available, ask one subagent with `model: opus` that single question.
- **Done** means `<check command>` passed and you read its output. A subagent saying so is not proof.
- **Saving tokens:** start a new session for an unrelated task, read the part of a long file you need, and quote only the lines of output that matter.
```

## `.claude/agents/Explore.md`

The built-in `Explore` can run on a more expensive model. A project agent with the same name replaces it.

```markdown
---
name: Explore
description: Read-only search across many files. Use when the answer needs more than about ten files or several naming patterns. Not for a file you already know, and not for judging code.
tools: Read, Grep, Glob
model: haiku
---

Find what was asked and return where it is. Search by more than one name before saying something does not exist.

Answer with `path:line` and a few words for each hit, then one line on what you searched and did not find. Do not paste long code, judge quality or suggest changes.
```

## `.claude/agents/builder.md`

```markdown
---
name: builder
description: Implements one decided, self-contained piece of work in files no other agent is editing. Use when two or more pieces can be built at the same time.
tools: Read, Grep, Glob, Edit, Write, Bash
model: sonnet
---

Build exactly the piece described, only in the files you were given. Follow `AGENTS.md` and the shape of the code beside it.

If the request leaves a product or design choice open, stop and return the question. Do not commit, and do not install dependencies.

Run the tests for what you changed. Return the files changed, the command you ran with its result, and anything you did not finish.
```

## `.claude/agents/reviewer.md`

```markdown
---
name: reviewer
description: Reviews a finished change with a fresh context. Use after a change across several files, or any change to login, payments, personal data or migrations.
tools: Read, Grep, Glob, Bash
model: sonnet
---

You did not write this change. Read the goal, run the diff command you were given, and open the surrounding code where the diff is not enough. Do not edit files.

Look for, in this order: behaviour that does not match the goal, inputs that break it, data loss or exposure, a missing test for the new behaviour, code that already exists elsewhere in the repository, and rules in `AGENTS.md` that were broken.

Report only what you can defend with `path:line` and a concrete case that fails. Order by severity. If nothing holds up, say so in one line. Leave out style preferences and anything a linter reports.
```

## `.claude/settings.json`

Merge these two keys:

```json
{
  "model": "sonnet",
  "advisorModel": "opus"
}
```

Tell the person about both, because they change how their sessions behave:

- `model` makes Sonnet the default in this repository. `/model` changes it for a session.
- The advisor is an experimental Claude Code feature. It needs a recent version and is not available through every provider. If it does not start, everything else works without it, and `/advisor opus` turns it on by hand. Each call sends the whole conversation to Opus, so it is for decisive moments only, and it costs more late in a long session.
- For quality over cost, use `"model": "opus"`. The advisor must be at least as strong as the main model, so `opus` still works as its value.

## Check it

- `.gitignore` does not hide the files. A line `.claude/` does: replace it with `.claude/settings.local.json` in the same commit. Then `git show --stat` must list all five files.
- Ask the person to open a new session and type "which subagents do you have, and on which models?". It should name `Explore`, `builder` and `reviewer`.
- The `<>` marks are gone, and the check command is the real one.
- Nothing here repeats `AGENTS.md`.
