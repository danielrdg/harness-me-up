# Cleanup

Agents copy what they see. A useless comment, a second version of a helper or a swallowed error will show up again in the next generated file, and each one costs tokens every time it is read. That is the reason to clean. Taste is not.

The mistakes are not equal. A useless comment left behind is noise. A useful one deleted is knowledge lost, and no test will tell you. When in doubt, keep it.

## Comments

Classify each one, in this order. The first match decides.

**Keep** if it carries something the code cannot show:
- the failure a guard prevents ("the list arrives empty before login, and the total crashes");
- a unit, scale, time zone, limit, or legal or business rule;
- a required order, or something that must not happen twice;
- a workaround for someone else's bug;
- a TODO that says what must happen before it can go;
- public documentation that adds to the signature: side effects, errors, contracts;
- a licence header.

**Never touch** comments that a tool reads: `eslint-disable`, `@ts-expect-error`, `# noqa`, `# type:`, `// @vitest-environment`, `/// <reference`, shebangs, JSDoc types in checked JavaScript, doc-generator and coverage markers. Removing one changes behaviour.

**Remove** if it is:
- a repeat of the next line ("// increment counter", "// return the user");
- the story of a change ("now uses the new API", "fixed bug", "added null check");
- code that was commented out;
- a section banner or an emoji divider;
- a TODO with no content ("// TODO: improve");
- a note from a chat ("// as requested", "// rest of the code stays the same").

Before removing a comment as a repeat, point to the words in the code that already say it. If you cannot, it stays.

A comment can be half useful. Keep the fact and drop the story: "Fixed: gateway sends duplicates, so this must stay idempotent" becomes "The gateway sends duplicates, so this must stay idempotent".

When done, read the diff and confirm that only comments and blank lines changed, then run the check.

## Slop

Look for these while reading. Report each with `file:line`.

| Sign | What to do |
|---|---|
| `IMPLEMENTATION_SUMMARY.md`, `FIXES.md`, `CHANGES_FINAL.md` and other status reports | Move any lasting fact to the right doc, then delete |
| `Component2.tsx`, `utils_new.py`, `old/`, `backup/` | Find which one is used, then delete the other |
| The same helper written in several places | Keep one, point the callers to it |
| `catch` that hides the error, returns an empty value or only logs | Let it surface, or handle it where a person will see it |
| Placeholder that looks real: fixed return values, fake data, "coming soon" in a live path | Report it. Never delete a feature the person may think works |
| Files, exports and dependencies nobody uses | Confirm by search, including dynamic use, then delete |
| A wrapper, option or abstraction with one caller | Inline it, if a test covers it |
| `any`, ignored type errors, disabled lint rules | Fix the small ones and list the rest |
| Debug output left in product code | Delete |
| The same concept under different names | Ask which name wins, then rename |

Two findings go to the top of the report, whatever the level of the cleanup: a placeholder the person may believe is finished, and an error hidden in a flow that saves data or takes money.

## Limits

- Behaviour stays the same. A bug found here is reported, and fixed only if the person picks it.
- Without a test or a build that covers the code, limit the work to comments, unused files and status reports.
- One kind of cleanup per commit, so any of them can be undone alone.
