# Surf blueprint

A Counter-Strike style surf course for the phone browser: one timed course, medals, coins and a shop.

| File | What it holds |
| --- | --- |
| `items.js` | Shop items and prices, bronze, silver and gold times, coins for each |
| `course.js` | The ramps, as a list |
| `physics.js` | Surf movement and every number that sets the feel (`TUNE`) |
| `hands.js` | First person hands and weapon tricks (looks only) |
| `models.js` | Loads the models, bends the hands, lights them |
| `audio.js` | Music and sound effects, made in code |
| `store.js` | Saved coins, items, settings and best time (this browser only) |
| `game.js`, `index.html` | View, steering, menus, shop |
| `art/`, `models/` | Blender scripts, and the models they produce |
| `vendor/` | three.js 0.160 (MIT) |

Run it: `python3 -m http.server` in this folder. Keys: A/D or arrows, R to restart, Esc to pause.

Change a model: `pip install bpy`, then `python3 art/build.py hands weapons figures` (any subset).

Check it: `node test/run.mjs` plays the course with simulated players and checks the shop rules. `node test/browser.cjs <folder> [menus|course]` uses the page on an emulated iPhone and saves screenshots (needs Playwright).
