# Tasks for Junie

Give Junie one task at a time in AI Chat. Afterwards read the diff, run the tests,
commit, and add two lines to `AI_SHOWCASE.md`: what was asked, and what was fixed.

## 1. Series board

> Read AGENTS.md. Build the series board in `src/features/series-board`, and show it
> in `App.tsx`.
>
> - Show every game of the series side by side, each with both teams' five bans and
>   five picks, using the turns in `DRAFT_ORDER`.
> - Let me choose best of 3 or 5, the Fearless mode, and per game who is on blue side
>   and who has first pick.
> - Selecting a turn opens a champion search. Typing filters with
>   `searchChampions` from `src/data/champions.ts`, the arrow keys
>   move, Enter places, Escape closes. Backspace on a filled turn clears it.
> - Champions that `findProblem` refuses stay in the list, dimmed, with the reason in
>   words, such as "Picked by them in game 2".
> - Entries reported by `findConflicts` stay on the board, marked with the reason.
> - Keep the series in a Zustand store saved to local storage.
>
> Show me your plan first, before you change any files.

**Check by hand:** pick a champion in game 1 and try it in game 2. Switch hard to soft.
Change game 1 so that game 2 becomes illegal. Reload the page. Do it all without a mouse.
