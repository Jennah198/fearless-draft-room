# Fearless Draft Room

A draft planner for League of Legends coaches playing Fearless Draft, where a
champion picked in one game of a series can't be picked again later in it.

Coaches track this in spreadsheets today. By game four, half of a player's
comfort champions can be gone, and a spreadsheet won't warn you in time.

**Try it:** https://fearless-draft-room-theta.vercel.app. Press "Load an example" to
see a series two games in, or
"Load Cloud9's champions" to plan with their real LCS picks.

**Status:** finished and online. It has the series board, pool health, draft plans,
opponent scouting, an AI helper and a one-page prep sheet.

## Run it

```sh
npm install
npm run dev     # the app
npm test        # the rules
npm run build   # type check and production build
npm run champions   # refresh the champion list after a new patch
```

Opponent scouting shows totals from 75 official LCS matches, provided by GRID for the
Cloud9 x JetBrains hackathon. The match files are licensed, so they aren't in this
repository. `npm run scout` counts them again if the
[data repository](https://github.com/cloud9esports/stl-hackathon-2026-grid-starter) is
next to this one (Python 3.14).

The AI helper runs only on the deployed site and needs a `GROQ_API_KEY` there. Without
it, everything else still works. It sends champions and roles to Groq, never player names.

## Credits

Champion names and images come from Riot Games' Data Dragon.

Fearless Draft Room isn't endorsed by Riot Games and doesn't reflect the views
or opinions of Riot Games or anyone officially involved in producing or managing
Riot Games properties. Riot Games, and all associated properties are trademarks
or registered trademarks of Riot Games, Inc.

## Licence

[MIT](LICENSE)
