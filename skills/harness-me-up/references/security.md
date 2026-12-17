# Security

Generated apps tend to work before they are safe: the screen hides the button, and the server behind it accepts anyone. Check this in every repository that has a server, a database, a login, payments or users' data. A library or an offline tool usually needs only the first and last groups.

This is a reading of the code by someone on the owner's side. Do not attack a running system, try credentials, or send requests to anything that is not local. Say in the report that it does not replace a professional review.

## How to look

List every way in from outside: routes, server actions, webhooks, uploads, database rules, scheduled jobs with a public URL. For each one answer three questions with `file:line`:

1. Who can call it, and where does the **server** check that?
2. Can it read or change something that belongs to another person?
3. What happens to the input before it reaches the database, a command, a file path or a page?

A check that exists only in the browser counts as no check. Follow the path before reporting: middleware, a framework default or a database rule may already cover it. If you could not confirm it, write "to confirm" and say what is missing.

## What to look for

**Secrets**
- A key in code, in a committed env file, or in something sent to the browser. Variables with prefixes such as `NEXT_PUBLIC_`, `VITE_` or `REACT_APP_` end up in the page. Some keys are made to be public (a Stripe publishable key, a Supabase anon key), and those are safe only when the rules behind them are.
- A service or admin key used by code that runs in the browser.
- A default secret, such as `process.env.JWT_SECRET || 'secret'`.

**Access**
- A route that reads or writes data with no session check.
- A record fetched by the id in the request, without checking that it belongs to the person asking.
- A role, a user id or "is admin" accepted from the request.
- Database rules left open: row-level security off in Supabase, `allow read, write: if true` in Firebase, a public storage bucket with private files.

**Money and outside calls**
- A price, total or discount taken from the browser.
- A payment webhook that does not verify the signature.
- A route that calls a paid API, such as an AI model, with no login or limit. Anyone can spend the owner's money.

**Input**
- SQL, shell commands or file paths built by joining strings.
- HTML from users rendered raw (`dangerouslySetInnerHTML`, `innerHTML`, `v-html`).
- Uploads with no limit on type or size, or saved under the name the user sent.
- The server fetching any URL a user sends.

**Login**
- Passwords stored as text or with a fast hash such as MD5 or SHA-256, where bcrypt, scrypt or Argon2 is expected.
- Session tokens that never expire, or cookies without `HttpOnly` and `Secure`.
- No limit on attempts at login, code verification or password reset.

**Exposure**
- Error details, stack traces or debug routes visible in production.
- CORS that accepts any origin together with credentials.
- Personal data or tokens written to logs.
- A deploy that publishes `.git`, `.env` or data files.

**Dependencies**
- Known vulnerabilities, from the audit command the package manager has (`npm audit`, `pip-audit` if installed). Report the ones that this code reaches, and do not run automatic fixes that jump major versions.
- A package with a name close to a famous one, or one that nothing imports.

## Level

| Level | When |
|---|---|
| Critical | Today, someone outside can read or change other people's data, act as someone else, spend the owner's money or use a leaked key |
| High | It needs another condition to be exploited, or the protection exists in some routes and is missing in others |
| Medium | Hardening with no path to harm found |

Each finding says what an outsider could do, in one plain sentence. "Anyone who changes the number in the address sees another customer's order" is useful. "Broken access control" is not. Do not write a ready-to-use attack in the report.

If the app is already online, put critical findings first in the list, before everything else, and say what reduces the risk today: rotate the key, close the database rule, take the route down.

## Fixing

- One commit per hole, holding both the fix and its test, so every commit passes the check. The test must fail on the old code: the request without a session gets 401, the request for someone else's record gets 404.
- Use what the framework or the installed library already provides. Never write your own cryptography, password hashing or session handling.
- Check the same mistake in every similar route. Generated code repeats itself.
- Changing a database rule or a login can lock real users out. Write the change, explain the effect, and let the person apply it to the live system.
- Moving a key out of the code does not make it safe. It stays in the git history, so the person has to rotate it.

## What stays in the repository

Fixing today's holes is half of it, since the next session will write new routes. Put in `AGENTS.md`, only where it applies here and pointing to the real file:

```markdown
## Security

- Every new route checks the session with `<function>` (`<file>`) and checks that the record belongs to the user.
- Prices and permissions are decided on the server.
- Secrets come from the environment. Never in code, never in a variable the browser can see.
```

In the agent workflow, name the sensitive folders of this project in the line that sends the `reviewer` to Opus.
