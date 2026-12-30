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

**Look.** Chosen by the owner with a configurator on 30 December 2026: cards on grey, light top bar, course and topic as coloured labels, LaTeX letter
for titles and statements. Fields are white outside the cards and tinted inside. `.tast` (list) shows the first paragraph cut at two lines.

Letter sizes were also chosen by him, one by one, the same day; dates (`.quan`) and help texts are 13 px on purpose.
Every `font-size` is `calc(Npx + var(--petit))` if N < 17 or `calc(Npx + var(--gran))` from 17 up: a new rule in plain px would not follow the size each person chooses.
The word «Treu» was replaced by «Elimina» at his request, although it can be undone; the SQL names (`treu_missatge`, `tret`) stay.

**Tags.** `curs` and `tema` are still text columns, comma-separated (`2n ESO, 3r ESO`), so everything that reads them (triggers, `pendents_ia()`, old rows) did not change.
Hence no commas inside a topic. The owner's worry is granularity («400 different tags»): the list is closed on purpose and creating comes last. `cerca()` ranks: name, synonyms,
then typing errors (Damerau distance to a prefix, by length); a word that matches nothing discards the topic. Sentits of each topic follow decrees 175/2022 (ESO) and 171/2022
(Batxillerat): derivatives and integrals belong to «mesura» there, and Pitàgores to «mesura» and «espacial». Without `fase-5.sql`, one course and one topic still work.

**Images.** `text.js` knows nothing about servers: `app.js` gives it `dades.imatge` through `usaImatges()`. That function returns a `blob:` address, or a
promise the first time; the previews repaint at every key, and a promise each time would make the picture blink. Traps:

- The bucket is private, so `<img src>` cannot point to it: the picture is downloaded with the session and shown from memory (`blob:` in the CSP).
- Every picture is redrawn on a canvas before uploading: 1,600 px at most, white background (a transparent drawing vanishes in the dark theme), and no EXIF,
  which in a phone photo carries the place. Safari cannot write WebP and returns a PNG without complaining: the type of the result is checked.
- Word and Excel put on the clipboard the text and also a picture of the text. If there is text, the text wins.
- Forms wait for `acabades()` before reading the textarea: pressing «Envia» while a picture goes up must not lose it.
- Editing a problem never deletes its old pictures. To delete one for real (say, a pupil's name in it): Supabase dashboard → Storage → `imatges`.

## 4. Security

- CSP without `unsafe-inline` for scripts or style sheets. `style-src-attr 'unsafe-inline'` is for KaTeX. To add a third-party host,
  change `_headers` and say so in the delivery.
- The publishable key gives what `anon` can do: nothing. A secret key pasted by mistake in `config.js` stops the page with a
  message, and `comprova.mjs` stops the ZIP.
- `alter default privileges … revoke` in the SQL: new tables and functions are born closed. Each new function needs its explicit `grant execute`.
- Those default privileges do not cover `PUBLIC`, which can execute any new function: `revoke … from public` by name in every new SQL file.
- `autor_id` cannot be forged (policy `with check`), `es_ia` cannot be set from the site (no column grant).
- Storage: `insert` checks the name (12 characters, no folders), and without `update` or `delete` policies nobody can replace someone else's picture. The type
  and the 3 MB limit are of the bucket, so they hold for calls that skip the page.
- The last active administrator cannot be removed (`canvia_docent`, with the rows locked).

## 5. Facts about the services, with the date they were checked (30 December 2026)

Read in Supabase's own source and guides (github.com/supabase/supabase, `apps/studio` and `apps/docs`):

- Free projects created after 3 June 2026 cannot edit e-mail templates until custom SMTP is set. Order: SMTP first, templates after.
- With custom SMTP the limit starts at 30 messages per hour (Authentication → Rate Limits).
- The SQL Editor warns before running anything that looks like `delete` or a table without RLS. `sql/fase-1.sql` is written so that it does
  not trigger those warnings (the `delete` is inside a `with`): if the owner reports one, something has changed.
- The role that runs the SQL Editor (`postgres`) is not a superuser but bypasses RLS: the functions that read `auth.users` need it.
- The project home has a «Copy» button with *Project URL* and *Publishable key*.

- Edge Functions deployed from the dashboard editor get `verify_jwt: true`: the gateway would reject our key with a 401 before the function runs.
- Claude custom connectors: the help centre gives «Sign-in method: API key» for individual plans; the developer pages call request headers a beta
  for some organisations. If the owner's account did not offer it, the function would need OAuth. Static keys in the URL are ruled out by the MCP specification.
- A scheduled task of Claude created from a conversation can use the connectors of the account, and starts in Auto mode.

- Storage on the free plan: 1 GB, and 5 GB of traffic a month. A redrawn picture weighs 30 to 300 kB.
- `postgres` may write in `storage.buckets` and create policies on `storage.objects` (Storage migrations 0046 and 0049; `supautils` for the policies). The SQL Editor
  warns about `drop policy`, so `fase-4.sql` creates them only if they are missing.

## 6. The AI

**Path.** Scheduled task (prompt `ia/encarrec.txt`) → custom connector → Edge Function `maryam` → `pendents_ia()` / `respon_ia()` with the secret key.
The function only checks the key and translates MCP; every rule is in `sql/fase-2.sql` (`pendents_ia()`, in `fase-3.sql`), where it can be tested. In the forum, the two tools are the limit, not the prompt.
Outside it they are not: a scheduled run starts with every connector of the owner's account (Drive, Slides, Spotify…) in Auto mode, and the task form has no
connector picker (checked on 30 December 2026). Only the prompt keeps the run away from them. More people in the forum = reason to look at this again.

**Pending.** `peces_ia()` lists what people have written in a problem as keys: a hash of title, statement, answer and solution, and one hash per comment. A problem is
pending when that list is not contained in the one the AI saw when it last closed a reading. No clocks: nothing written while the AI is thinking gets
lost, editing a comment counts, removing one or changing only the course does not, and its own comments never wake it.

**Readings.** `pendents_ia()` opens a reading (`lectures_ia`) per problem and hands out its id. `respon_ia()` takes that id, not a problem number: the AI cannot
choose where it writes, nor answer twice, nor answer a reading older than 6 hours. Two overlapping runs: the second gets «No publicat». An empty text closes the
reading in silence. `respon_ia()` always answers with a sentence for the model.

**Pictures.** After the JSON, `problemes_pendents` adds each picture of the texts as an MCP `image` block, preceded by its name: 8 and 4 MB per call at most, and a
sentence for the ones left out. Names inside a picture cannot be hidden.

**Names.** `amaga_noms()` replaces the name shown in the forum, the Google one and the one implied by the e-mail (whole, and first name) by «Persona N»,
and any address by «[correu]». In statements only whole names are replaced: «En Pere té 3 pomes» is about nobody. It cannot recognise a nickname or a
surname alone. `torna_noms()` does the reverse, and an unknown number stops the message. The numbering is kept in the reading.

**Its name** is Maryam since 30 December 2026; the first version said «Cunyat» and the owner did not like it. The name is in `js/vistes/problema.js`, `js/vistes/docents.js`,
`sql/fase-3.sql` (the `@` call), `ia/encarrec.txt`, the function, its secret and the connector. In Catalan texts it is feminine: «la Maryam».

**What it says** is stored with a reason (`motiu`), also when it keeps silent, and administrators see it in «Docents».

**New for me.** `visites` keeps when each person last had each problem on screen (`he_vist`, also on every live refresh while the tab is visible). New = no
visit; changed = `tocat` later than the visit.
