# CLAUDE.md — forum

<!-- regles-comunes:inici -->
## Regles comunes de Step Quiz

*Aquest bloc és igual a tots els repositoris de `step-quiz`. Les regles específiques d'aquest
repositori, si n'hi ha més avall, manen sobre aquestes quan diuen una altra cosa.*

- **Llengua.** Parla amb l'usuari en català. Tot el que veu l'alumnat, també en català.
- **L'usuari.** David, llicenciat en Matemàtiques i professor d'ESO i Batxillerat a Catalunya.
  Programa en C i dissenya algorismes; d'HTML, CSS, JS, Git, GitHub, Codespaces i LaTeX en sap
  el que cal per fer-los servir, no més. Quan hagi de fer alguna cosa (pull, push, commit, pujar
  un ZIP, compilar…), dona-li els passos numerats, amb les ordres o els textos per copiar i
  enganxar, i explica què fa cada pas.
- **ZIP.** Els ZIP que lliuris, l'usuari els puja a `_uploads/` (GitHub → `_uploads/` →
  *Add file* → *Upload files*), i el workflow `unzip-upload.yml` els descomprimeix a l'arrel i en
  fa commit. Per tant, les rutes de dins del ZIP comencen a l'arrel del repositori (`js/app.js`,
  no `projecte/js/app.js`): cap carpeta que ho contingui tot. El que hi hagi a `.github/` s'ignora;
  els workflows es canvien des del web de GitHub.
- **Publicació.** Els webs es publiquen amb Cloudflare Pages a cada commit de `main`. Cap missatge
  de commit pot portar `[skip ci]`, `[ci skip]` ni `[cf-pages-skip]`, tampoc els dels workflows
  que desen fitxers generats: Cloudflare no publicaria aquell commit.
- **Webs estàtiques.** HTML, CSS i JavaScript sense compilació ni servidor, si aquest repositori
  no diu el contrari. Cap dada personal de l'alumnat en un repositori públic.
- **Documentació.** Si canvies el comportament, posa al dia el README i els documents que el
  descriuen en el mateix commit. Si el codi i un document no coincideixen, el que s'ha
  d'arreglar és el document.
- **Proves.** Abans de lliurar res, passa les proves del repositori i digues-ne el resultat.
<!-- regles-comunes:fi -->

## Aquest repositori

**Fòrum de problemes**: a private forum of maths problems for teachers, https://forum.step-quiz.net. Static pages plus a
Supabase project (so the common rule «sense servidor» does not hold here). Read, in this order:

- [`README.md`](README.md): what it does, map, database, Supabase settings, tests.
- [`HANDOUT.md`](HANDOUT.md): how each flow works inside, facts checked about Supabase, traps, design of phase 2.
- [`TODO.md`](TODO.md): decisions the owner has closed, pending phases, ideas.

Rules of this repository:

- **Only teachers, never pupils.** No pupil accounts, no pupil data in problems, comments, tests or documents.
- **No secrets.** The repository and the site are public. Only the Project URL and the publishable key (`sb_publishable_…`)
  go in `js/config.js`. Never ask the owner to paste a secret key, a password or a token in a chat: say where to store it.
- **What people write is text.** Never `innerHTML`, never a KaTeX option that trusts input. Everything goes through `js/text.js`.
- **The database decides who can do what**, not the page. Each new table or function: RLS on, grants for `authenticated`
  only, and a case in section 8 of `proves/e2e/prova.py` that tries to break it.
- `sql/fase-1.sql` is already applied in production once the site is live: never edit it to change the schema. Write
  `sql/fase-N.sql` with the difference, give the owner the steps to run it, and only then publish the pages that need it.
- Raise `VERSIO` in `js/versio.js` in every delivery: open pages compare it and offer to reload.
- Texts of the interface: Catalan, second person singular, plain verbs; an error says what happened and what to do next.
- Update `README.md`, `HANDOUT.md` and `TODO.md` in the same delivery. Every `.md` is written in English for an AI reader.

Tests (from the root). The first one takes a second and GitHub also runs it before publishing a ZIP; the second needs the
bench of [`proves/README.md`](proves/README.md):

```
node proves/comprova.mjs
proves/e2e/banc.sh
```
