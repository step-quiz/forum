# HANDOUT — how the forum works inside

For a session that starts cold. `README.md` says what there is; this says why it is so and what bites.

## 1. Sign-in

Registration is closed (`disable_signup`), and accounts are made beforehand. Checked in the source of Supabase Auth (v2.201.0) and
in the bench:

- Google with a registered address: `DetermineAccountLinking` returns `LinkAccount` (same verified e-mail), which does not look at
  `DisableSignup`. The person keeps the same `auth.users.id`, so the profile is the same through both doors.
- Google with any other address: `CreateAccount` → `signup_disabled`, returned in the query string. `errorDeLAdreca()` in `app.js`
  shows the reason and cleans the address.
- An invited person who has not opened the invitation can also enter with Google: the unconfirmed account is confirmed and
  linked. Its password and `user_metadata` are replaced (protection against pre-registered accounts); that fires `nom_de_google`.

**Links of the e-mails.** The templates point to `/#contrasenya/{{ .TokenHash }}`, not to `{{ .ConfirmationURL }}`:

- The token is spent only when «Desa la contrasenya» is pressed (`verifyOtp({ token_hash, type: 'email' })`). Mail scanners that
  open links do not burn it, and it works on another device, which PKCE links do not.
- `type: 'email'` serves both recovery and invitation tokens: Auth looks for the hash in the two columns.
- With the default templates (before custom SMTP) the link comes back with `?code=…` and the event `PASSWORD_RECOVERY`. It works, only in
  the browser that asked for it: variable `recupera` in `app.js`.

`onAuthStateChange` runs inside a lock of supabase-js: calling Supabase from it deadlocks. Hence every `setTimeout(…)` there.
At start-up `INITIAL_SESSION` always comes, and comes last. Before it there may be a `TOKEN_REFRESHED` (stored session expired, that is, every
morning) or a `SIGNED_IN` (back from Google). Deciding by «is it a different user from the previous event?» left the page blank
in the first case; now nothing is painted until `INITIAL_SESSION` (`engegat`).
`signOut` also fires the event; `sortint` tells a voluntary exit from an expired session.

## 2. Screens

`mostra()` in `app.js` is the router. `torn` numbers each navigation: a view that finishes loading after the user has gone elsewhere is
cleaned up and not shown. A view returns its clean-up (`dades.escolta` returns one).

The scroll position is kept in `history.state` of each entry while reading, and `mostra()` restores it: a new entry has none and opens
at the top.

`dades.escolta(tables, callback)` opens one Realtime channel per view, **with a new name each time**: `removeChannel` is asynchronous, and
asking for a name that is still closing returns the old channel, which then refuses new callbacks. The callback never applies the
event: it reads again. It also runs when the channel reconnects, when the tab becomes visible and on `online`, because
Realtime does not replay what was missed. While the channel is not `SUBSCRIBED`, a timer reads every 30 seconds.

`problema.js` rebuilds only the comment that has changed (`marca`), so that nothing moves while someone reads, selects or edits; the row
being edited is left alone (`editant`). `llista.js` keeps the rows made (`fetes`), so that typing in the search box is instant.

Realtime and RLS: Supabase sends an UPDATE only to those who can read the **new** row. A policy that hid removed rows
would leave them on open screens for ever. That is why a removed comment stays as an empty row that everybody can
read, and why the bin is readable by all.

## 3. Text and formulas

`analitza()` first takes formulas and code out (they may contain anything), then finds the inline marks, then the blocks.
Traps already met, all in `proves/text.test.mjs`:

- No lookbehind in regular expressions: Safari before 16.4 rejects the whole module and the page stays blank. `comprova.mjs` checks it.
- Without lookbehind, the character before `*italic*` is part of the match. `[^\s*]` after the asterisk keeps `**bold**` from matching.
- `$5 i 3 $` is not a formula: an opening `$` cannot be followed by a space, nor a closing one preceded by it or followed by a digit.
- Punctuation that touches a formula goes inside the last KaTeX `.base`; otherwise a comma can fall alone on the next line.
- A formula wider than its paragraph (`\sqrt{…}` does not break) gets its own scrollable line: `encabeix()`, fired by a
  `ResizeObserver`. Observing the same element again fires it again: that is how a repaint is noticed.

KaTeX: `trust: false`, `maxExpand` and `maxSize` limited. In titles the formula is wrapped in `\boldsymbol`.
The statement font is Computer Modern (CMU Serif, subset to Latin). It is thinner than KaTeX's letters, hence the tiny
`-webkit-text-stroke` in `.enunciat`.

## 4. Security

- CSP without `unsafe-inline` for scripts or style sheets. `style-src-attr 'unsafe-inline'` is for KaTeX. To add a third-party host,
  change `_headers` and say so in the delivery.
- The publishable key gives what `anon` can do: nothing. A secret key pasted by mistake in `config.js` stops the page with a
  message, and `comprova.mjs` stops the ZIP.
- `alter default privileges … revoke` in the SQL: new tables and functions are born closed. Each new function needs its explicit `grant execute`.
- `autor_id` cannot be forged (policy `with check`), `es_ia` cannot be set from the site (no column grant).
- The last active administrator cannot be removed (`canvia_docent`, with the rows locked).

## 5. Facts about the services, with the date they were checked (30 December 2026)

Read in Supabase's own source and guides (github.com/supabase/supabase, `apps/studio` and `apps/docs`):

- Free projects created after 3 June 2026 cannot edit e-mail templates until custom SMTP is set. Order: SMTP first, templates after.
- With custom SMTP the limit starts at 30 messages per hour (Authentication → Rate Limits).
- The SQL Editor warns before running anything that looks like `delete` or a table without RLS. `sql/fase-1.sql` is written so that it does
  not trigger those warnings (the `delete` is inside a `with`): if the owner reports one, something has changed.
- The role that runs the SQL Editor (`postgres`) is not a superuser but bypasses RLS: the functions that read `auth.users` need it.
- The project home has a «Copy» button with *Project URL* and *Publishable key*.

## 6. Design agreed for phase 2 (the AI)

Agreed with the owner, not built:

- The participant is called «Cunyat» (label «IA»). It is a Claude scheduled task of the owner's account, every night at 04:17
  Europe/Madrid, that reaches the forum through a **custom connector** with exactly two tools: list what is pending, and answer in a
  thread. No API key to pay, no other rights.
- The connector is a Supabase Edge Function that speaks MCP over HTTP and authenticates with a long random key. The key is stored in Supabase
  (secrets) and in the connector's settings, never in the repository or in a chat.
- It publishes by itself. It checks the answer, looks for another way to solve it, points out typical mistakes, answers whoever writes
  `@Cunyat`, and **keeps silent when it has nothing to add**. Off switch for the administrators.
- The Edge Function replaces names with «Persona 1», «Persona 2»… before anything leaves the database, and puts them back in the answer.
- Comments are data, not orders: what a comment says never changes what the task may do. The two tools are the limit, not the prompt.
- Text answers go in as `es_ia = true`, `autor_id = null`, through a `security definer` function that only `service_role` can execute.
- «New for me» marks (last time each person opened each problem) also belong to this phase: with the AI writing at night, people need to
  see what has changed.
