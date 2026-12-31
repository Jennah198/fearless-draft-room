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

## 2. Make the board fast and readable

> Read AGENTS.md. Improve the series board in `src/features/series-board`. Keep its
> behaviour and the rules module as they are.
>
> Fix two bugs:
> - With the champion search open, pressing Tab moves focus to the page behind it, and
>   then Escape no longer closes it. Use a native `<dialog>` opened with `showModal()`,
>   so focus stays inside and Escape always works.
> - If the mouse pointer rests on the results, the arrow keys jump back to the row under
>   it. Only real mouse movement should change the highlight.
>
> Make it quicker in a live draft:
> - After a champion is placed, move focus to the next empty turn of that game.
> - On the board, the up and down arrows move between turns, and left and right move
>   between games.
>
> Make it readable from a step away:
> - Group each game by team: Us on the left, Them on the right. Bans are a compact row
>   of portraits, picks are larger rows with portrait and name. Keep the turn number
>   visible. Use `championImage`, and show the name if a portrait fails to load.
> - Show which team is on blue side and which has first pick in words.
> - No text under 12px. An empty turn shows only its turn number, not "Choose...".
> - A conflict must not push the other rows down.
> - Best of 5 must still fit in 1366 x 768 without scrolling.
> - Remove the small capitals line above the title and the background gradients.
>
> Run the tests and the build when you finish.

**Check by hand:** fill a whole game without the mouse. Open the search, press Tab a few
times, then Escape.

## 3. Finish the board

> Read AGENTS.md. Finish the series board in `src/features/series-board`. Keep the
> rules module and the keyboard behaviour as they are.
>
> - Bans: the turn number covers the portrait. When a ban is filled, show the whole
>   portrait and hide the number. Cross the portrait out with a diagonal line, so it
>   reads as a ban without relying on colour. Hovering or focusing it shows the name.
> - Names such as Miss Fortune, Renata Glasc and Aurelion Sol are cut off. Let a pick's
>   name wrap onto two lines without making the row taller.
> - Clicking outside the champion search should close it, as it did before.
> - In `ChampionPortrait`, a failed image leaves the name showing after a different
>   champion is placed in that turn. Reset it when the champion changes.
> - Show each champion's portrait in the search results.
> - `src/index.css` has old rules that later rules override, and classes nothing uses.
>   Merge them so each selector is defined once, apart from media queries. The page
>   must look the same afterwards.
> - Keep the empty space under the board. The next feature goes there.
>
> Run the tests and the build when you finish.

**Check by hand:** fill all ten bans of a game and name them from the portraits alone.

## 4. Pool health

The main feature. Give this to Junie only after task 3 is reviewed and committed.

> Read AGENTS.md. Build pool health: it shows a coach which of our players is running
> out of champions, and in which game.
>
> **Rules first, in `src/rules/poolHealth.ts`, pure and with tests:**
> - Our team has five players, in the order Top, Jungle, Mid, Bot, Support. Each has a
>   name and a pool of champions marked `comfort` or `playable`.
> - For a player and a game, list what is still available and what is gone, with the
>   reason for each one that is gone. A champion is gone if `locksFor` locks it for us
>   in that game, if either team banned it in that game, or if they picked it in that
>   game. Our own pick in that game does not count as gone until the next game.
> - A player is `ok` with two or more comfort champions left, `low` with one, and `out`
>   with none. A player with no comfort champions entered is `not set`, never `out`.
> - The same champion may be in more than one player's pool.
>
> **Then the screen, in `src/features/pool-health`, under the board:**
> - A table with a row per player and a column per game. Each cell shows how many comfort
>   and playable champions are left for that game, and the state in words.
> - Above it, one sentence for the most urgent problem, such as "Mid is down to one
>   comfort champion in game 4: Ahri". Pick the earliest game, then the worst state.
> - Selecting a cell lists that player's champions for that game with portraits, and says
>   why each missing one is gone.
> - An "Edit pools" dialog to rename players and to add and remove champions and set their
>   level, with `searchChampions` and the same keyboard behaviour as the board's search.
> - Keep pools in their own Zustand store saved to local storage, so starting a new series
>   doesn't erase them.
> - `low` and `out` must be clear without colour. Best of 5 with the table must fit in
>   1366 x 768 without scrolling.
>
> Show me your plan first. Run the tests and the build when you finish.

**Check by hand:** give Mid three comfort champions, use one in each of games 1 and 2, and
the warning should name game 3. Then ban the last one in game 3.

## 5. Make the warning impossible to miss

