# Beer Time – project instructions

Original online slot game (bajor sörcsarnok téma). Owner: Mike. Talk to Mike in **Hungarian**.
Game text, code and comments are in English.

## How we work
- Work in the numbered steps of `docs/GDD.md` → "Roadmap". **Stop after every step**, summarise what was done,
  and tell Mike what comes next and which model / effort level to use for it.
- Mike makes the design decisions. If the math or tech contradicts a decision, explain it and ask; do not
  silently override. Record every decision or deviation in `docs/GDD.md` → "Döntésnapló".
- Original IP only: no names, art, sounds or feature names copied from other slots (e.g. Pragmatic's
  "Sweet Bonanza", Hacksaw's "Le Bandit"/"BonusHunt"). Generic mechanics (tumble, scatter pays) are fine.

## Single source of truth
- `math/config.json` holds every number of the game: paytable, weights, Foam Meter, features.
  The C simulator, the JS engine, the server and the client all read it. Never hard-code math elsewhere.
- Rules are defined in `docs/GDD.md` → "Pontos szabályok". `math/sim/beer_sim.c` is the reference
  implementation; the JS engine must match it (cross-check RTP and hit rate within statistical error).
- After any change to `math/config.json` or the rules: rerun `node math/tools/tune.mjs` (if targets moved)
  and `node math/tools/report.mjs`. `math/REPORT.md` is generated – never edit it by hand.

## Commands
```
node math/tools/tune.mjs [--quick]     # tune weights to the RTP targets, rewrites config.json (~20 min)
node math/tools/report.mjs [--scale s] # 1e9-spin verification + math/REPORT.md (~10 min; --scale 0.01 for a dry run)
node math/tools/flatten.mjs            # config.json -> flat format for the C simulator
```
The simulator is compiled automatically into `math/build/` (gcc, -O3). The workspace has 2 cores.

## Tech constraints
- No third-party dependencies: vanilla JS, Canvas 2D, Node built-ins, Web Audio. (npm/pip installs are
  blocked in this environment.)
- Outcomes are decided by the engine (server in production, same engine module in the client demo),
  using a cryptographic RNG (`crypto.getRandomValues` / `crypto.randomInt`), never `Math.random`.
- Mobile portrait first. No autoplay, no turbo. Show RTP and max win; show session time and net result.

## Layout
```
docs/GDD.md            game design document (rules, decisions, roadmap)
math/config.json       all game numbers
math/sim/beer_sim.c    Monte Carlo reference simulator
math/tools/*.mjs       flatten / tune / report scripts (Node, no deps)
math/REPORT.md         generated math report
math/results/*.json    raw results of the last tuning / report runs
client/src/art.js      all art (cel style, BLOCK font, Petra, UI kit)
client/src/fx.js       particles, tumble grid view, foam flood, shake
client/src/audio.js    synthesised music (2 polkas) + sound effects
client/*.html          gallery / sound previews; `node client/tools/build.mjs <page>` -> client/dist/ (standalone)
```
