# Snake — Vim Keys (hjkl)

An OOP-based Snake game with a polished UI. Navigate using vim keys (h, j, k, l). Includes pause, restart, scoring, and persistent hi-score.

## Features

- Class-driven architecture: Game, Grid, Snake, Food, HUD, Input
- Smooth fixed-timestep loop, grid movement on 20px tiles
- Beautiful neon UI, responsive canvas, glass overlay
- Pause/Resume, Start/Restart overlay
- Local hi-score saved in your browser
- Controls: vim keys (h/j/k/l) and arrow keys

## Controls

- Move: h (left), j (down), k (up), l (right)
- Pause/Resume: Space
- Start/Restart: Enter or the Start button

## Run (with Live Server)

1. Open this folder in VS Code.
2. Right-click `index.html` → “Open with Live Server”, or click the “Go Live” button.
3. The game will open in your browser. Press Enter or click Start.

Tip: If controls don’t respond, click on the game canvas once to focus it.

## Notes

- The logical playfield is 800×800 on a 20px grid (40×40). Rendering accounts for device pixel ratio for crisp visuals.
- Snake cannot reverse direction into itself.
- Each food gives +10 points and slightly increases speed up to a cap.

## Structure

- `index.html` – layout and overlay UI
- `style.css` – theme and presentation
- `index.js` – all game classes and loop

Enjoy and tweak!
