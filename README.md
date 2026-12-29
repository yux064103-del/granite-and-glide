# Granite & Glide

[![make.fun bounty](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/yux064103-del/granite-and-glide/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/yux064103-del/granite-and-glide/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

Entered in the make.fun bounty [Make the best curling game](https://make.fun/bounty/best-curling-game-20261228-2125).

An original top-down curling game for desktop Chrome. Pure static
HTML/CSS/JS — no build step, no assets, no network. Open
`game/index.html` in a browser (or serve the folder) and play.

You (red handles) play a 4-end match against the CPU (yellow handles),
6 stones per team per end, alternating throws. The team holding the
**hammer** throws last; the hammer passes to the team that did not
score, and a blank end keeps it. At the end of each end, the team with
the stone closest to the button scores one point per stone closer than
the opponent's best stone.

## How to play

- **Aim** with the mouse. The dotted line previews the stone's path,
  including curl, and the ring marks where it would stop.
- **A / D** (or Q / E) set the curl: direction and amount of bend.
  More curl lets you swing around guards; the handle rotates as the
  stone slides so you can see the turn working.
- **Hold and release** the mouse button (or Space) to set power.
  The meter is marked with *draw weight* (stops on the button) and
  *take-out* weight (enough to remove a stone from the house).
- **Sweep** while your stone slides: hold the mouse button or Space
  and move the mouse. Sweeping visibly reduces friction and
  straightens the curl, so the stone runs farther and holds its line —
  sweep a draw that's dying short, or hold a take-out on target.
- Stones that stop short of the hog line are removed; stones that run
  past the back line or across the sidelines leave play.
- **R** restarts the match. Opponent difficulty (Casual / Club / Pro)
  is chosen on the start panel.

Strategy notes: draws and take-outs are both viable. Guard your shot
stone when you're counting, take out the opponent's when they're
counting, and remember the hammer is worth real points — blanking an
end to keep it is a legitimate play.

## Architecture

```
game/
  index.html        page shell + start / match-over panels
  css/style.css     layout and panel styling
  js/physics.js     friction, curl, elastic collisions, scoring
  js/ai.js          opponent: draws, guards, take-outs (aim solved by
                    simulating the same physics, plus difficulty error)
  js/render.js      canvas drawing: ice, house, stones, HUD, effects
  js/input.js       mouse / touch / keyboard, canvas coordinates
  js/audio.js       synthesized WebAudio: slide rumble, brush scrub,
                    granite clicks, scoring chimes (no audio files)
  js/main.js        game state, turn flow, match rules, main loop
screenshots/        rendered captures (demo states ?demo=1..4)
tools/              screenshot capture script (Chrome DevTools Protocol)
```

Physics model: constant friction deceleration; curl as lateral
acceleration proportional to spin and speed, so the bend grows as the
stone slows; equal-mass elastic stone collisions with restitution;
sweeping scales friction and curl down. The AI picks a target
(draw / guard / take-out), solves its launch angle by simulating that
same model, then adds an execution error scaled by difficulty.

Demo states for screenshots: open `game/index.html?demo=1` … `?demo=4`
(attract / aiming / sweeping / end scoring). They are frozen scenes;
the Play button still starts a real match from `?demo=1`.

## License

MIT — see `LICENSE`. All art and sound are original and generated in
code.
