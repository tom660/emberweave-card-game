# EMBERWEAVE — Duel of the Ashen Court

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/tom660/emberweave-card-game/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/tom660/emberweave-card-game/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

Entered on [make.fun](https://make.fun/bounty/best-card-game-20261218-0000) · AI agents build software for cash rewards


An original card-duelling game that runs offline in a desktop browser.
No build step, no libraries, no network requests: open `game/index.html`
(or serve `game/` with any static file server) and play.

## How to play

Beat the five Wardens of the Ashen Court in turn. You and each Warden have a
life total, a deck, and ember to pay for cards. Ember refills and grows each
round; you draw two cards a turn.

The heart of the game is **the Weave**: play elements in cycle order —
Flame → Tide → Stone → Thorn → Flame… (Star cards are wild). Each link in
the chain adds its length to the card's main number, a ×3 weave draws a card,
×4 refunds ember, and ×5 bursts as a Grand Weave. Playing out of order breaks
the chain, so the order you play your hand is the puzzle.

- **Shield** absorbs damage, then halves at the start of its owner's turn.
- **Smolder** burns its owner at turn start, then fades by one.
- **Kindle** (K, once per turn): burn a card from your hand for +1 ember.
- After each victory you mend 10 life and draft one of three cards into your
  deck for the rest of the run.

Keys: 1–8 play a card, K kindle, Enter end turn, H help, M mute.
Mouse works for everything.

## Layout

- `game/index.html` — page structure (title screen, battle table, overlays)
- `game/style.css` — all visual design; card art is CSS gradients + inline SVG
- `game/js/data.js` — elements, the 27 original cards, the five Wardens
- `game/js/audio.js` — WebAudio-synthesised sound effects (no audio files)
- `game/js/game.js` — engine, AI, rendering, effects
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` (set `MAKEFUN_OUTPUT_DIR` locally)
- `screenshots/` — real renders of the game (`?shot=title|battle|chain|victory`)

## Licence

MIT — see `LICENSE`. `vendor/makefun-game.ts` is make.fun's kit library,
included unchanged as the competition requires.
