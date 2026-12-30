# forum — Fòrum de problemes

Private forum where maths teachers of one school publish problems and discuss them. One thread is one problem.
Live at https://forum.step-quiz.net. Interface in Catalan.

Status: in use since 30 December 2026, with the AI («Maryam») commenting every night. Images need `sql/fase-4.sql`; until it is applied, the
button answers with a sentence that says so and everything else works. What is pending: [`TODO.md`](TODO.md).

Static site, vanilla ES modules, no build, no dependencies to install: Cloudflare Pages publishes every commit of `main`.
The server side is a Supabase project (Postgres + Auth + Data API + Realtime + Storage) plus one Edge Function of ours, the door of the AI.

## Map

| Path | What it is |
|---|---|
| `index.html` | The only page. Loads KaTeX and supabase-js (classic scripts, `defer`) and `js/app.js` (module) |
| `js/config.js` | Project URL and publishable key. Both are public. The only file that ties the site to a project |
| `js/versio.js` | `VERSIO`, an integer raised in every delivery |
| `js/app.js` | Start-up, session, hash routes, top bar, notices, «new version» and «sign-ups are open» strips |
| `js/dades.js` | Every call to Supabase. Turns every error into a sentence to show (`explica`). Realtime (`escolta`) |
| `js/text.js` | Text format: `analitza()` is a pure parser, `posaText()` / `posaTitol()` make DOM nodes |
| `js/dom.js` | `h()` (element builder), `camp()` (label + control + help), `creix()` (growing textarea) |
| `js/temes.js` | Vocabulary of topics (six curriculum «sentits» + 47 topics with synonyms), fuzzy search, courses and stages. Pure functions. Add a topic = add a line |
| `js/etiquetes.js` | The two tag fields of the editor: `campCursos()` (toggles) and `campTemes()` (combobox) |
| `js/imatges.js` | `ambImatges(area, ctx)`: button, paste and drop on a textarea; redraws the picture smaller before uploading it |
| `js/lletra.js` | Letter size of each person (`--pas` on `<html>`, kept in `localStorage`) |
| `js/temps.js`, `js/esborranys.js` | Relative dates; drafts in `localStorage` |
| `js/vistes/*.js` | One module per screen. Each exports a function `(arrel, …, ctx)` that paints and may return a clean-up function |
| `js/package.json` | Only `"type": "module"`, so that Node checks the syntax of the modules. Nothing to install |
| `css/estil.css` | All styles. Colours are custom properties, with a dark set under `prefers-color-scheme` |
| `sql/fase-1.sql` | The whole database of phase 1. Run once, in a new project, in the SQL Editor |
| `sql/fase-2.sql` | What phase 2 adds: switch and log of the AI, the two functions it can call, visits of each person |
| `sql/fase-3.sql` | The AI is called Maryam: `pendents_ia()` again, with `@Maryam` instead of the first name it had |
| `sql/fase-4.sql` | Images: a private Storage bucket and its two policies |
| `sql/fase-5.sql` | Several courses and topics per problem: new `check` on `curs` and `tema` |
| `supabase/functions/maryam/index.ts` | Edge Function: an MCP server with two tools. Pasted by hand in the dashboard. Plain JavaScript in a `.ts` file |
| `ia/encarrec.txt` | The prompt of the scheduled task, in Catalan. The task holds a copy: change both |
| `correus/*.html` | Bodies of the two e-mails that Supabase Auth sends. They are pasted by hand in the dashboard |
| `vendor/<name>-<version>/` | KaTeX, supabase-js (UMD) and fonts, self-hosted. The version is in the folder name because they are cached for a year |
| `_headers` | Cloudflare Pages headers: cache rules and a strict Content-Security-Policy |
| `proves/` | Tests: [`proves/README.md`](proves/README.md) |

Routes (hash): `#` list · `#p/ID` problem · `#edita/ID` · `#nou` · `#paperera` · `#compte` · `#docents` (administrators) ·
`#contrasenya/TOKENHASH` (link of the e-mails).

## Behaviour

- **Who gets in.** Only addresses registered beforehand by an administrator in the Supabase dashboard. Two doors to the same
  account: Google, or e-mail and password. The first person registered is `admin`, the rest `docent`. The Google button
  appears by itself when the provider is enabled in Supabase (read from `/auth/v1/settings`, public).
- **Courses and topics.** Several of each. «ESO» and «Batxillerat» are stages: choosing one clears its courses and the other way round; filtering by a course also
  finds the problems of its stage. Topics are suggested from `js/temes.js`; a new one can be created, as the last option. Filtering by a «sentit» finds its topics.
- **Problems.** Title (formulas allowed), courses, topics, statement, answer, solution. Author and administrators edit; everybody
  reads and comments. Answer and solution appear when each person ticks «Mostra la resposta» / «Mostra la resolució». Two people editing at once: the second save is refused and keeps its
  text (`versio`). Nothing is deleted: the bin (`tret`) can be undone by the author or an administrator.
- **Comments.** The author edits and removes their own; administrators remove any. A removed comment leaves an empty row
  («Comentari eliminat») and can be restored by whoever removed it.
