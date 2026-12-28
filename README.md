# Fearless Draft Room

A draft planner for League of Legends coaches playing Fearless Draft, where a
champion picked in one game of a series can't be picked again later in it.

Coaches track this in spreadsheets today. By game four, half of a player's
comfort champions can be gone, and a spreadsheet won't warn you in time.

**Status:** in development. The Fearless rules come first, then the screens.

## Run it

```sh
npm install
npm run dev     # the app
npm test        # the rules
npm run build   # type check and production build
npm run champions   # refresh the champion list after a new patch
```

## Credits

Champion names and images come from Riot Games' Data Dragon.

Fearless Draft Room isn't endorsed by Riot Games and doesn't reflect the views
or opinions of Riot Games or anyone officially involved in producing or managing
Riot Games properties. Riot Games, and all associated properties are trademarks
or registered trademarks of Riot Games, Inc.

## Licence

[MIT](LICENSE)
