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
