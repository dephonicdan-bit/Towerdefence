# Tower Defence

A cozy 3D tower defence game for iPhone, playable in the browser. You defend a hilltop, win materials from bosses, and use them to craft furniture for your home.

## Run it
It is plain HTML, CSS and JavaScript modules with [three.js](https://threejs.org) from a CDN, so there is no build step. Serve the folder and open it:

```
npx serve .
```

## How it plays
- **Battle:** you stand on the hill with a weak bow. Kills give coins, which buy and upgrade towers for that wave only. Coins and towers are gone when the wave ends.
- **Boss:** each wave ends with a boss that drops three random materials.
- **Landscapes:** Goblin Meadow (slimes, goblins) and Ogre Swamp (toads, ogres, mahogany).
- **Home:** blacksmith table, then furnace, steel bars, screws and furniture. Furniture adds a little health in battle.

Progress is saved in the browser's local storage.

## Files
| File | What it holds |
| --- | --- |
| `js/data.js` | Every tunable number: costs, recipes, monsters, landscapes |
| `js/battle.js` | Rules for one wave |
| `js/land.js` | Hill, lanes, scenery and light |
| `js/home.js` | House and garden scene |
| `js/models.js` | All 3D models, built in code, and the icons made from them |
| `js/main.js` | Saving, crafting, touch input, panels, frame loop |
