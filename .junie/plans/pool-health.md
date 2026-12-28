---
sessionId: session-261228-145349-1qs5
---

# Requirements

### Scope
- Implement only task 4, “Pool health,” from `docs/junie-tasks.md`; preserve the existing board, draft rules, saved series, and Riot notice.
- Maintain five independently named player pools in Top, Jungle, Mid, Bot, Support order. Each champion is comfort or playable; a champion may appear in multiple players’ pools.
- For each player and visible game, derive available and unavailable champions with reasons. Prior-game locks use `locksFor`; either team’s current-game ban or the opponent’s current-game pick also removes availability. Our current-game pick remains available unless another applicable reason removes it.
- Show comfort and playable counts and `ok`, `low`, `out`, or `not set` in words. No entered comfort champions means `not set`, not `out`.
- Show the earliest game with a problem, choosing `out` before `low` within that game; break remaining ties in player order. For `low`, name the remaining comfort champion. Show a neutral sentence when there is no problem.
- Provide keyboard-accessible cell details and an Edit pools dialog, and persist pools separately from series. Keep the five-game board and table visible at 1366 × 768 without page scrolling; use words as well as color for state.

# Technical Design

### Current implementation
- `src/rules/locks.ts` derives prior-game locks and their earliest causes; `draftOrder.ts` maps turn ownership using `firstPick`, independently of `blueSide`.
- `src/store/seriesStore.ts` uses Zustand `persist` and an injectable storage adapter. `SeriesBoard.tsx` owns the board, footer and native-dialog champion picker; `App.tsx` renders the board.

### Design and contracts
- Add a pure rules module with `PoolLevel = 'comfort' | 'playable'`, fixed player roles, player names and unique champion entries per player. Export `poolHealth(series, gameIndex, player)` returning available entries, unavailable entries with structured reasons, separate counts, and state. Re-export it from `src/rules/index.ts`.
- Call `locksFor(series, gameIndex, 'us')`; otherwise inspect the current draft with `turnAt` and `teamOnTurn`. If conflicting saved entries supply multiple causes, prefer the existing earlier lock, then the first applicable current-game turn. Never mutate or remove draft entries. Carryover, including our own pick, follows the selected Fearless mode.
- Add an independent persisted Zustand pool store with five role-keyed defaults and actions to rename, add/update level, and remove entries. Follow the existing injectable-storage pattern; persist pools only, never calculated availability or locks.
- `PoolHealth` reads both stores and derives each visible cell using the rules. Render a semantic table with actionable cells; open a bounded native dialog for a selected cell’s portrait/name lists and missing reasons. Keep details in a dialog so a long pool does not expand the page.
- The editor uses `searchChampions` and `championImage`; follow the board picker’s modal focus, arrow/Enter/Escape behavior, real mouse-movement highlighting, close/focus restoration, and accessible labels. Provide explicit controls for renaming, level selection, removal, and image-name fallback. No new dependencies.
- Insert pool health under the board and above the existing footer in `SeriesBoard.tsx`; adjust `src/index.css` as needed without removing board controls or the Riot notice. Limit displayed games to `series.bestOf` while retaining hidden series games and saved pools.

### File structure
- Add `src/rules/poolHealth.ts` and `src/rules/poolHealth.test.ts`.
- Add `src/store/poolStore.ts` and `src/store/poolStore.test.ts`.
- Add pool-health components under `src/features/pool-health/`.
- Modify `src/rules/index.ts`, `src/features/series-board/SeriesBoard.tsx`, and `src/index.css`.

### Architecture
```mermaid
graph LR
  SeriesStore --> PoolHealth
  PoolStore --> PoolHealth
  PoolHealth --> Rules
  Rules --> Table
  PoolHealth --> Editor
  Editor --> PoolStore
```

# Testing

### Automated checks
- Add Vitest cases for all Fearless modes, both teams’ bans, opponent picks, our current pick and later carryover, independent side/first-pick settings, multiple reasons, preserved conflicting entries, shared champions, counts and all four states.
- Check urgency ordering, ties, remaining-champion naming, and the task’s three-comfort-champion scenario.
- Test pool-store rename/add/level/remove behavior, no duplicate entries within a player, independent persistence and restoration using injected memory storage.
- Run `npm test` and `npm run build` after implementation.

### Interface validation
- Check keyboard-only search, editing, cell selection, dialog Escape and focus restoration; verify missing reasons and portrait fallbacks.
- Check the five-game layout at 1366 × 768 and best-of-three switching, including the footer and Riot notice. If browser-based verification is unavailable, report that limitation.

# Delivery Steps

### ✓ Step 1: Implement pool-health rules
Pure rules classify each player’s champions for any game and explain unavailable entries.
- Add player pool types and the pool-health calculation in `src/rules/poolHealth.ts`; export them through `src/rules/index.ts`.
- Derive prior locks and current-game exclusions using existing rules, with deterministic reasons and no mutation.
- Add Vitest coverage for modes, team ownership, conflict cases, counts, states, and shared pools.

### ✓ Step 2: Persist player pools independently
Five editable player pools survive reloads independently of the current series.
- Add `src/store/poolStore.ts` using Zustand persistence and the existing injectable-storage convention.
- Implement role-keyed rename, add/update level, and remove actions without persisting derived health.
- Add store tests for changes, duplicate handling, independent persistence, and rehydration.

### ✓ Step 3: Show pool health beneath the board
The board displays an accessible health table, the most urgent warning, and per-cell details.
- Add `src/features/pool-health/` components that derive visible-game results from both stores and the pure rules.
- Implement deterministic urgency ordering and portrait-based, keyboard-accessible details with textual reasons.
- Mount the feature between the board and footer; adjust `src/index.css` for the required laptop viewport and test urgency scenarios.

### ✓ Step 4: Add keyboard-accessible pool editing
Coaches can edit names and champion levels using the keyboard or mouse.
- Add the native Edit pools dialog and champion search using the catalog and board picker’s interaction patterns.
- Wire editor controls to the pool store, including removal, focus restoration, and failed-image fallbacks.
- Validate keyboard flows and the 1366 × 768 layout; run `npm test` and `npm run build`.