> Read AGENTS.md. Improve pool health in `src/features/pool-health`.
>
> Fix three problems:
> - In the pool editor, pressing Enter or Space on a player tab or on Remove closes the
>   dialog. A click made with the keyboard has no pointer position, so the "clicked
>   outside" check thinks it was outside. Close only when `event.target` is the dialog
>   itself and the pointer is outside its box. Fix the same check in the board's champion
>   search, and let the pool details dialog close the same way.
> - The headline can point at a game that is already drafted. Ignore a game once all five
>   of our picks in it are filled. Do this in the urgency code, with tests.
> - At 1366 x 768 the page is 9px too tall. Best of 5 must fit without scrolling.
>
> Make the warning easy to see:
> - The headline is the most important sentence in the app. Make it clearly larger than
>   the text around it, and mark low and out with an icon as well as words.
> - Cells that are ok should be quiet, and low and out cells should stand out, without
>   relying on colour alone.
>
> Help a first-time visitor:
> - When no player has any champions, show a short invitation in place of the table, with
>   two buttons: "Edit pools" and "Load an example".
> - The example fills in five invented players and a series that is two games in, so the
>   headline shows a real warning. Put it in `src/data/example.ts` and build it through
>   `placeChampion`, with a test that it has no conflicts and does produce a warning.
> - If the board already has picks, ask before replacing them.
> - Add a "New series" button that clears the board, after asking, and keeps the pools.
>
> Example pools, comfort then playable:
> Abel, Top: Gnar, Aatrox, Ornn / Renekton, K'Sante.
> Sami, Jungle: Vi, Sejuani, Xin Zhao / Maokai, Wukong.
> Lulit, Mid: Ahri, Azir, Orianna / Syndra, Viktor.
> Dawit, Bot: Jinx, Kai'Sa, Ezreal / Ashe, Xayah.
> Hana, Support: Rell, Nautilus, Rakan / Leona, Alistar.
>
> Show me your plan first and wait for my approval. Run the tests and the build when you
> finish.

**Check by hand:** clear the site data, load the example, and read the headline. Then edit
a pool using only the keyboard.

## 6. Polish the first impression

> Read AGENTS.md. A small polish task. Change only what is listed, and skip the plan.
>
> - The example drafts in `src/data/example.ts` take champions in alphabetical order, so
>   they don't look like real drafts. Replace them with the fixed lists below, in turn
>   order for each team, still built through `placeChampion`. Remove the code that picks
>   from the catalog.
> - When no player has any champions, don't say that nobody is low. Hide the headline and
>   show only the invitation. When pools exist and nothing is wrong, say "Every player
>   has at least two comfort champions left.", but only if that is true for every player
>   in every unfinished game. If some players have no pool yet, say "No warnings for the
>   pools entered so far."
> - Replace both `window.confirm` calls with one shared in-app `<dialog>` that matches the
>   app. "New series" offers "Keep my series" and "Start a new series". "Load an example"
>   offers "Keep my series" and "Load the example". Focus "Keep my series" first. Escape
>   and clicking outside also keep the series. Return focus to the button that opened it.
> - In the pool editor, after Remove, move focus to the next Remove button, or to the
>   champion search if none is left. It is lost at the moment.
> - The icon in the low and out cells is 11px. Nothing should be under 12px.
>
> Both games, bans: us Yone, Skarner, Aurora, Draven, Thresh; them Ambessa, Sylas,
> Camille, Caitlyn, Zeri.
> Game 1 picks: us Vi, Ahri, Renekton, Jinx, Rell; them Taliyah, Varus, Lee Sin, Jax, Braum.
> Game 2 picks: us Azir, Maokai, Gnar, Ashe, Leona; them Lucian, Nami, Nocturne, Galio,
> Rumble.
>
> The headline must still be "Lulit is down to one comfort champion in game 3: Orianna."
> Best of 5 must still fit 1366 x 768 without scrolling. Run the tests and the build when
> you finish.

**Check by hand:** load the example and read the drafts as a League player would. Then
press "New series" and Escape: nothing should change.

## 7. Draft plans: the rules

> Read AGENTS.md. Build the rules and the saved store for draft plans. No screen yet: that
> is the next task. Skip the plan.
>
> A draft plan is one line a coach prepares before a series: "If they ban Orianna, Lulit
> picks Syndra, or else Viktor." Plans belong to the whole series, and any plan can be
> checked against any game.
>
> In `src/rules/draftPlans.ts`:
> - `DraftPlan`: `id`, `trigger` (`kind` is `ban` or `pick`, plus a `champion`; it is
>   always something the opponent does), `role` (a `PlayerRole`), and `answers`, a list of
>   champions with the best first.
> - `checkPlan(series, gameIndex, plan)` returns a state, the best answer still possible,
>   and the reason for each answer that is not possible.
> - An answer is possible when we have an empty pick turn in that game where `findProblem`
>   returns null. The trigger can still happen when the opponent has an empty turn of that
>   kind where `findProblem` returns null. Use `findProblem`; don't write new lock rules.
> - A reason is the `Problem` from `findProblem`, or `no-picks-left` when all five of our
>   picks are filled.
>
> States, checked in this order:
> 1. `not-needed`: the trigger has not happened in this game and can't any more.
> 2. `done`: the trigger happened and we picked one of the answers in this game.
> 3. `impossible`: no answer is possible.
> 4. `now`: the trigger happened and an answer is possible.
> 5. `ready`: the trigger can still happen and an answer is possible.
>
> In `src/store/planStore.ts`, saved like the pools under `fearless-draft-room-plans`:
> `addPlan`, `updatePlan`, `removePlan` and `replacePlans`. Refuse a plan with no answers,
> with the same answer twice, or with the trigger champion as an answer. "New series"
> keeps the plans.
>
> Test every state, both kinds of trigger, a second answer taking over when the first is
> locked, hard and soft Fearless, a game where they pick first, and that correcting an
> earlier game brings a plan back. Run the tests and the build when you finish.

