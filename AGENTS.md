# Fearless Draft Room: guide for coding agents

A draft planner for League of Legends coaches playing Fearless Draft, where a
champion picked in one game of a series can't be picked again later in it.
The user is a coach under time pressure, often during a live draft.

## Commands

- `npm run dev`: the app
- `npm test`: unit tests
- `npm run build`: type check and production build

Run the tests and the build before calling a task done.

## Where things go

- `src/rules/`: the Fearless rules. Pure TypeScript: no React, storage or network.
- `src/data/`: champion data from Riot's Data Dragon.
- `src/store/`: the Zustand store, saved to local storage.
- `src/features/<name>/`: one folder per screen area, such as `series-board`.

## Rules for the code

- Import the rules from `src/rules`. Never work out locks in a component.
- Never store locks. `locksFor` derives them from the games every time.
- `Team` is `us` or `them`. Side (`blueSide`) and pick order (`firstPick`) are
  independent, so never assume that blue picks first.
- Series data is immutable. Change it through `placeChampion` and `clearTurn`.
- Never delete a coach's entry because it became illegal. Show it with the reason
  from `findConflicts`.
- New rules need tests. Don't change an existing test just to make it pass.
- Ask before adding a dependency.

## Design

- Dark interface, with the whole series visible on one laptop screen.
- Everything in a draft can be done from the keyboard, with visible focus.
- Never show state by colour alone: a locked champion also says who used it and when.
- No Riot, League of Legends or Cloud9 logos. Keep the Riot notice in the README
  and in the app.
