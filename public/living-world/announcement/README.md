# Announcement

A sealed golden locket comes through a portal, opens and reads the news. One folder, no build step, no framework. It uses the `three` and `gsap` files that already live in `../world/vendor`.

## Use it on any page

```html
<button id="news">News</button>
<script type="module">
  import { createAnnouncement } from './announcement/index.js';
  const news = createAnnouncement({ content, onAct: async () => { await claimGift(); }, onRow: (row, n) => n.close() });
  document.getElementById('news').addEventListener('pointerenter', () => news.prepare()); // optional: get ready early
  document.getElementById('news').addEventListener('click', () => news.open());
</script>
```

`content` is plain data:

```js
{ kind: 'Season news', title: 'The Year of First Light', text: '…', note: '…',
  rows: [{ icon: 'gift', title: '…', text: '…', chips: [{ kind: 'coins', text: '500 coins' }] },   // icon: gift, relic, moon, star
         { icon: 'moon', title: '…', text: '…', action: 'tomorrow' }],                              // action: makes the row a button
  action: { label: 'Claim the gift', done: 'Gift claimed', said: 'read aloud after claiming', next: 'Back to your day', failed: 'It did not work. Try again' } }
```

Options: `quality` (`high`, `medium`, `light`, `flat`, or a function), `calm()` (true: no motion), `root`, `onOpen`, `onAct` (may return a promise; the button shows that it is waiting and never asks twice; return `false` if nothing happened, throw to offer another try), `onRow`, `onClosed(why)`, `onFrame`.
Methods: `prepare()`, `open()`, `close()`, `dispose()`. State: `closed`, `preparing`, `entering`, `open`, `leaving`.

## In Living World

- Words and gift: `announcement` in `../world/data/sample-data.js`. This is sample content; your API can send the same shape from `load()`.
- Button, wording for today, and what the actions do: `../world/ui/news.js`.
- `claimGift()` in `../world/state/store.js` adds the gift once and calls `adapter.push('announcement.claim', …)`.

## Where to change things

| You want to change | File |
| --- | --- |
| Timing and choreography | `motion/score.js`: every movement (`portalOpens`, `arrive`, `unfold`, `heroWakes`, `gardenGrows`, `pageSpeaks`, `settle`) can be moved or left out in `enter()` and `leave()` |
| Text styles, page colours | `announcement.css` |
| Positions on wide and tall windows, and the text sizes that are tried (largest first, until the words fit) | `core/layout.js` |
| Gold, enamel, gems | `TONES` in `core/forge.js`, light in `core/studio.js` |
| Hero | `parts/hero.js`, feather colours in `parts/feathers.js` |
| Frame, page, cover | `parts/frame.js`, `parts/tablet.js`, motifs in `parts/ornament.js` |
| Flowers, crystals, butterflies, ribbons | `parts/garden.js`, `parts/flow.js`, placed by `parts/setting.js` |

## How it works

- Everything visible follows one object of numbers, the *pose* (`REST` in `parts/artifact.js`). Timelines animate the pose; `advance(dt)` in `index.js` adds breath, float, pointer and springs, then the parts read it. All motion is a formula of time, so any moment can be replayed.
- The words are real HTML behind the 3D canvas. The page in the scene is an opening (`parts/face.js`) that lets them show through and still takes real shadows. `core/pin.js` keeps both exactly aligned.
- "Through the portal" is literal: surfaces behind the portal plane are only drawn inside the ring (`GATE` in `core/surfaces.js`).
- Without WebGL, or with `quality: 'flat'`, the pictures in `art/` stand in for the 3D parts. They were rendered from the same models.