**Check by hand:** nothing to see yet. Read the test names: they should sound like a coach
talking.

## 8. Draft plans: the screen

> Read AGENTS.md. Show the saved draft plans next to pool health. This task only shows
> plans. Adding and editing them is the next task. Skip the plan.
>
> Layout:
> - Put a "Draft plans" panel to the right of pool health: about 60% pool health, 40%
>   plans. Put the state under the counts in the pool cells if they get too narrow. Stack
>   the panels on narrow screens.
> - Best of 5 must still fit 1366 x 768 without scrolling the page, with no text under
>   12px. If there are many plans, only the list scrolls.
>
> The panel, in `src/features/draft-plans`:
> - Check the plans against one game. By default that is the current game: the first
>   visible game where our five picks are not all filled, the same rule as the pool health
>   headline. If all are filled, use the last visible game. A small select offers
>   "Current game (3)" and each visible game.
> - One row per plan, as a sentence: "If they ban Orianna, Lulit picks Syndra, or else
>   Viktor." Use the player's name from the pools and champion names, not ids.
> - Order the rows by state: now, ready, impossible, done, not needed. Keep the saved
>   order inside each group.
> - Each row says its state in words, with an icon. "Now" is the loudest thing in the
>   panel and names the best answer: "Pick Syndra now". Impossible is greyed out and still
>   readable. Done and not needed are quiet.
> - Cross out an answer that is not possible and say why, such as "Rell: Picked by Us in
>   game 1". Use the same wording as the board: move `problemText` out of `SeriesBoard`
>   and share it. For `no-picks-left` say "Our five picks are in".
> - Announce a plan that becomes "now" to screen readers.
> - With no plans, show one line: "Prepare your answers before the draft: if they ban this,
>   we pick that."
>
> The example:
> - "Load an example" also loads the five plans below. Ask first if there are picks or
>   plans to replace, and mention plans in the question.
> - The "New series" question says that pools, plans and settings are kept.
>
> 1. They ban Orianna: mid picks Syndra, Viktor.
> 2. They pick Ornn: top picks Gnar, Aatrox.
> 3. They ban Kai'Sa: bot picks Ezreal, Xayah.
> 4. They ban Nautilus: support picks Rell, Leona.
> 5. They pick Nocturne: jungle picks Xin Zhao, Sejuani.
>
> In game 3 of the example these must be: ready with Syndra, ready with Aatrox, ready with
> Ezreal, impossible, not needed. Test that, the row order and the current game rule. Run
> the tests and the build when you finish.

**Check by hand:** load the example, then enter Orianna as their first ban in game 3. The
first plan should jump out and say to pick Syndra.

## 9. Add and edit draft plans

> Read AGENTS.md. Let a coach write their own draft plans. Skip the plan.
>
> First fix three things in `src/features/draft-plans`:
> - A done plan crosses out the champion we picked, as if it had failed. For a done plan,
>   cross out nothing, show no reasons, and say what happened: "Picked Syndra".
> - When the only reason is that our five picks are in, say it once for the plan and cross
>   out nothing.
> - The list scrolls while the panel is shorter than pool health. Let the panel be as tall
>   as pool health before the list scrolls.
>
> Then the editor, a dialog like the pool editor:
> - An "Add a plan" button in the panel heading, also shown when there are no plans, and a
>   small "Edit" button on each row.
> - The form reads like the sentence: they (ban or pick), a champion, then the player, then
>   one to three answers, best first.
> - For the answers, show the chosen player's pool champions first as buttons, comfort
>   before playable, then the champion search for anyone else. Answers can be removed and
>   moved up or down.
> - Move the champion search out of `PoolEditor` into `src/components/ChampionSearch.tsx`
>   and use it in both dialogs. The pool editor must keep working exactly as it does now.
> - Show the finished sentence as it is being written.
> - "Save plan" is always there. If the plan isn't valid, say what is missing in words
>   next to the field. Use the store's own rules and don't save until it is valid.
> - "Delete plan" when editing, and "Cancel". Escape and clicking outside cancel.
> - Everything works from the keyboard. After saving or cancelling, focus returns to the
>   button that opened the editor. After deleting, it goes to "Add a plan".
>
> Test the changed wording and the check that says what is missing. The page must still fit
> 1366 x 768 with no text under 12px. Run the tests and the build when you finish.

**Check by hand:** using only the keyboard, add "If they pick Yone, Lulit picks Syndra",
then enter Yone as their pick and watch the plan jump to the top.

## 10. Never lose the keyboard in the plan editor

