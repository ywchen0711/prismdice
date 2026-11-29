# 晶骰萌獸 · Prismdice

A cute monster-collecting game in Traditional Chinese and English, built on the look and parts of 晶境漫遊 · Prismwander (three.js block worlds, menus, sound). It plays in the browser, on iPad and phones as well as computers.

## How it plays

- **Buy monsters.** Start with a friend of your choice (fire, water or grass) and some coins; the shop sells plain monsters and restocks every five wins.
- **Fight for coins.** Take a team of three to one of eight lands. Battles play out by themselves on a little block island: monsters strike the foe they fare best against and use their element's art every few turns. Win to earn coins and experience.
- **Roll dice.** Coins buy dice of five grades (wood, bronze, silver, gold, prism). Every roll gives a monster; the dearer the die, the rarer it tends to be. A duplicate raises its stars.
- **Go richer.** Each land has ten fights; beat the guardian in the tenth to open the next land, where foes are stronger and wins pay far more.
- **300 monsters** in eight elements (fire, water, grass, bolt, ice, earth, light, dark) and five rarities (N, R, SR, SSR, UR); the rarest are the beasts of the old Chinese classics drawn small and round. The book records every one you meet.
- **Elements:** fire beats grass and ice, water beats fire and earth, grass beats water and earth, bolt beats water and ice, ice beats grass and bolt, earth beats fire and bolt; light and dark beat each other.
- **Train** monsters with coins, **sell** spares, switch the language any time.

## iPad

Tap to play; the layout works upright and sideways. Add it to the home screen for a full-screen app.

## The great land

- **The whole of 晶境漫遊's world** (1290 by 966 blocks, 64 high), generated the same for everyone and built in chunks around the team: meadows, forests, a marsh, a mushroom grove, a lake, the coast, a red mesa, a volcano, an old capital's ruins, grey mountains, a frozen plain, the Prism Spire and the isles of the Eastern Sea. Six villages, where no monsters come.
- **Go anywhere.** Walk up one-block steps, jump, swim the lakes and the sea. A stick and jump button on touch screens; WASD, Space and the mouse on a computer; drag to look, pinch or the wheel to zoom.
- **Wild monsters** of each region's kind, stronger the farther from Hearthvale. Now and then a ✨ rare one shines and keeps its distance: beat it and it joins you.
- **Treasure.** Chests hide on peaks, isles and in ruins: coins, free dice, sometimes a monster.
- **Home stones.** Touch one and you can travel back to it from the world map; beaten, you wake at the last one touched.
- **The eight legendary beasts** (the eight UR) wait on the eight hardest-to-reach places of the land; beaten, each joins you.

## Battles

Battles run in real time on a little island: all six monsters move and strike at once, each by its **tactics**, set beforehand for every monster (presets: Vanguard, Shooter, Tank, Healer, Assassin; or each setting by itself): whom to go for (nearest, weakest, one it beats, strongest, the back row, whoever hits its friends), where to stand (charge in, keep away, guard a friend), when to use its art (as soon as ready, when foes bunch up, when a friend is hurt, saved for a strong foe) and when to fall back. Water, bolt, ice and light shoot from afar; the rest close in.

Every art leaves a mark (wet, burning, chilled, holy, cursed) and the next element to land on it sets off a reaction: wet + bolt shocks and stuns, wet + ice freezes, wet + fire boils, chilled + earth shatters, chilled + fire melts, burning + grass spreads the fire, burning + water blinds with steam, holy + dark eclipses, cursed + light purifies. Earth taunts and shields, grass and light heal, and SSR and UR have a great area art. The wild ones use tactics and reactions too, and are a little tougher than their numbers: a well-matched team beats a stronger one that is not.

## Traits

Every monster has one trait, stronger the rarer it is. Field traits work while the monster is in the team: Lucky (more rare monsters, richer chests, a roll may come up one rarity higher), Wealth (more coins), Studious (more experience), Treasure Nose (richer chests, nearby chests on the map). Fighting traits: Keen Eye, Quick Start, Regrowth, Counter, Nimble, Thorns, Stubborn, Double Hit, Armour Break, Bulwark, Drain, and team-wide Rally, Protector and Tailwind.

## The leaderboard and the market

- **Leaderboard.** Team power, monsters collected and coins earned, for everyone who plays on ywchen0711.github.io (the lobby's account; a guest is an anonymous account, and the name is the lobby's).
- **Market.** List a monster for coins or for a monster you want; another player takes it and the coins or the monster come to you the next time you play. Taking a listing happens in one step on the server, so two players can never both get it.
- **Cloud save.** The game is saved to the lobby's account too, so it continues on any device.

The leaderboard and the market need `supabase/prismdice.sql` run once in the Supabase project of the lobby.
