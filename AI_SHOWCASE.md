# How AI tools helped build this

Working notes, to be turned into the final write-up. Each entry says which tool
did what, what was kept, and what had to be corrected.

## The Fearless rules

- **Tool:** an AI coding assistant outside the IDE. Not Junie.
- **Asked for:** a data model and a tested module for the locking rules.
- **Decided along the way:** locks are worked out from the games each time, never
  stored, so correcting game one can't leave a stale lock in game four.
- **Checked by:** unit tests for all four Fearless modes.

## With Junie in WebStorm

For each task: what was asked, what Junie did, and what the review found.

### 1. The series board

- **Asked for:** the whole series on one screen, with a keyboard champion search
  (the prompt is task 1 in `docs/junie-tasks.md`).
- **Junie built:** the board, the search, and a saved store with six tests, in
  3 minutes 38 seconds. It used the rules module for every lock instead of
  writing its own. It also kept games four and five when a coach switches to best
  of three, which nobody had asked for.
- **Review in a real browser found:** Tab could leave the open search, after which
  Escape stopped working. A resting mouse pointer stole the highlight from the
  arrow keys. The text was as small as 9px. These became task 2.

![The first version of the board: one long list of turns per game](docs/screenshots/01-first-board.png)

### 2. A faster, more readable board

- **Asked for:** two bug fixes, quicker keyboard flow, and a layout grouped by team
  (task 2 in `docs/junie-tasks.md`).
- **Junie built:** all of it, and checked its own work in Chromium. A full game of 20
  champions can now be entered without touching the mouse.
- **Review in a real browser found:** both bugs were fixed and best of five fits a
  laptop screen. But the turn numbers covered the ban portraits, long names were cut
  off, clicking outside the search no longer closed it, and old styles were left
  behind. These became task 3.

### 3. Finishing the board

- **Asked for:** readable bans, full names, portraits in the search, and a tidy
  stylesheet (task 3 in `docs/junie-tasks.md`).
- **Junie built:** all of it, with only a small change to the component. It checked the
  result in Chromium before saying it was done.
- **Review in a real browser found:** nothing left to fix.

![The finished board: our side next to theirs, bans crossed out, a conflict marked in game 2](docs/screenshots/02-finished-board.png)

### 4. Pool health

- **Asked for:** a warning when a player is running out of comfort champions, with the
  rules and tests written before the screen (task 4 in `docs/junie-tasks.md`).
- **Junie built:** it asked where the series and the player pools should meet, then
  wrote a plan (`.junie/plans/pool-health.md`) and followed it: rules, saved pools,
  table, editor, and 20 new tests. It said openly that it couldn't check this one in a
  browser.
- **Review in a real browser found:** the warnings were right, down to the champion's
  name. But pressing Enter on a player's tab closed the editor, and the page was 9px too
  tall. The headline could also stay on a game whose picks were already in. That last one
  was a gap in the task, not in Junie's work. These became task 5.

![Pool health under the board: Lulit is out of comfort champions in game 3](docs/screenshots/03-pool-health.png)

### 5. A warning nobody can miss

- **Asked for:** three fixes, a louder headline, and an example series for first-time
  visitors (task 5 in `docs/junie-tasks.md`).
- **Junie built:** all of it, with 16 new tests. It asked where loading the example should
  live before writing it. The task was too big for one run: Junie reached its limit of 75
  steps and had to be told to continue. The next task is smaller.
- **Review in a real browser found:** every fix worked, and the page fits a laptop screen.
  But the example drafts used champions in alphabetical order, which no League player
  would believe. The screen also said no player was low before any pools existed, and the
  questions used the browser's plain pop-up. These became task 6.

### 6. Polish the first impression

- **Asked for:** realistic example drafts, honest headlines, in-app questions instead of
  browser pop-ups, and keyboard focus that never gets lost (task 6 in
  `docs/junie-tasks.md`).
- **Junie built:** all of it in 5 minutes 16 seconds, with one shared dialog for both
  questions. It said openly that it had no browser this time, so it had not checked the
  screen.
- **Review in a real browser found:** nothing left to fix. A smaller task, with the exact
  data and wording written down, came back right the first time.

![The example series: two drafted games, and a warning about game 3](docs/screenshots/04-example-series.png)

### 7. Draft plans: the rules

- **Asked for:** the logic behind "if they ban Orianna, Lulit picks Syndra, or else
  Viktor", with tests and no screen (task 7 in `docs/junie-tasks.md`).
- **Junie built:** the plan check, the saved plans and 16 tests in 3 minutes 11 seconds.
  It used the board's own `findProblem` for every answer, so a plan and the board can't
  disagree about a lock.
- **Review found:** nothing to fix. Five example plans were tried against the example
  series, and each one gave the expected state, including plans that come back when an
  earlier game is corrected.

### 8. Draft plans: the screen