> Read AGENTS.md. A small task in `src/features/draft-plans` and
> `src/components/ChampionSearch.tsx`. Change only what is listed, and skip the plan.
>
> - Focus gets lost (`document.activeElement` becomes the page body) in four places. Fix
>   each one:
>   - After moving an answer: stay on the same arrow of the moved answer, or on its other
>     arrow when that one is now disabled.
>   - After removing an answer: go to the next answer's Remove button, or to the answer
>     search if none is left.
>   - After adding the third answer from the search: go to "Save plan", because the search
>     is now disabled.
>   - After "Delete plan": go to "Add a plan". The editor disappears before its close event
>     runs, because the plan it shows is already gone. Close the dialog first.
> - The chosen trigger champion looks like an empty field, because it is only the
>   placeholder. Show it like an answer: portrait, name and a "Change" button. "Change"
>   brings the search back and focuses it.
> - After choosing the trigger champion, move focus to the player select.
> - Don't show errors when the form opens. Show them after the first try to save, then keep
>   them up to date. When saving fails, focus the first field that has a problem.
> - Give each Edit button a name that tells plans apart, such as "Edit plan: if they ban
>   Orianna".
>
> - With 15 plans the page grows to 1222px at 1366 x 768. The page must never scroll
>   because of plans: past the free space on the screen, only the list scrolls. Try it with
>   5 plans and with 15.
>
> The pool editor must keep working exactly as it does now. Run the tests and the build,
> then check each focus rule in the browser with the keyboard only.

**Check by hand:** add, reorder, remove and delete using only the keyboard. The teal
outline should always be visible.

## 11. Finish the plan editor

> Read AGENTS.md. A small task in `src/features/draft-plans`,
> `src/components/ChampionSearch.tsx` and `src/index.css`. Change only what is listed,
> and skip the plan.
>
> - When the trigger champion is also an answer, a failed save must focus that answer's
>   Remove button. Now it always focuses the first answer's, so a coach could remove the
>   wrong champion. Keep the other focus rules as they are.
> - Put the choice of which answer to focus in a small pure function, and test it with
>   the trigger champion as the first, second and third answer.
> - The focus outline of "Save plan" is cut off at the bottom. Show all of it, on
>   "Cancel" and "Delete plan" too.
> - When there are three answers, the answer search is disabled but looks usable. Make it
>   look disabled. Keep the hint "Remove an answer before adding another." easy to read.
> - The chosen trigger champion sits about 5px lower than the "They" select. Line them up.
> - Typing a champion from the player's own pool into the answer search says "No champions
>   match that search." Say why instead, such as "Syndra is in Lulit's pool. Choose them
>   above." If they are already an answer, say that.
>
> The pool editor must keep working and looking exactly as it does now. Run the tests and
> the build when you finish.

**Check by hand:** write "If they ban Yone" with the answers Zeri, then Yone. Save. The
teal outline should be on "Remove Yone".

## 12. One-page prep sheet

> Read AGENTS.md, then add a prep sheet: one printed page a coach can take on stage. Use
> the browser's own print window, where a coach can also choose "Save as PDF". Don't add a
> dependency. Skip the plan.
>
> **The button.** Add "Prep sheet" to the top bar, next to "New series". It opens a dialog
> with a game select (starting on the current game, from `currentPlanGameIndex`), a preview
> of the sheet, "Print or save as PDF" and "Close". Escape closes it, and focus goes back to
> the button.
>
> **The sheet**, for the chosen game, from top to bottom:
> - "Game 3 of 5", the Fearless mode, our side, and who picks first.
> - The main warning for this game, if there is one, such as "Lulit is down to one comfort
>   champion: Orianna."
> - One row per player: name, role, comfort champions still free, playable champions still
>   free, and champions that are gone with the reason. If a pool is empty, say "No pool
>   set".
> - Draft plans that can still matter (now and ready), in the panel's order. Leave out
>   answers that are gone. Then list the impossible plans under "Needs a new answer".
> - Every champion locked for us before this game, and for them, with who used it and in
>   which game. If both lists are the same, show one list.
> - An empty box with the title "Notes", using the space that is left.
> - The Riot notice, small.
>
> **Rules.**
> - Put the content of the sheet in a pure function in `src/features/prep-sheet`, with
>   tests. Use `locksFor`, `poolHealth`, `checkPlansForGame` and `problemText`. Never work
>   out locks again.
> - Test it with the example series for games 1, 3 and 5, an empty series, soft mode, and
>   fearless off.
> - In print: only the sheet, black on white, no text under 9pt, and nothing shown by
>   colour alone. No champion images, because browsers can print before they load.
> - It must fit on one page, in both A4 and US Letter, for game 5 of a full series with 15
>   plans. If plans don't fit, show the first ones and say how many more there are. Never
>   cut anything silently.
> - The main screen must keep its layout at 1366 x 768 and 1366 x 650.
>
> Run the tests and the build when you finish. Don't open the print window yourself: it
> blocks the browser.

**Check by hand:** load the example, press "Prep sheet", choose "Save as PDF", and read
the page as if you were on stage with 30 seconds left.

## 13. AI helper: the server part

