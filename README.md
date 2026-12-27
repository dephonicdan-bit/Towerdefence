# Hold the Hill

A 3D tower defence game for iPhone, playable in the browser. You stand on a hilltop while monsters climb from the bottom of the screen.

## Run it
It is plain HTML, CSS and JavaScript modules with [three.js](https://threejs.org) from a CDN, so there is no build step. Serve the folder and open it:

```
npx serve .
```

## How it plays
- **Tutorial:** first-time players click through a practice wave. It can be replayed from the settings without losing progress.
- **Battle:** you start with a weak bow and no coins. Kills give coins, which buy and upgrade towers for that wave only.
- **Upgrade paths:** the tribesman, catapult, fire brazier, ballista and storm spire offer a choice of two paths, fixed for that tower until the wave ends.
- **Unlocks:** each new wave you win unlocks the next tower or item, in the order of `UNLOCKS` in `js/data.js`.
- **Items:** these recharge during a wave. Tap one, then tap the hill.
- **Boss:** each wave ends with a boss that drops three random materials, spent in the workshop on lasting upgrades.
- **Landscapes:** Goblin Meadow, Ogre Swamp and Ember Canyon, three waves each, then in rotation.

Progress is saved in the browser's local storage.

## Files
| Path | What it holds |
| --- | --- |
| `js/data.js` | Every tunable number: towers, paths, items, unlocks, monsters, landscapes |
| `js/battle.js` | Rules for one wave, plus the camera and taps |
| `js/land.js` | Hills, tracks, scenery and light |
| `js/kit.js` | Small helpers and particle effects |
| `js/models.js` | Loads the models, their shared material and the menu icons |
| `js/tutor.js` | Tutorial steps |
| `js/audio.js` | Synthesised music and sound effects |
| `js/main.js` | Saving, menus, touch input, frame loop |
| `art/` | Blender scripts that make every model |
| `models/` | The models those scripts produce |

## Changing the models
Needs Python 3.13. `pip install bpy`, then `python3 art/build_models.py` (or add `characters`, `towers` or `world` to build one file).

## The house
House building, crafting and furniture were taken out to focus on the battles. The last version with them is commit `5c687c1` (see `js/home.js` there).