- **Asked for:** the plans next to pool health, checked against the current game, and five
  example plans (task 8 in `docs/junie-tasks.md`).
- **Junie built:** all of it, with 4 new tests. It opened the app in WebStorm's own
  browser, saw that the page was too tall, and tightened the layout until everything fit.
- **Review in a real browser found:** when they ban Orianna, the panel says "Pick Syndra
  now" at once. But after Syndra was picked, the finished plan crossed her out as if it had
  failed. Once all five picks were in, every answer repeated the same reason. The list also
  scrolled although there was room for it. These start task 9.

![They banned Orianna, so the plan says to pick Syndra now](docs/screenshots/05-draft-plans.png)

### 9. Add and edit draft plans

- **Asked for:** three fixes to the plans panel, and an editor for a coach's own plans
  (task 9 in `docs/junie-tasks.md`).
- **Junie built:** all three fixes and the editor. It moved the champion search into one
  shared component that both dialogs use. It said openly that it could not test Cancel or
  where the focus goes, because its browser was refused permission.
- **Review in a real browser found:** a plan written with the keyboard was saved and jumped
  to the top as soon as they picked Yone. Cancel worked. But the focus got lost after
  moving or removing an answer, after adding the third one, and after deleting a plan,
  which is exactly the part Junie couldn't test. A chosen champion also looked like an
  empty field, and the form showed errors before anyone had typed. These became task 10.