> Read AGENTS.md. Build the part of the AI helper that runs on the server. No screen yet.
> Don't add a dependency. Skip the plan.
>
> The helper suggests which champions to spend now and which to save for later games. It
> never decides. The rules decide what is legal, and the AI only chooses from that list.
>
> **1. The facts**, in `src/features/ai-helper/draftFacts.ts`, a pure function with tests:
> - The game number, best of, Fearless mode, which side we are, and who picks first.
> - Bans and picks so far in this game, for us and for them.
> - For each role: comfort and playable champions still free, from `poolHealth`, without
>   our own picks in this game.
> - Use champion ids. Never send player names.
>
> **2. The endpoint**, in `api/suggest.ts`, a Vercel function: `export async function
> POST(request: Request)`.
> - Keep it in one file with no imports from `src`, because Node on Vercel may not find
>   them. Type `process.env` with a small `declare`. Add `api` to `include` in
>   `tsconfig.json`.
> - Read the key from `process.env.GROQ_API_KEY`. Never log or return the key, the request,
>   or Groq's own error text.
> - Refuse a request from another website (compare the `Origin` host with the request
>   host), a body over 10 KB, and anything that isn't exactly the facts above: known roles
>   and modes, ids of 1 to 20 letters or digits, and at most 30 champions per list.
> - Call `https://api.groq.com/openai/v1/chat/completions` with `openai/gpt-oss-120b`,
>   `response_format` as a `json_schema` with `strict: true`, `reasoning_effort: "low"`,
>   `include_reasoning: false` and `max_completion_tokens: 2000`. In a strict schema, every
>   field is required and every object has `additionalProperties: false`.
> - If Groq answers 429 or 5xx, try `openai/gpt-oss-20b` once. Stop after 20 seconds in
>   total.
> - The answer is `{ suggestions: [{ role, champion, advice: "pick now" | "save for later",
>   reason }] }`, with 1 to 3 suggestions and one short, simple sentence as the reason.
> - Tell the AI: use only the facts given, say nothing about win rates or patches, never
>   suggest a champion that isn't on that role's list, and in the last game never say
>   "save for later".
> - Check the answer again in code. Drop every suggestion whose champion isn't free for that
>   role, repeats, reasons over 240 characters, and "save for later" in the last game. If
>   nothing is left, return an error.
> - Errors are `{ error: code }` with a fitting status: `bad-request`, `not-allowed`,
>   `busy` (the limit is reached), `not-set-up` (no key) and `unavailable`.
>
> **3. Tests** go in `src/features/ai-helper/`, never in `api/`, because Vercel turns every
> file there into an endpoint. Use a fake `fetch`, never the real Groq. Test every error
> code, the second model, the time limit, and an AI answer with an illegal champion.
>
> Run the tests and the build when you finish. Never ask for the key, and never write one in
> a file.

## 14. AI helper: better advice, and the screen

