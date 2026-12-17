# Rubric

One question decides the level: if only this change were made, would the next agent session go differently?

- **Critical:** yes, from the first prompt. The agent would otherwise work from nothing, from something false, or near something it can destroy.
- **High:** yes, as soon as the same kind of task comes back. It turns a mistake someone has to spot into one the machine reports.
- **Medium:** it saves reading and confusion over time.

Order items inside a level by effect divided by effort. The level comes from the evidence, so move an item when the repository justifies it and say why.

## Critical

| Item | Evidence that it applies | Done when |
|---|---|---|
| Wrong instructions | An instruction file names a command that fails, a path that is gone, or a rule the code contradicts | Every claim left in the file is true |
| `AGENTS.md` | Missing, or generic enough to fit any project | Under 100 lines for a small project, every command in it was run, every rule points to this code |
| `CLAUDE.md` pointer | `AGENTS.md` exists or is being created, and Claude Code would not load it | `CLAUDE.md` imports it and holds nothing else that repeats it |
| One check command | No single command says pass or fail | One command runs what exists (types, lint, tests, build) and exits non-zero on failure |
| Open door | Someone outside can read or change other people's data, act as someone else, or spend the owner's money (`security.md`) | Each hole is closed and has a test that fails without the fix |
| Exposed secret | A key, token or password in a tracked file, or an env file git does not ignore | The value is out of the tracked files, the ignore rule exists, and the person has the steps to rotate it |
| Reach into production | A local script, config or default points at live data | The default is local, or the agent's permissions deny that command |

Order inside this level: open door, exposed secret, wrong instructions, reach into production, `AGENTS.md` with its pointer, check command. A status report that claims finished work that does not exist counts as a wrong instruction.

A key written in the code is an exposed secret until the person says it is fake. Do not downgrade it because of how it looks.

A check command can start small. With no tests and no linter, type-check plus build is already a signal. Do not add tools inside this item; those are separate items below.

## High

| Item | Evidence that it applies | Done when |
|---|---|---|
| Test of the main flow | The thing the product exists to do has no test | One to three tests cover it, they run in the check command, and breaking the code on purpose makes one fail |
| Lint, format or types | None configured, and the reading found errors one of them would catch | The tool is configured, passes, and runs in the check command |
| Agent workflow | You are running in Claude Code, or the repository has a `.claude` folder, and no model or delegation setup exists | The files in `orchestration.md` exist and `AGENTS.md` is not repeated in them |
| Permissions | No shared settings, or settings that allow everything | Verified safe commands are allowed; secret files and destructive commands are denied |
| Folder instructions | Two parts of the repository follow different rules, such as a web app and an API | The nested `AGENTS.md` holds only what differs from the root |
| Security that half exists | A protection present in some routes and missing in others, a default secret, passwords stored badly, no limit on login attempts, a dependency with a known hole the code reaches | Fixed with a test, and `AGENTS.md` says how new routes stay protected |
| Undeclared or missing dependency | An import that is not in the manifest, or a package that does not exist in the registry | Imports and manifest agree |

The agent workflow is always offered when its evidence applies, and it is the one described in `orchestration.md`, so read that file before describing it. In a project with few files, offer it last in this level and say that it starts to pay off as the project grows. Leave it out only for a finished library of one or two files.

Pick the test tool the stack already points to. Add a dependency only as part of an item that names it, so the person knows what they are accepting.

## Medium

| Item | Evidence that it applies | Done when |
|---|---|---|
| Comments | Comments that repeat the code, narrate a change or hold dead code | `cleanup.md` applied, and the diff touches only comments |
| Slop | Copies, dead files, swallowed errors, leftover status reports | `cleanup.md` applied in small commits, check still passing |
| Oversized file | One file that most tasks must open and that holds unrelated jobs | Split by job, with no change in behaviour |
| `docs/CONTEXT.md` | Domain terms or relations between parts that the code does not explain | It describes, and gives no orders |
| Decision record | A choice that looks like a mistake and has a reason the person can state | One short file per decision, with the reason in their words |
| README | Missing, or a framework's default | A person can install and run the project by following it |
| CI | The check command exists and the remote is GitHub, GitLab or similar | CI runs the same check command |
| Hardening | Security improvements with no path to harm found | Applied where small, listed where not |
| Ignored files | Build output or local files in git | Out of git and in `.gitignore` |

Splitting files and merging copies change code. Propose them only with a check command in place, and say "no test covers this" when that is true.

## Markdown files to consider

Go through this list in every report and say yes or no to each. More files mean more to keep true, so the default is no.

| File | Create when | Skip when |
|---|---|---|
| `AGENTS.md` | Always | Never |
| `CLAUDE.md` | Always, as a pointer | The team rules out Claude Code |
| `README.md` | Missing or a template | It already gets a person running |
| `<folder>/AGENTS.md` | That folder has its own rules or commands | It would repeat the root |
| `docs/CONTEXT.md` | There is domain knowledge the code cannot show | The project fits in one sentence |
| `docs/decisions/` | There is at least one real decision to record | It would open empty |
| `docs/DESIGN.md` | There is a UI with tokens or components worth reusing | There is no UI, or the styles have no pattern yet |
| `.claude/rules/agent-workflow.md` | The person uses Claude Code | Other agents only |

Never write a decision, a reason or a number you were not given and did not find. Ask, or leave it out.
