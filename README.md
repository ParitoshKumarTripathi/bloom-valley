<p align="center"><img src="docs/icon.svg" width="112" alt="Bloom Valley icon: a red and gold hot air balloon"></p>

<h1 align="center">Bloom Valley</h1>

<p align="center"><a href="https://paritoshkumartripathi.github.io/bloom-valley/"><img src="docs/map.jpg" alt="Map of Bloom Valley: spring, summer, autumn and winter side by side, joined by a stone viaduct with a train, under a sky of hot air balloons"></a></p>

A cozy adventure in one small valley where it is spring, summer, autumn and winter at the same time. You are Pip, a small boy with a satchel. The Season Clock has stopped, Grandpa Alder is missing, and the clock's four keys are hidden across the four seasons. The card at the top left always says what to do next, and the arrow points the way.

## Play

**[Play Bloom Valley in your browser](https://paritoshkumartripathi.github.io/bloom-valley/)**

Use an up-to-date Chrome or Edge on a computer (WebGPU is required). There is nothing to install.

To run it from a copy of this repository instead, start the small server and open http://localhost:5173. There is nothing to build, and the page reloads when a file changes.

```powershell
node tools/serve.mjs
```

| Key | Does |
|---|---|
| W A S D or arrows | Walk. Shift runs, Space hops |
| Drag | Look around |
| Mouse wheel | Zoom, from Pip's own eyes (all the way in) to a drone 50 m above him (all the way out) |
| E | Talk, plant, water, pick, board, sit, climb in |
| F | Friends: invite them, or start an activity together |
| B, J, M | Bag, journal, the whole valley as a map |
| Space / C | In the balloon: rise / sink. In games: the main action |
| T, N, H | Time of day, sound on or off, help and volume |
| X | Leave a game |

**Things to do.** Lake regatta, a quiet row, ring flight in the balloon, apple catch, snowball slope, fishing, the Rosebridge Dash, picnics, and planting Grandpa's Garden. Six of them have bronze, silver and gold medals.

**Coins** lie along the lanes and come from medals, favours and selling flowers, apples and fish. They buy seeds, clothes, train tickets, picnics and better gear.

**Friends.** Finn, Posy, Nell, Kit and Juno. Up to three come along at once, and each helps in a different way.

Progress is saved in the browser.

## How it is built

| Folder | Job | Knows about the browser? |
|---|---|---|
| `src/core` | Maths, random numbers, mesh builder, instance buffer | No |
| `src/world` | Terrain, the layout of the valley, every model | No |
| `src/game` | The boy, villagers, train, balloon, story, camera, mini-games, economy, the score and its arranger | No |
| `src/render` | WebGPU renderer and WGSL shaders | WebGPU only |
| `src/platform/web` | Canvas, input, interface, sound, saving | Yes |

There are no libraries and no asset files: models, textures, music and sounds are all generated from code. While the valley loads, `src/render/bake.js` has the graphics card paint every surface (stone, brick, bark, lawn, snow and so on, in `bake.wgsl`) and every leaf, needle and flower (`leaves.wgsl`). No photographs are used.

Things never swap for a different-looking model as you walk up to them. A tree or bush is one model whose leaf cards are ranked: with distance they shrink away one by one while the rest grow a little to fill the gaps (`MeshLibrary.grow` in `src/core/mesh.js`). Walls, rocks and people have simpler far versions of the same size, which dissolve into each other, and everything fades in at the end of its range (`cull.wgsl`).

`src/world/layout.js` places things in pixels of the reference picture (1768 × 998). To move a cottage, change its picture position. `src/game/story.js` holds every villager and their small talk, `src/game/quest.js` the main story, `src/game/economy.js` prices and shops, `src/game/camera.js` the camera and its zoom, and `src/game/play/` one file per mini-game.

## Moving to Rust

1. Everything in `core`, `world` and `game` is plain arithmetic on numbers and arrays, so it can be ported file by file. `Game.update(dt, input)` takes a plain struct; it hands back instance transforms, a camera, lights, particles and a queue of events.
2. The WGSL shaders are meant to be reused with `wgpu`. Inline the `//!include` lines with a small preprocessor.
3. `src/render/renderer.js` follows the same model as `wgpu`: compute culling, indirect draws in render bundles, three shadow cascades and a depth pass, then ambient occlusion, frames blended over time to sharpen a smaller picture, bloom, automatic exposure and depth of field.
4. Only `src/platform/web` has to be rewritten: `winit` for the window and input, `cpal` for sound, and a UI crate for the panels.

A cheap first step is to run the same files in a native window with a browser shell such as Tauri, which needs no port.

## Checks

```powershell
node tools/headless.mjs
```

This plays the whole story without a browser: every key, every mini-game, shops, friends, garden, train, balloon, saving. It also walks the lanes to check that the camera stays steady and Pip stays in the middle, that near and far versions of every model match, and that every bar of music adds up. `tools/tour.js`, `tools/looks.js`, `tools/zoom.js` and `tools/swap.js` are development helpers that photograph places into `.shots/`; `looks.js` also times each drawing pass, `zoom.js` takes one place at every step of the mouse wheel, and `swap.js` measures how much things change shape as you walk up to them.

Add `?sandbox` to the address to play with a separate save.

## Music

22 pieces, in playlists for each season, night, the Fair, the train, the boat, the balloon and the games. `src/game/score.js` holds the notes and playlists. `src/game/orchestra.js` arranges them, so a tune changes instruments each time it returns. `src/platform/web/band.js` synthesises the instruments.

- **From The Nutcracker:** Dance of the Sugar Plum Fairy, Dance of the Reed Flutes (its opening theme), and the Grandfather Dance that Tchaikovsky quotes in the party scene.
- **More Tchaikovsky:** Swan Lake, and the waltz and horn theme from the Fifth Symphony.
- **Others, all public domain:** Vivaldi's Spring, Strauss's Blue Danube, Waldteufel's Skaters' Waltz, Grieg's Morning Mood.
- **New for the game:** the remaining 12, written in the same ballet style.

These are arrangements. Pieces marked "after" quote the main theme and continue with new material.
