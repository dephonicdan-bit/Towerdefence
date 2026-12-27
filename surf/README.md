# Surf blueprint

A Counter-Strike style surf course for the phone browser. Plain shapes for now: movement and timing first, design later.

- `physics.js` surf movement and every number that sets the feel (`TUNE`)
- `course.js` the ramps as a list, and `TIME_TO_BEAT`
- `hands.js` first person hands, the knife and its tricks (looks only)
- `game.js`, `index.html` 3D view, touch and keyboard steering, timer, screens
- `vendor/` three.js 0.160 (MIT)

Run it: `python3 -m http.server` in this folder, then open the address it prints. Keys: A/D or arrows, R to restart.

Check it: `node test/run.mjs` plays the course with simulated players. `node test/browser.cjs <folder>` plays the page on an emulated iPhone and saves screenshots (needs Playwright).
