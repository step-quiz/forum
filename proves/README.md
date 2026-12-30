# Tests

## Quick: `node proves/comprova.mjs`

Syntax, files that the page asks for and do not exist, secrets, `VERSIO`, links of the e-mail templates, and the unit tests of the text
parser and the dates (`text.test.mjs`). One second, nothing to install. GitHub runs it before publishing a ZIP and on every push.

## Whole journey: `proves/e2e/banc.sh`

Several real browsers at once (Chromium through Playwright) against a local Supabase, some 125 checks in about a minute: entry through the two doors,
invitations, forgotten password, problems, live comments, bin, images (button, paste, drop, and people trying to get in), rights tried directly against the API, two people editing the
same thing, lost connection, 360 px, dark theme, console errors.

Needs Linux x86-64 with `postgresql-16`, Node ≥ 20 with its headers, a C compiler and Python with `playwright` and its Chromium. It downloads the rest once into `/tmp/forum-banc`
(variable `BANC`).

| | |
|---|---|
| `./banc.sh` | Clean database, servers and tests |
| `CAPTURES=/tmp/cap ./banc.sh` | Also saves a screenshot of every screen: look at them after touching the styles |
| `./banc.sh engega` | Only the servers, at http://localhost:8080 with an empty database |
| `FASES=1 ./banc.sh engega` | The new site with the database of phase 1 only |
| `./banc.sh atura` | Stops everything |
| `ABANS_SQL="…" ./banc.sh engega` | Runs that SQL before ours, to imitate a project that is not new |

What is real and what is not:

| Piece | In the bench |
|---|---|
| Auth, Data API | The same programs that Supabase uses, official binaries (versions at the top of `banc.sh`), configured as `README.md` says |
| Database | PostgreSQL 16. Role `postgres` with the privileges it has in Supabase: no superuser, bypasses RLS |
| Cloudflare Pages | `porta.mjs` applies `_headers` as Cloudflare does |
| Storage | The real server, run from its source (tag at the top of `banc.sh`) with the files in a folder. It asks for Node 26, which comes from npm |
| Edge Function | The real file, run by Deno (what Supabase uses), called as Claude calls it. The gateway in front of it is not there |
| Realtime | **Imitated** in `porta.mjs`: same messages, and each person receives only what their role can read |
| Google | **Imitated** by a false GitLab: the same path inside Auth, another provider |
| E-mail | A local server keeps the messages, and the test opens their links |

`porta.mjs` also answers `/__correus` (messages sent), `/__qui?email=…&name=…` (who will enter with the false provider),
`/__versio?n=9` (pretends a newer version) and `/__talla` (cuts the live connections).

If something fails: `/tmp/forum-banc/*.log`.