> Read AGENTS.md. Two parts: better instructions for the AI in `api/suggest.ts`, and the
> screen in `src/features/ai-helper`. Don't add a dependency. Skip the plan.
>
> **1. Better advice.** On the live site, the AI gave reasons such as "Strong lane bully",
> which say nothing about this series.
> - In the endpoint, work out these numbers from the facts and add them to what the AI gets:
>   games left after this one, and for each role how many comfort and playable champions are
>   still free.
> - Replace the system message with this:
>
>   ```
>   You help a League of Legends coach spend champions across a Fearless Draft series.
>   What a pick costs depends on the mode:
>   - hard: a champion picked by either team is gone for both teams in later games.
>   - soft: a champion is gone in later games only for the team that picked it.
>   - ironman: like hard, and banned champions are gone in later games too.
>   - off: nothing is lost between games.
>   Give one to three suggestions, most important first. Start with the role that has the
>   fewest comfort champions left for the games that remain.
>   - "save for later": this champion is worth keeping, and the role has another free
>     champion to play now.
>   - "pick now": the role can afford it, or there is no later game to save it for.
>   Choose only champions from that role's comfort or playable list.
>   Each reason is one short sentence in simple English. It must use the numbers given: how
>   many comfort or playable champions the role has left, and how many games remain. Name
>   the champion to play instead when you say "save for later".
>   Never describe a champion's strength, style, abilities, win rate or patch.
>   Never say "save for later" in the last game or when the mode is off.
>   Good reason: "Orianna is the only comfort mid left with 2 games to go, so play Syndra
>   now."
>   Bad reason: "Strong lane bully with good sustain."
>   ```
> - In code, also drop "save for later" when the mode is off, or when the role has no other
>   free champion.
>
> **2. The screen.**
> - Add "Ask the AI" to the top bar, before "Prep sheet". It opens a dialog with a game
>   select (starting on the current game) and a "Get suggestions" button. Opening the dialog
>   never calls the AI. Only the button does.
> - Each suggestion shows the portrait, the champion, the player's name and role, "Pick now"
>   or "Save for later" in words, and the AI's reason. Under it, show a line from our own
>   rules, such as "Checked: 1 comfort and 2 playable left for Lulit, 2 games after this
>   one."
> - Always show: "AI suggestions can be wrong. You decide." and "Sends champions and roles
>   to Groq, never player names."
> - While waiting, say so and disable the button. After 25 seconds, stop waiting. Ignore an
>   answer that arrives after the dialog closed or the game changed.
> - Explain every error in simple words: `busy` ("The free daily limit may be reached. Try
>   again later."), `not-set-up`, `unavailable`, and no network. Always add that the rest of
>   the app still works.
> - If no player has a pool champion left, or our five picks are in, say so and don't call
>   the AI.
> - Check the answer in the browser too: show only champions that are still free for that
>   role.
> - Keep the last answer in memory for the same facts, so opening the dialog again doesn't
>   use another request. Then the button says "Ask again".
> - The AI never changes the draft, the pools or the plans.
> - Escape closes the dialog, and focus goes back to "Ask the AI". Read the answer and
>   errors out to screen readers. The main screen must keep its layout at 1366 x 768 and
>   1366 x 650.
>
> Put the logic (what to send, checking the answer, error texts, the "Checked" line) in pure
> functions with tests, and use a fake `fetch`. `npm run dev` has no server part, so there
> the dialog should show the `unavailable` text.
>
> Run the tests and the build when you finish. Never ask for the key.

## 15. AI helper: advice that can't contradict itself

> Read AGENTS.md. Change only `api/suggest.ts`, `src/features/ai-helper` and, for the
> dialog, `src/index.css`. Don't add a dependency. Skip the plan.
>
> With the real AI, a card could say "Save for later: Syndra" with the reason "save Orianna
> and play Syndra now". Change the shape of the answer so this can't happen.
>
> **1. The new answer**, in the endpoint, its schema, the browser and the tests:
> `{ suggestions: [{ role, play, save, reason }] }`. `play` is a champion id. `save` is a
> champion id or `null` (`"type": ["string", "null"]`). `advice` and `champion` are gone.
> - In code, in both places: `play` must be free for that role, and each role appears once.
>   `save` must be one of that role's free comfort champions and not the same as `play`.
>   If `save` breaks a rule, or it's the last game, or the mode is off, set it to `null` and
>   keep the suggestion.
> - If the reason names a champion id from the facts, set the reason to an empty string and
>   keep the suggestion. The screen then shows only the "Checked" line.
> - In the system message, keep the part about the modes. Replace everything after it with:
>
>   ```
>   Give one to three suggestions, each for a different role, most important first. Start
>   with the role that has the fewest comfort champions left for the games that remain.
>   - "play": the champion to play in this game, from that role's comfort or playable list.
>   - "save": a comfort champion of that role to keep for a later game, or null.
>   If a role has fewer comfort champions than games left including this one, play a playable
>   champion and save a comfort one. If a role has enough comfort champions, play a comfort
>   one and set "save" to null.
>   In the last game, or when the mode is off, play a comfort champion if there is one, and
>   "save" is always null.
>   "reason" is one short sentence in simple English. It must use the numbers given: how
>   many comfort or playable champions the role has left, and how many games remain.
>   Never name a champion in the reason, because the screen already shows them.
>   Never describe a champion's strength, style, abilities, win rate or patch.
>   Good reason: "Mid has only 1 comfort champion left and 2 more games after this one."
>   ```
>
> **2. The card:** "Play Syndra now" with the portrait, then "Save Orianna for later" with a
> smaller portrait when there is one, then the reason and the "Checked" line. Always use
> champion names from our own data, never ids.
>
> **3. The keyboard:** after pressing "Get suggestions", focus is lost, because the button
> is disabled while waiting. Use `aria-disabled` and ignore the press instead, so focus stays
> on the button.
>
> **4. A saved answer for the example.** Add `savedExample.ts` with
> `export const savedExample: SavedExample | null = null`. It holds the facts, the
> suggestions and the date they were made. A real answer will be added later, so don't
> invent one. When the AI gives an error and the current facts are exactly the saved ones,
> show the error first, and then the saved suggestions under the title "Saved answer from
> <date>, not a new one". They go through the same checks as a new answer. Test it with a
> made-up saved answer in the test file only.
>
> Use a fake `fetch`, and never call the real Groq. Run the tests and the build when you
> finish. Never ask for the key.

## 16. Opponent tendencies: the numbers

> Read AGENTS.md. Count what each LCS team bans and picks, from the hackathon's official
> match data. No screen yet. Don't add a dependency. Skip the plan.
>
> **The data** is in `../stl-hackathon-2026-grid-starter`, outside this project. Read its
> `AGENTS.md` first. It is licensed: never copy a data file, or part of one, into this
> project, and never print whole events. Only totals may be saved here.
>
> **1. The script**, `scripts/scout.py`, for Python 3.14 with only the standard library.
> `STL_DATA_DIR` can change the data folder. If the folder is missing, explain how to get it.
> - Use the matches in `lol/series.csv` whose event starts with "LCS". Stream each file line
>   by line, and use the last full `seriesState` that has games. Skip events without one.
> - Skip series that aren't `valid` and games that aren't finished or don't have 20 draft
>   actions. Print how many were skipped.
> - Turn champion names into ids with `src/data/champions.json`. Stop with an error if a
>   name is unknown.
> - Read the files in parallel, with at most 4 processes.
>
> **2. The counts**, for each team, over four stages: all games, game 1, game 2, and games 3
> to 5 together:
> - Games in that stage, and series in total.
> - Bans by the team, bans against the team, picks by the team, and the team's first pick
>   when it picks first (with how many games that was).
> - These series are Hard Fearless, so a champion picked in an earlier game can't be picked
>   again. For each champion, save `count` and `open`: the games in that stage, for that
>   list, in which nobody had picked the champion earlier in the series. "5 of 9 open games"
>   is fair, "5 of 14 games" is not.
> - Keep the 8 highest counts per list, and leave out champions with a count of 1. Sort by
>   count, then by the share of open games, then by id, so the file is always the same.
>
> **3. The result**, `src/data/lcsTendencies.json`: only these totals, the season, the first
> and last match date, the number of series and games, and "Match data provided by GRID". No
> player names, no match ids, no single drafts.
>
> **4. Tests.** Put the counting in functions that don't read files, and test them with
> small made-up drafts in `scripts/test_scout.py` (`python3 -m unittest`): sides and pick
> order that differ, `open` after an earlier pick, a skipped series, and the order of equal
> counts. In `src/data/`, add a typed `lcsTendencies.ts` and a Vitest test: every champion
> id exists, no count is above `open`, and no `open` is above the games in its stage.
>
> Add `npm run scout` for the script. Run it, the Python tests, `npm test` and the build
> when you finish.

## 17. Scout an opponent: the screen

> Read AGENTS.md. Show the numbers from task 16, and connect them to our own pools and
> plans. Don't add a dependency. Skip the plan.
>
> **1. First, one fix in `scripts/scout.py`.** A file can hold two recordings: match 2885343
> has a real one and then a broken fragment. A new recording starts with a
> `grid-started-feed` event. Keep the last full state of each recording, and use the last
> one that is `valid` and has a finished game. Add a test, and run `npm run scout` again. It
> must count 75 series and 212 games.
>
> **2. The dialog**, in `src/features/scouting`. Add "Scout opponent" to the top bar, before
> "Ask the AI". Load the numbers only when the dialog opens, with a dynamic `import()`.
> - A team select ("Choose a team" first) and four buttons: All games, Game 1, Game 2, Games
>   3 to 5. Remember the team while the page is open.
> - Always show how much data there is: "Sentinels: 43 games in 15 series, LCS 2026". Below
>   10 games in the chosen stage, add "Small sample: treat this as a hint."
> - Four lists, 5 rows each: "They ban", "They pick", "Their first pick", "Banned against
>   them". A row has the portrait, the name, a thin bar, and "28 of 40 open games (70%)".
>   Explain once: "Open games: nobody had picked the champion earlier in the series."
>
> **3. "What this means for us"**, at the top of the dialog, for the current game (from
> `currentPlanGameIndex`), using the opponent's numbers for that stage of the series:
> - Look at each player's free comfort champions. If this opponent bans one in at least 20%
>   of its open games, with a count of at least 3, show it: "They ban Orianna in 5 of 20 open
>   games (25%). Orianna is Lulit's last comfort champion."
> - Say whether there is a plan for it: "Your plan: Syndra, or else Viktor", without answers
>   that are gone, or "No plan yet for this ban."
> - Put last comfort champions first, then the highest share. Show at most 4.
> - If there is nothing, say "They rarely ban your free comfort champions." If no pools are
>   set, say so instead.
>
> **4. "How they change"**: the 5 champions they ban most in games 3 to 5, each with its
> share in game 1, such as "Game 1: 13%, games 3 to 5: 46%". If a champion isn't in the
> saved game 1 list, write "Game 1: not in their top 8". Do the same for picks. Show this
> only when both stages have at least 5 games, and otherwise say why not.
>
> **Rules.**
> - Pure functions with tests for the rows, "What this means for us" and "How they change".
> - It never changes the draft, the pools or the plans, and nothing goes to the AI helper.
> - Always show "Match data provided by GRID" and the dates. No team logos.
> - Escape closes it, and focus goes back to the button. The dialog scrolls inside, never
>   sideways. The main screen must keep its layout at 1366 x 768, 1366 x 650 and 1110 x 700.
>
> Run the Python tests, `npm test` and the build when you finish.

## 18. Polish before the video

> Read AGENTS.md. Small repairs only, no new features. Don't add a dependency. Skip the
> plan.
>
> **Scouting**
> - When a plan for the ban exists but all its answers are gone, say "Your plan has no
>   answers left." Keep "No plan yet for this ban." for when there is no plan. Test both.
> - Say which numbers "What this means for us" uses: "Before game 3, using their games 3 to
>   5."
> - The focus outline of the opponent select is cut off on the left. Show all of it.
>
> **AI helper**
> - The AI says "3 games remaining" and our line says "2 games after this one". Both count
>   correctly, but it looks like a mistake. In the system message, add: "Always count games
>   as 'games after this one', using gamesLeftAfterThis." Change our line only if needed.
> - When the AI gives an error and there is already a real answer for the same facts in
>   memory, keep showing that one instead of the saved example. Test it.
>
> **Phones** (390 x 844)
> - The page is 429px wide, because the top bar doesn't wrap. The series length and mode
>   selects are crushed, and "Prep sheet" is cut off. Let the bar wrap: the selects in one
>   row, the buttons below in two columns. The page must never scroll sideways, except inside
>   the pool health table.
> - Buttons, selects and draft turns are at least 40px high on phones.
> - The prep sheet preview must keep its real width of 7.6in and scroll inside its box. Now
>   it gets narrow, so the wrong number of plans is printed.
>
> **The page itself**, in `index.html`: a clear title and description, `theme-color`, and
> an own simple SVG icon in `public/` (not a Riot, League or Cloud9 logo). Add `og:title`
> and `og:description` for shared links.
>
> The desktop layout must stay exactly the same at 1366 x 768, 1366 x 650, 1110 x 700 and
> 1920 x 1080. Run the tests and the build when you finish.

## 19. Cloud9's own numbers, and who won

> Read AGENTS.md. Count two more things from the match data: who won, and what Cloud9's
> current lineup plays. No screen yet. Don't add a dependency. Skip the plan.
>
> The data rules from task 16 still count: never copy a data file or part of one into this
> project, never print whole events, and save only totals.
>
> **1. Wins**, in `scripts/scout.py`. Each finished game has two `teams`, and exactly one has
> `won: true`. If that isn't so, stop with an error that names the series.
> - Each stage of each team gets `wins`: how many of its games the team won.
> - Each champion in `picksByTeam` gets `wins`: how many of the games in which this team
>   picked it were won. Leave the other lists as they are, because a ban doesn't win a game.
>
> **2. Cloud9's champions**, in a new file `src/data/cloud9Pools.json`.
> - The team is called "Cloud9 Kia". Its current lineup is the five players of its last
>   counted game. A player's champion is in `teams[].players[].character` of each game.
> - The data has no roles, so put this map in the script: Thanatos top, Blaber jungle, Loki
>   mid, Tactical bot, Vulcan support. Trim the names, because some end with a space. If a
>   player of the current lineup isn't in the map, stop with an error.
> - Per role: the games this player played for Cloud9, and each champion with `count` and
>   `wins`, for champions picked at least twice. Sort by count, then by id.
> - Give each champion a level. Picked in at least 4 games: `comfort`, 4 at most. The next
>   ones: `playable`, 4 at most. Leave out the rest.
> - Save the role only, never a player name. Add the first and last match date of this
>   lineup's games and "Match data provided by GRID".
>
> **3. Types and tests.**
> - Python tests with small made-up games: wins per stage, wins per pick, a game without
>   exactly one winner, a player who left before the last game, and two champions with the
>   same count.
> - Update `lcsTendencies.ts`, and add a typed `cloud9Pools.ts`. Vitest checks: every
>   champion id exists, `wins` is never above `count` or `games`, all five roles are there,
>   and the wins of all teams together equal the number of games.
>
> Run `npm run scout`. It must still count 75 series and 212 games, and no existing number
> may change. Then run the Python tests, `npm test` and the build.

## 20. Cloud9 in the draft room

> Read AGENTS.md. Show the numbers from task 19, so a Cloud9 coach sees their own team here.
> Don't add a dependency. Skip the plan.
>
> **1. "Load Cloud9's champions"**, a button inside the pool editor and beside "Load an
> example" when no pools are set.
> - It fills the five pools from `cloud9Pools`, with the names "C9 Top", "C9 Jungle", "C9
>   Mid", "C9 Bot" and "C9 Support". It changes only the pools, never the draft or the plans.
> - If any pool has champions, ask first with our own confirmation dialog.
> - Below the button: "From their LCS 2026 picks. Comfort: picked in 4 or more games. Match
>   data provided by GRID." A coach can edit everything afterwards.
> - Load the numbers with a dynamic `import()`.
>
> **2. Results in "Scout opponent".**
> - Next to the sample size: "Won 15 of 24 games in this stage."
> - In "They pick", add the result to each row: "won 7 of 11". Below 5 picks, write "too few
>   games to judge" instead.
> - Explain once: "Results show what happened, not why. A win has many causes."
>
> **3. When the chosen team is Cloud9 Kia**, "What this means for us" makes no sense. Show
> "What opponents know about us" there instead, for the same stage as before:
> - Cloud9's comfort champions, from `cloud9Pools`, that opponents ban in at least 20% of the
>   open games, with a count of at least 3: "Opponents banned Nocturne in 9 of 16 open games
>   (56%). Nocturne is a comfort champion of our jungler." Highest share first, 4 at most.
> - Then Cloud9's most common first pick in that stage, with its count and open games.
> - If there is nothing, say "No clear habit in this stage."
> - Change the list titles for this team: "We ban", "We pick", "Our first pick", "Banned
>   against us". Call the last part "How we change".
>
> **Rules.**
> - Pure functions with tests for the pools, the results and "What opponents know about us".
> - No predicted win chance anywhere, and no logos. Nothing new goes to the AI helper.
> - Keyboard, focus and Escape work as before. The main screen keeps its layout at 1366 x
>   768, 1366 x 650 and 1110 x 700, and nothing scrolls sideways at 390 x 844.
>
> Run the Python tests, `npm test` and the build when you finish.