- **Images**, in statements, solutions and comments: button, paste or drop. The text keeps `[imatge:ID]`, or `[imatge:ID petita]` / `[imatge:ID gran]`;
  several on one line go side by side. A click opens it whole. Only signed-in members can see them.
- **Next and previous** follow the list as it was left, with its search and filters.
- **Live.** Lists and open problems refresh by themselves, also after losing the connection or waking the computer. Where the network blocks
  WebSockets, they look for news every 30 seconds.
- **Text.** Paragraphs, `- ` and `1. ` lists, `**bold**`, `*italic*`, `` `code` ``, links, `$…$` and `$$…$$` (also `\(…\)`, `\[…\]`).
  In formulas, a comma between two digits is decimal (`2,5`); with a space it is a list (`(2, 5)`). Extra macros: `\Q`, `\C`, `\mcd`, `\mcm`.
- **The AI.** Every night at 04:17 a scheduled task of the owner's Claude account reads what is new and comments, or keeps silent. It signs as «Maryam»
  with the label «IA». `@Maryam` in a comment asks for an answer. «Docents» has the off switch and the last things it did, with the reason.
- **New for me.** «Nou» (never opened) and «Novetats» (something moved since I last opened it) in the list, with a filter. Inside a problem, «Nou» on each
  comment written by others since the last visit.
- If phase 2 is not in the database, the site hides both things and works as before.
- **Going back** from a problem returns to the same point of the list.
- **Letter size.** «El teu compte» → one step smaller, normal or one step bigger, per person and browser. A step is 1 px for sizes under 17 px and 2 px from 17 up.
- **Drafts.** Whatever is being written survives closing the tab. Signing out erases it, because staff-room computers are shared.

## Database

Tables: `persones` (profile of each `auth.users` row, made by trigger), `problemes`, `missatges` (comments; `es_ia` reserved for
phase 2), `paperera` (text of removed comments, not reachable from the site). `problemes.comentaris` and `problemes.tocat` are
maintained by trigger.

Rights: `anon` has none. `authenticated` has column-level grants plus RLS that asks `soc_dins()` (registered and active) on every
row, so stopping someone's access takes effect at once even with an open session. What needs more goes through
`security definer` functions: `posa_nom`, `llista_docents`, `canvia_docent`, `treu_missatge`, `recupera_missatge`.

Phase 2: `ia` (one row: `encesa`, `darrera_passada`), `lectures_ia` (each reading of a problem by the AI and how it ended), `visites`. Functions for the
site: `encen_ia`, `darreres_ia` (administrators), `he_vist`. Functions for the AI, executable only by `service_role`: `pendents_ia`, `respon_ia`.

Phase 4: Storage bucket `imatges` (private, 3 MB, webp/png/jpeg). Members read and add; nobody changes or deletes from the site.

## Supabase settings that the site relies on

They live only in the dashboard. If something fails after months of working, compare with this table first.

| Dashboard | Value | Why |
|---|---|---|
| Authentication → Sign In / Providers → *Allow new users to sign up* | **off** | Otherwise anybody can register and read everything. The site shows a red strip to administrators while it is on |
| … → Google | Client ID and secret of a Google Cloud OAuth client; redirect `https://REF.supabase.co/auth/v1/callback` | Sign-in with Google |
| Authentication → URL Configuration | Site URL `https://forum.step-quiz.net` (no final slash); redirect URL `https://forum.step-quiz.net/**` | Links of the e-mails; return from Google |
| Authentication → Emails → SMTP Settings | Custom SMTP | The built-in sender only writes to members of the Supabase organisation, a few messages per hour. Templates cannot be edited on the free plan without custom SMTP |
| Authentication → Emails → *Invite user* | `correus/invitacio.html`, subject «Ja pots entrar al fòrum de problemes» | Registering someone |
| Authentication → Emails → *Reset password* | `correus/contrasenya.html`, subject «La teva contrasenya del fòrum de problemes» | «És el primer cop o he oblidat la contrasenya» |

| Edge Functions → `maryam` → *Verify JWT with legacy secret* | **off** | The function checks its own key. The editor deploys it on |
| Edge Functions → Secrets → `CLAU_MARYAM` | Random key, 32 characters or more | The same one is in the Claude connector. To change it, change both |

Outside Supabase, in the owner's Claude account: the custom connector «Maryam» (`https://REF.supabase.co/functions/v1/maryam`, API key as
`Authorization: Bearer`) and the scheduled task that uses it.

Register a teacher: Authentication → Users → *Add user* → *Send invitation*. (Or *Create new user* with *Auto confirm user?* ticked:
no e-mail is sent and the person uses «És el primer cop…».)

The free plan pauses a project after a week with little activity. It is resumed from the dashboard («Resume project»), with nothing lost,
for up to one year.

## Tests

`node proves/comprova.mjs` (syntax, broken links between files, secrets, text parser; no installation) and
`proves/e2e/banc.sh` (real browsers against a local copy of Supabase's own Auth server, Data API and Storage).
What is **not** covered by any test: a real Supabase project, real Google sign-in, the real Realtime server, real e-mail delivery.

## Deliver

As in every Step Quiz site: a ZIP uploaded to `_uploads/`. `unzip-upload.yml` runs `proves/comprova.mjs` before committing, and a
failure publishes nothing. If the delivery includes SQL, the order is: SQL first, pages after.
