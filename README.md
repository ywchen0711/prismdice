# 晶骰萌獸 · Prismdice

A cute monster-collecting game in Traditional Chinese and English, built on the look and parts of 晶境漫遊 · Prismwander (three.js block worlds, menus, sound). It plays in the browser, on iPad and phones as well as computers.

## How it plays

- **Buy monsters.** Start with a friend of your choice (fire, water or grass) and some coins; the shop sells plain monsters and restocks every five wins.
- **Fight for coins.** Take a team of three to one of eight lands. Battles play out by themselves on a little block island: monsters strike the foe they fare best against and use their element's art every few turns. Win to earn coins and experience.
- **Roll dice.** Coins buy dice of five grades (wood, bronze, silver, gold, prism). Every roll gives a monster; the dearer the die, the rarer it tends to be. A duplicate raises its stars.
- **Go richer.** Each land has ten fights; beat the guardian in the tenth to open the next land, where foes are stronger and wins pay far more.
- **200 monsters** in eight elements (fire, water, grass, bolt, ice, earth, light, dark) and five rarities (N, R, SR, SSR, UR); the rarest are the beasts of the old Chinese classics drawn small and round. The book records every one you meet.
- **Elements:** fire beats grass and ice, water beats fire and earth, grass beats water and earth, bolt beats water and ice, ice beats grass and bolt, earth beats fire and bolt; light and dark beat each other.
- **Train** monsters with coins, **sell** spares, switch the language any time.

## iPad

Tap to play; the layout works upright and sideways. Add it to the home screen for a full-screen app.

## The open land, the leaderboard and the market

- **Explore.** All eight lands are one island of blocks. Tap the ground (or use WASD / arrows) to walk; wild monsters wander each land and a fight starts when you meet them; each land's guardian waits on its shrine. Nothing is locked, but a land far beyond your team warns you. Lands you have visited can be travelled to from the map. Auto walks you to the next wild group after each win.
- **Leaderboard.** Team power, monsters collected and coins earned, for everyone who plays on ywchen0711.github.io (the lobby's account; a guest is an anonymous account, and the name is the lobby's).
- **Market.** List a monster for coins or for a monster you want; another player takes it and the coins or the monster come to you the next time you play. Taking a listing happens in one step on the server, so two players can never both get it.
- **Cloud save.** The game is saved to the lobby's account too, so it continues on any device.

The leaderboard and the market need `supabase/prismdice.sql` run once in the Supabase project of the lobby.
