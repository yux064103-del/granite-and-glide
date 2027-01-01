# Granite & Glide — 8 Ends, 16 Stones, 3 Ice Sheets, 1 Hammer

[![make.fun bounty](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/yux064103-del/granite-and-glide/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/yux064103-del/granite-and-glide/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125)

Entered in the make.fun bounty [Make the best curling game](https://make.fun/bounty/best-curling-game-20261228-2125).

An original top-down curling game for desktop Chrome. Pure static
HTML/CSS/JS — no build step, no assets, no network. Open
`game/index.html` in a browser (or serve the folder) and play.

You (red handles) play an 8-end championship match against a named
rival skip (yellow handles), 8 stones per team per end — 16 stones an
end — alternating throws, on your choice of three ice sheets. The team holding the
**hammer** throws last; the hammer passes to the team that did not
score, and a blank end keeps it. At the end of each end, the team with
the stone closest to the button scores one point per stone closer than
the opponent's best stone.

## Features

- **Three ice sheets, real physics**: Aurora (fast ice, big curl),
  Glacier (heavy ice, straight stones) and Midnight (championship
  ice) each change friction and curl, so draw weight must be relearned
  per sheet. **Three named rival skips**: Pip Anders, Mara Voss and
  Champion Ingrid Hale.
- **Full match rules**: 8 ends, 8 stones per team per end, hammer
  (last stone) passing to the team that did not score, blank ends
  keeping the hammer, hog-line removal, and closest-stone scoring.
- **Shot caller**: while you aim, the game labels the shot you are
  lining up — *Draw*, *Guard*, *Freeze*, *Take-out* or *Peel* — from
  the simulated finish, the weight, and the stones it would meet.
- **Readable scoreboard**: per-end score history grid, stones-remaining
  pips for both teams, a badged hammer, a live "counting ×N" tag over
  the house with the shot stone ringed, score count-up after each end,
  and an end-summary card.
- **Last-stone drama**: the hammer's last stone of the final end gets
  its own "LAST STONE!" banner — everything rides on one take-out or
  draw, with both sweepers working the stone home.
- **Arena presentation**: spotlit pebbled ice with a house at both
  ends, frost and light reflections, crowd rows, clean rink boards,
  big granite stones with shadows and rotating handles, two sweepers
  and a deliverer on the ice, a fading trail ribbon behind every
  sliding stone, ice shards bursting off take-out impacts, a glowing
  trajectory preview with target reticle, clean brush streaks, result
  banners ("Take-out!", "On the button!", "Guard up"…), and confetti
  on a scored end and a match win. All art is original and drawn in
  code; all sound is synthesized WebAudio.
- **CPU opponent** at Casual / Club / Pro difficulty that draws,
  guards and takes out by simulating the same physics you get.

## How to play

- **Aim** with the mouse. The dotted line previews the stone's path,
  including curl, the reticle marks where it would stop, and the shot
  caller names the shot.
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
- **R** restarts the match. Rival skip and ice sheet are chosen on the start panel.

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
  js/render.js      canvas drawing: arena, boards, crowd, ice, house,
                    stones, scoreboard HUD, banners, effects
  js/input.js       mouse / touch / keyboard, canvas coordinates
  js/audio.js       synthesized WebAudio: slide rumble, brush scrub,
                    granite clicks, scoring chimes (no audio files)
  js/main.js        game state, turn flow, match rules, shot caller,
                    result banners, main loop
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
