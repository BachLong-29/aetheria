# Living World

A page of its own, shown by the app in a frame (`src/features/living`). Opened on its own at
`/living-world/index.html` it shows made-up sample data.

## Where things are

| Folder | Holds | Knows about |
| --- | --- | --- |
| `state/` | the store, the clock, the business rules (EXP, coins, levels, overdue) | nothing else |
| `data/` | `adapter.js` (talks to the app) and `sample-data.js` (made up) | `state/clock.js` |
| `ui/` | React components, written with `htm` so there is no build step | the store |
| `engine/` | everything drawn in 3D | Three.js only |
| `motion/` | camera, floating panels, choreographed moments | the engine |
| `bridge.js` | store changes → world, touches on the world → store actions | both sides |

Data flows one way: an action changes the store, the UI and the world both react.

`vendor/` holds the libraries themselves, so the page needs no outside host: Three.js 0.170.0, GSAP 3.13.0, htm 3.1.1, React 18.3.1. Import names are mapped in `index.html`.

## Data

The messages between the app and this page are listed at the top of `data/adapter.js`. In the app the world can tick a quest done or open again; everything else is view only.
Everything here is public: never put personal data in it.

## Performance

`main.js` picks `high`, `medium` or `light` per device, and the flat view when there is no graphics hardware. Resolution then follows the frame rate. Tiers are defined at the top of `engine/Engine.js`. People can override the choice under More.

## Adding things

- A project shape: add a builder to the list at the top of `engine/archipelago.js` and use its name as `shape` in the project data.
- A quest emblem: add the same id to `engine/emblems.js` (3D) and `PICS` in `ui/kit.js` (list), and the icons it stands for to `src/features/living/utils/emblems.ts`. Icons without an emblem are cut out of their picture by `engine/art.js`.
- A kind of wallet: add a builder to `BUILD` in `engine/treasury.js` and a name to `KIND` in `ui/treasury.js`.
- A relic: add it to `relics` in the data and a shape in `engine/reliquary.js`.
