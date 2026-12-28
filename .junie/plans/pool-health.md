---
sessionId: session-261228-145349-1qs5
---

# Requirements

### Scope
- Implement only task 5, “Make the warning impossible to miss,” in `docs/junie-tasks.md`; retain existing draft behavior, stored data, keyboard access, and Riot notice.
- Fix backdrop closing for the pool editor, board champion search, and pool details without treating keyboard-activated controls as outside clicks.
- Exclude a game from the urgency headline once all five of our picks are filled, but keep its table cells visible. Preserve earliest-game, worst-state, and role-order priority for remaining games.
- Make the headline the most prominent sentence; give low and out states icons and words as well as distinct visual styling, while keeping ok cells quiet. Fit a best-of-five board and pool health at 1366 × 768 without page scrolling.
- When all pools contain no champions, replace the table with an invitation offering Edit pools and Load an example. Populate the exact five named pools listed in task 5 and a valid two-completed-game example that warns about game 3. Confirm before replacing existing board entries.
- Add a confirmed New series action that clears all draft entries, including hidden games, while keeping pools. Keep the current series length, mode, and per-game side and first-pick settings.

# Technical Design

### Current implementation
- `PoolHealth.tsx` reads both persisted stores, derives table cells through `poolHealth`, and calls `mostUrgentPoolProblem` in `urgency.ts`; the latter currently considers every visible game. `teamOnTurn` in `src/rules/draftOrder.ts` determines ownership using `firstPick`, not blue side.
- `PoolEditor.tsx` and the picker in `SeriesBoard.tsx` dismiss dialogs using only click coordinates; the details dialog in `PoolHealth.tsx` has no backdrop dismissal. The board and pool styles share `src/index.css`.
- `seriesStore.ts` and `poolStore.ts` persist independently and support injectable storage. `placeChampion`, `clearTurn`, and `findConflicts` provide the existing immutable draft and validation behavior.

### Design and contracts
- Change `mostUrgentPoolProblem(cells, series)` in `urgency.ts` to ignore cells whose game has all five `DRAFT_ORDER` pick turns owned by us filled, as determined with `teamOnTurn`. Keep the table unchanged and make neutral headline copy reflect incomplete visible games.
- For all three native dialogs, dismiss on a click only if `event.target === event.currentTarget` and the pointer lies outside the dialog bounding box. Keep Escape, explicit close controls, and focus restoration intact.
- Add `src/data/example.ts` exporting a factory returning `{ series: Series, pools: Record<PlayerRole, PlayerPool> }`. Use exactly the names, roles, and comfort/playable champions from task 5, using catalog IDs such as `KSante`, `Kaisa`, and `MonkeyKing`. Build a five-game hard-Fearless series by applying `placeChampion` to all turns of the first two games; fail explicitly if any placement is rejected. Make Mid use Ahri then Azir so the earliest incomplete-game warning names Orianna in game 3.
- Add explicit series replacement/reset actions to `seriesStore.ts` and a pools replacement action to `poolStore.ts`, retaining their independent persistence. Reset drafts immutably via `clearTurn`, preserving settings and all game slots. `PoolHealth` coordinates example application through both store actions, after confirmation if any visible or hidden board entry exists; cancellation changes neither store.
- `PoolHealth` conditionally displays the empty invitation only when every pool has zero champions, and uses the existing editor and focus-management pattern. Put New series in the board controls; confirm before clearing and never modify pools.
- Adjust `src/index.css` and existing markup for a prominent live headline, explicit low/out icons and words, subdued ok states, and a compact 1366 × 768 best-of-five layout. Preserve readable text, visible focus, board controls, and the Riot notice; add no dependencies.

### File structure
- Add `src/data/example.ts` and `src/data/example.test.ts`.
- Modify `src/features/pool-health/urgency.ts`, `urgency.test.ts`, `PoolHealth.tsx`, and `PoolEditor.tsx`.
- Modify `src/features/series-board/SeriesBoard.tsx`, `src/store/seriesStore.ts`, `src/store/poolStore.ts`, their existing tests, and `src/index.css`.

### Architecture
```mermaid
graph LR
  Example --> PoolHealth
  PoolHealth --> SeriesStore
  PoolHealth --> PoolStore
  SeriesStore --> PoolHealth
  PoolStore --> PoolHealth
  PoolHealth --> Urgency
  PoolHealth --> Table
  Board --> SeriesStore
```

# Testing

### Automated checks
- Extend urgency tests for five versus four of our picks, opposing picks, both first-pick settings, completed-game exclusion, unchanged tie ordering, and the all-complete neutral case.
- Test the example's exact pool contents and catalog IDs, two complete drafts, successful placements, zero `findConflicts`, and the game 3 Mid/Orianna warning using the real urgency and pool-health calculations.
- Extend store tests for replacement, persistence and reload, reset of visible and hidden turns, preservation of settings and pools, and unchanged state when confirmation is cancelled through the UI.
- Run `npm test` and `npm run build`; do not add dependencies without approval.

### Interface validation
- Verify Enter and Space on player tabs and Remove do not close the editor; verify keyboard controls, Escape, backdrop clicks, and focus restoration on all three dialogs.
- Verify empty-state editing and example loading, overwrite cancellation, new-series cancellation and confirmation, and pool persistence across reload.
- Check headline and cell distinction without color, and the complete best-of-five page including the Riot notice at 1366 × 768. Report any browser-validation limitation.

# Delivery Steps

### ✓ Step 1: Fix dialog dismissal and completed-game urgency
Dialog controls remain keyboard-operable, and warnings ignore games with all our picks filled.
- Fix backdrop hit testing in `PoolEditor.tsx`, `PoolHealth.tsx`, and `SeriesBoard.tsx`, preserving Escape and focus restoration.
- Update `urgency.ts` to identify completed games with `DRAFT_ORDER` and `teamOnTurn`, and pass it the current series from `PoolHealth.tsx`.
- Extend `urgency.test.ts` for partial and completed drafts, both first-pick settings, and priority ordering; check dialog interactions.

### ✓ Step 2: Make warnings prominent within the laptop layout
Pool-health warnings are visually prominent and the best-of-five page fits the target viewport.
- Update `PoolHealth.tsx` and `src/index.css` for a larger live headline and explicit low/out icons with textual states.
- De-emphasize ok cells without removing their counts or labels.
- Adjust spacing while retaining the whole board, table, controls, visible focus, and Riot notice; verify 1366 × 768 and keyboard access.

### ✓ Step 3: Add the validated example and persisted replacement actions
A conflict-free two-game example and safe store operations are available for the interface.
- Add `src/data/example.ts` with the exact five task-specified pools and construct complete drafts through `placeChampion`.
- Add independent series replacement and draft-reset actions and a pool replacement action to the existing stores.
- Test example contents, champion IDs, legal drafts, game 3 warning, and store persistence/reset behavior.

### ✓ Step 4: Connect first-visit and new-series workflows
First-time visitors can load the example, and coaches can start a new series without losing pools.
- Replace the empty pool table with an invitation, Edit pools, and Load an example; coordinate the example through both store actions.
- Confirm before overwriting existing board entries, and ensure cancellation leaves both stores untouched.
- Add a confirmed New series control that clears all draft turns while preserving pools and settings.
- Validate keyboard and focus behavior, persistence, confirmation flows, and target layout; run `npm test` and `npm run build`.