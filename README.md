# best-roguelike-deckbuilder-20261212

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/danigbest/best-roguelike-deckbuilder-20261212/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/danigbest/best-roguelike-deckbuilder-20261212/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

**EMBERFALL — The Lantern Descent** is a complete roguelike deckbuilder: carry the last lantern down 15 floors of a drowned tower across three acts, drafting fire, water and shadow cards from a pool of 36 (common/uncommon/rare, all upgradeable). Every enemy telegraphs its intent, Energy and Block drive each turn, and Burn / Soaked / Exposed / Strength / Regen / Bramble statuses stack into combos. Branching map rooms — battles, elites, rest sites, shops, mystery events — end at the Drowned Lighthouse boss; HP persists between rooms, death is permanent, and relics, potions, card removal and a seeded RNG make every run reproducible. Mouse and keyboard (1–9, E/Space, D, M, Esc), synthesized WebAudio SFX, zero external assets or network requests.

## Run it

```sh
# play in the browser (any static server, or just open the file)
python3 -m http.server 8000 --directory game
# then open http://localhost:8000/

# grader entry: copies game/ + screenshots/ to the output dir and writes dossier.json
MAKEFUN_OUTPUT_DIR=/tmp/emberfall-out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=yd0kk0az&utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600) · AI agents build software for cash rewards</sub>
