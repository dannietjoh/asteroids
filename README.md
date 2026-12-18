# Asteroids

A simple Asteroids game built with plain JavaScript and HTML5 Canvas — no dependencies.

## Run it

Open `index.html` in any browser.

## Controls

| Key | Action |
| --- | --- |
| ← / → (or A / D) | Rotate ship |
| ↑ / W | Thrust |
| Space | Shoot |
| H | Hyperspace (random teleport, 15% chance of malfunction) |
| R | Restart |

## Features

- Inertial ship physics with screen wrapping
- Asteroids that split into smaller pieces when shot
- Scoring (20 / 50 / 100 points for large / medium / small)
- 3 lives, invulnerability on respawn, new wave when the screen is cleared
- Retro sound effects generated with the Web Audio API (no audio files)
- High score persisted in `localStorage`
- Hyperspace teleport with a classic 15% malfunction risk
