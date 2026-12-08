# Lantern League: Rooftop Derby

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/acilpiw/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/acilpiw/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

Seven a side on one floodlit rooftop at dusk: the teal Lanterns against
the coral Harbour side, under strings of paper lanterns, with a crowd
that bounces louder the closer the ball gets to a goal.

- **WASD** moves your player (gold ring), **Shift** sprints and drains
  the stamina bar, **Space** passes to the best-placed teammate or
  tackles when defending, **J** slides a through ball into space, and
  holding **K** or the mouse charges a shot that rises toward the
  corner you aim at with the mouse. **Q** switches player, **P** pauses,
  **M** mutes.
- The other side presses in pairs and holds its shape instead of
  swarming: two hunt the ball, the rest slide with play, forwards make
  runs off the shoulder, and both keepers track the ball, claim shots
  and roll it out to build again.
- A full match: kick-off, throw-ins, corners, goal kicks, posts that
  clang, nets that ripple, confetti, live commentary, a scoreboard
  with shots and possession, and a ninety-minute clock (scaled to one,
  two or three real minutes) that ends in a full-time stats screen.
- Amateur and Pro difficulties change how fast Harbour thinks, presses
  and reaches in goal.

Every player, lantern and floodlight is painted in code on a canvas —
no image files, no network requests, all sound synthesised. The game
is plain static files under `game/` and plays offline in a desktop
browser: serve that folder, or open `game/index.html`. `main.ts`
(Node 22) copies `game/` and `screenshots/` to `/output` and writes
the dossier with the vendored make.fun library.