![The coach's own plan: they picked Yone, so Lulit picks Syndra](docs/screenshots/06-own-plan.png)

### 10. Never lose the keyboard

- **Asked for:** keyboard focus that never gets lost in the plan editor, and a page that
  doesn't scroll because of plans (task 10 in `docs/junie-tasks.md`).
- **Junie built:** every focus rule on the list, a clear box for the chosen champion, and
  errors that wait for the first try to save.
- **Review in a real browser found:** all the focus rules worked, and with 15 plans only
  the list scrolled. But the task only named a 768px high screen. In a 650px window, the
  last row of pool health ran into the footer. Junie fixed that in a second round, and
  six window sizes were measured again. When the trigger champion is also an answer, a
  failed save can still focus the wrong answer. That starts task 11.

### 11. Finish the plan editor

- **Asked for:** the right answer focused after a failed save, and four small repairs to
  how the editor looks and explains itself (task 11 in `docs/junie-tasks.md`). A second AI
  assistant inside WebStorm read the task 10 code, found the focus bug and drafted this
  task.
- **Junie built:** all five in 2 minutes 5 seconds, with 6 new tests. It put the focus
  choice and the search messages in small functions that can be tested without a screen.
- **Review in a real browser found:** nothing to fix. The bug was tried with the champion
  as the first, second and third answer, and the pool editor still worked.

### 12. One-page prep sheet

- **Asked for:** one printed page a coach can take on stage, made with the browser's own
  print window (task 12 in `docs/junie-tasks.md`).
- **Junie built:** the preview, the page and a tested function that decides its content. If
  plans don't fit, the page says how many are missing.
- **Review with real PDFs found:** the preview looked right, but the PDF had 2 or 3 pages,
  because the hidden board still took up space. Junie couldn't have seen this: it was told
  not to open the print window, since that blocks its browser. In a full Ironman series,
  the long list of locked champions also pushed out the plans and the notes.
- **Second round:** Junie fixed both. The locks are now grouped by game. Six more PDFs, in
  A4 and US Letter with 15 plans in Hard, Soft and Ironman mode, were one page each.

![The prep sheet for game 3 of the example series](docs/screenshots/07-prep-sheet.png)

### 13. AI helper: the server part

- **Asked for:** an endpoint that suggests which champions to pick now and which to save,
  and can only choose from what the rules allow (task 13 in `docs/junie-tasks.md`).
- **Junie built:** the anonymous draft facts, the endpoint and 18 tests with a fake AI. The
  tests cover a wrong website, a request that is too big, a limit that is reached, and an
  AI that suggests an illegal champion.
- **Review on the live site found:** it answered in one second, and every suggestion was
  legal. But the advice was weak. "Strong lane bully" has nothing to do with the series,
  and it said to pick a player's last comfort champion without mentioning that it was the
  last one. The legal check was good, but the instructions to the AI were not. They are
  rewritten in task 14.

### 14. AI helper: better advice, and the screen

- **Asked for:** reasons that use the numbers of this series, and a dialog that shows them
  (task 14 in `docs/junie-tasks.md`).
- **Junie built:** both, with 9 new tests. Under each suggestion, the app's own rules count
  what the player has left, so a coach can check the AI at a glance.
- **Review in a real browser found:** errors, illegal answers and a game changed while
  waiting were all handled. But the keyboard lost its place after asking.
- **Review with the real AI found:** the empty praise was gone, but the advice could
  contradict itself: "Save for later: Syndra", with the reason "save Orianna and play
  Syndra now". No fake AI in a test would have shown this. In task 15, each suggestion says
  who to play and who to save in separate fields, so the two can't be mixed up.

### 15. AI helper: advice that can't contradict itself

- **Asked for:** an answer with separate places for who to play now and who to save, and a
  saved answer for the example series (task 15 in `docs/junie-tasks.md`).
- **Junie built:** the new answer, its checks on the server and in the browser, the cards,
  and a place for the saved answer, which it left empty as asked.
- **Review with the real AI found:** no contradictions in six answers, and the same three
  champions to play and to save each time for game 3. The first of those answers was then
  saved unchanged during review, not by Junie, with a test that it still fits the example.
  It only appears when the AI can't answer, and it is labelled as saved.

![The AI helper's suggestions for game 3 of the example series](docs/screenshots/08-ai-helper.png)

### 16. Opponent tendencies: the numbers

- **Asked for:** what each LCS team bans and picks, by game of the series, counted from the
  hackathon's official match data (task 16 in `docs/junie-tasks.md`).
- **Junie built:** a Python script that reads 75 matches in about 6 seconds, 5 Python tests
  and 2 checks on the result. Only totals are saved here, because the match files are
  licensed.
- **A fairer number:** in Hard Fearless, a champion picked earlier can't come back. So each
  count is compared with the games in which that champion was still open, not with all games.
- **Review by counting everything a second time, separately, found:** every number for all
  12 teams was the same, except for one match. Its file holds two recordings, and the script
  used the second, broken one and skipped the match. Task 17 fixes it.
- **A nice surprise:** all 212 real drafts follow the same 20-step order as this app, and no
  champion was picked twice in a series.

### 17. Scout an opponent: the screen

- **Asked for:** a dialog that shows a team's bans and picks, how they change late in a
  series, and what that means for our own players (task 17 in `docs/junie-tasks.md`).
- **Junie built:** the dialog, the fix for the match with two recordings, and 9 new tests.
  The numbers load only when the dialog opens.
- **Review found:** all totals now match a second, separate count of the 212 games. The
  advice joins real data with the coach's own: Team Liquid banned Orianna in 4 of 7 open
  games late in a series, she is Lulit's last comfort champion, and a plan is ready.
- **One mistake:** when a plan exists but all its answers are gone, the dialog said "No plan
  yet". That and the phone layout are in task 18.

![Scouting Team Liquid before game 3 of the example series](docs/screenshots/09-scout-opponent.png)

### 18. Polish before the video

- **Asked for:** small repairs in scouting, the AI helper, phones and the page itself (task
  18 in `docs/junie-tasks.md`).
- **Junie fixed:** a plan with no answers left now says so, a real AI answer stays on screen
  when a later request fails, and the top bar wraps on phones. The page has its own icon and
  description.
- **Review found:** at four desktop sizes, all 752 elements are exactly where they were. On a
  phone, the page fits, but most buttons were still 28 to 34px high: Junie's 40px rule lost
  against older, more specific rules.
- **Fixed by hand in review:** one CSS line, so the 40px rule wins on phones.
  The saved backup answer was also replaced by a new real one, because the old one still
  said "3 games remaining".

### 19. Cloud9's own numbers, and who won

- **Asked for:** who won each game, and what Cloud9's current lineup plays, counted from the
  same match data (task 19 in `docs/junie-tasks.md`).
- **Junie built:** both, with 7 new Python tests and 2 new checks on the result. The match
  data has no roles, so the script knows which player has which role. Only the roles are
  saved with the totals, never a name.
- **Review by counting everything a second time, from a different file, found:** all 283
  pick rows and every number for Cloud9 were the same, and none of the older numbers had
  changed. The other file also lists the broken second recording from task 17, which the
  script rightly leaves out.
- **Fixed by hand in review:** two older AI helper tests, not Junie's, failed on a newer
  version of Node because they counted on exact timing. They now wait for the request.

### 20. Cloud9 in the draft room

- **Asked for:** Cloud9's real champions in the pools, results next to the picks, and what
  opponents can know about Cloud9 (task 20 in `docs/junie-tasks.md`).
- **Junie built:** all of it, with 4 new tests. It also noticed that the shared question
  said "Keep my series" where only the pools were at stake, and let it say "Keep my pools".
- **Review in a real browser found:** loading Cloud9 changes only the pools, Escape closes
  one window at a time, and all 804 elements of the main screen are where they were at
  three desktop sizes. But the new button could be scrolled out of view when the editor opened.
  And "our most common first pick" was based on 2 games, which is not a habit.
- **Fixed by hand in review:** the editor now opens at the top, and a first pick needs at
  least 3 games to be mentioned. Both were gaps in the task, not in Junie's work.

![Cloud9's champions on the example series: one comfort champion left for the top laner](docs/screenshots/10-cloud9-pools.png)

![What opponents know about Cloud9 in games 3 to 5](docs/screenshots/11-cloud9-habits.png)
