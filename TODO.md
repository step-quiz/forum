# TODO

## Closed decisions (do not reopen unless the owner does)

- One thread is one maths problem. No general chat.
- Only teachers. No pupil accounts, roles, groups or age rules: they were in the first draft and the owner removed them.
- Entry by pre-registered address, with Google **and** with password. No open sign-up, no domain rule.
- The AI runs on the owner's Claude account, through a connector with two tools. No paid API.
- «Problemes Copa Cangur» (problemes-copa.guinjo.workers.dev) is somebody else's site: it stays as it is, and nothing here touches it.
- Address: forum.step-quiz.net.

## Pending

1. **Train the tone of the AI.** The connection works since 30 December 2026: first comment published with the owner watching, nightly task at 04:17 Europe/Madrid.
   He found that comment «know-it-all, pedantic, patronizing». `ia/encarrec.txt` got a first section «EL TO» that day; the training itself is pending: read
   the comments of some nights with him and adjust. The scheduled task holds a copy of the file: change both.
2. **Several courses and topics**: built on 30 December 2026; the owner has to run `sql/fase-5.sql`. After some weeks, look at the topics people have created: add the
   good ones to `js/temes.js` and rename the rest. Images work in production; whether the AI sees them there is not confirmed.
3. **Phase 3**: some 20 cases (correct problem, wrong statement, wrong answer, orders hidden in a comment, a question about someone's
   private life, nothing to add…) run through the real task before leaving it alone at night.
4. **Phase 5**: change proposals (the AI, or a teacher, suggests a new wording and the author accepts it with a button), automatic
   backup.
5. Google sign-in is not set up: the owner has put it off. Entry is by invitation and password; e-mail delivery works in production.

## Ideas, none of them promised

- Register teachers from «Docents» without opening Supabase. Needs an Edge Function (`auth.admin.inviteUserByEmail`): natural once
  phase 2 has one.
- Hide part of a comment, `||like this||`, so that nobody gives the answer away. Built in the configurator; the owner left it off on 30 December 2026.
- Rating of difficulty and «I have checked the answer». Same place, also off. It would need a table.
- Pictures that no text uses any more stay in Storage. With 1 GB there is no hurry; if it fills up, list them and compare with the texts.
- «This computer is shared» box at sign-in: session in `sessionStorage`, gone when the browser is closed.
- Print a selection of problems, or copy them as LaTeX for a worksheet.
- The list asks for at most 1,000 problems and searches in the browser. Beyond that, search in Postgres.
- `step-quiz-commons` does not know this repository: add it there if the common block of `CLAUDE.md` has to be kept up to date by itself.
- No licence file yet. The other repositories have `LICENSE` and `LLICENCIA.md`; here it is the owner's call, because the problems are
  written by several people.
