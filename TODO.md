# TODO

## Closed decisions (do not reopen unless the owner does)

- One thread is one maths problem. No general chat.
- Only teachers. No pupil accounts, roles, groups or age rules: they were in the first draft and the owner removed them.
- Entry by pre-registered address, with Google **and** with password. No open sign-up, no domain rule.
- The AI runs on the owner's Claude account, through a connector with two tools. No paid API.
- «Problemes Copa Cangur» (problemes-copa.guinjo.workers.dev) is somebody else's site: it stays as it is, and nothing here touches it.
- Address: forum.step-quiz.net.

## Pending

1. **Phase 2, the AI**: built (`HANDOUT.md` §6). Pending: the owner applies `sql/fase-3.sql`, redeploys the function, adds the connector; then a first run with him
   watching, and the scheduled task (every night, 04:17 Europe/Madrid, as he chose on 30 December 2026).
2. **Phase 3**: some 20 cases (correct problem, wrong statement, wrong answer, orders hidden in a comment, a question about someone's
   private life, nothing to add…) run through the real task before leaving it alone at night.
3. **Phase 4**: change proposals (the AI, or a teacher, suggests a new wording and the author accepts it with a button), automatic
   backup.
4. Google sign-in is not set up: the owner has put it off. Entry is by invitation and password; e-mail delivery works in production.

## Ideas, none of them promised

- Register teachers from «Docents» without opening Supabase. Needs an Edge Function (`auth.admin.inviteUserByEmail`): natural once
  phase 2 has one.
- Figures. Today a problem can only link to a picture or a GeoGebra applet. It would need Supabase Storage with its own policies
  and `img-src` in the CSP.
- «This computer is shared» box at sign-in: session in `sessionStorage`, gone when the browser is closed.
- Print a selection of problems, or copy them as LaTeX for a worksheet.
- The list asks for at most 1,000 problems and searches in the browser. Beyond that, search in Postgres.
- `step-quiz-commons` does not know this repository: add it there if the common block of `CLAUDE.md` has to be kept up to date by itself.
- No licence file yet. The other repositories have `LICENSE` and `LLICENCIA.md`; here it is the owner's call, because the problems are
  written by several people.
