# Super Dave Cannon

A browser arcade game for PC. Time the shot, launch Super Dave out of a sweeping cannon, and try to land him on the Uptown Charlotte skyline.

This is an original game. It uses the timing-and-ragdoll idea of a cannon stunt game as a style reference only. The character, city, art, sounds, and code are original.

[Play Here](https://swiftsolves-msft.github.io/SuperDaveCannon/) or [Play Here](https://super-dave-cannon.apps.grok.bot/)
## How to play

The cannon sweeps up and down on its own. Click or press Space to launch Super Dave, who wears a red, white, and blue star-spangled tracksuit.

- Land on a rooftop to score. The successful landing zone is the inner part of each roof.
- Stick the lit helipad on 550 South Tryon for the jackpot.
- Miss, and Dave ragdolls into awnings, AC units, building faces, the gaps between buildings, or Tryon Street.
- Rounds are short. After each landing or crash, launch again.

The skyline is a stylized 3D view of a few Charlotte landmarks, drawn so the silhouettes stay readable. Neighboring towers stand apart, with an alley about three-eighths of a building width between them:

- **Bank of America Corporate Center** — tallest tower, stepped crown of glowing masts
- **550 South Tryon** (formerly Duke Energy Center) — handlebar top and open aperture
- **Truist Center** — Art Deco tower that flares toward the top
- **Bank of America Stadium** — bowl in the background

## Controls

| Input | Action |
| --- | --- |
| Mouse click or Space | Start, launch, or take the next shot |
| R or Restart | Reset score and start a fresh run |
| M | Toggle sound |

Best score is saved in the browser.

## Scoring

| Landing | Points |
| --- | --- |
| Helipad jackpot | 1000 |
| Bank of America Corporate Center roof | 750 |
| 550 South Tryon roof | 550 |
| Truist Center roof | 450 |
| Tryon Street roof | 200 |
| Crash, with a consolation | 25 |

Score adds up across launches in a run. Best is the highest run total.

## Run locally

The game is static files. No build step is required.

```bash
python3 -m http.server 8080
```

Then open [http://localhost:8080](http://localhost:8080).

A local server is required because the game uses JavaScript modules. Opening `index.html` directly from disk will not load them.

Three.js r160 is vendored in `vendor/three.module.js` under the MIT license.

## Publish on GitHub Pages

1. Create a GitHub repository, for example on the `swiftsolves-msft` account, and push this folder to the `main` branch.
2. On GitHub, open **Settings → Pages**.
3. Set **Source** to **Deploy from a branch**.
4. Choose branch **main** and folder **/ (root)**.
5. Save. After GitHub finishes publishing, the game is at `https://<user>.github.io/<repo>/`.

All paths are relative, so the game works from a project Pages URL.

## Project layout

```
index.html          Game page
css/game.css        HUD and menus
js/game.js          Cannon, camera, scoring, input
js/city.js          Charlotte skyline
js/ragdoll.js       Super Dave flight and crash physics
js/audio.js         Procedural sound effects
js/textures.js      Canvas textures
vendor/             Three.js
```
