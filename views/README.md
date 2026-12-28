# The map in 3D, with the thread beside it

A page with these views learns exactly the same map as without them. They only read.

- **3D map** (`3D` switch beside Map): pathways share trunks, and inside a trunk runs one coloured strand for each pattern in how the map thinks. Thickness shows strength. The map is muted, and the thought wears the full colour of the pattern each part belongs to. Only the steps of the thought have a dot and a name; any other step is where its lines end. Point at a step or a line, or use the arrow keys, to bring out its neighbours. A dot is fuzzier the less sure the choice was. Drag to turn.
- **One window** (3D only): the thread moves into the window of the map (`attach` in `views.js`) and back again in 2D. The picture is wider than the free part of the map and runs on behind the thread, by way of the camera's view offset, so that finding and placing things needs to know nothing about it.
- **Twigs** (`Branches` box beside Thread, in 2D too): under each line, the ways that step could have gone, at most three, or all of them once the line is pressed. The map shows those of the newest step as short ends.
- **The wire** (`wire.js`): the newest pathway lights up, and 1 to 12 pulses run along it, by the share of the pull the chosen step won against the three strongest others. It takes under two seconds and then only glows.
- **Where it is seen from** (`camera.js`): zoom moves in on the middle of the thought. Follow turns the map so that the last four steps are easy to see, until someone turns it by hand. While thoughts go by too fast to follow, neither moves. Lines much closer than the thought go nearly see-through.
- **Speed**: how long a step takes when the page itself plays it back. A language model sets its own pace.

`views.js` takes the thought as `web.trail`, `web.lit`, `web.ways` and `web.share`, and `wire.js` and `camera.js` take a thought as an argument, so that later more than one can be shown.

## Check

`node test/camera.mjs` checks the view and the pulses without a browser. `node views/check-window.cjs dist/thought-map.html` checks the window, the twigs, the wire, zoom, Follow and the speed in one.

`node views/check-still.cjs dist/thought-map.html` checks that the 3D map is drawn only while something on it moves: it rests when nothing changes, out of view, and while the model works.

## Patterns in the 3D map

`patterns.js` finds them from one count: how often each pathway was used for each wording of the question (`map.taken`, kept while the switch "Patterns in the 3D map" is on). It splits that table into up to six habits (non-negative matrix factorisation, Lee and Seung), starting from the last answer, so a pattern keeps its colour while the map learns. Its name comes from the kinds of puzzle that ask in those words. The same file sorts steps that sit close into groups and works out the trunks between them. Nothing here changes a choice or a strength. The puzzles come in families, so patterns partly mirror how the puzzles were written.

All lines of a layer are one mesh of flat ribbons in one draw call; the graphics chip works out their width. `node test/patterns.mjs` and `node views/check-patterns.cjs dist/thought-map.html` check all of this.

## Keeping the 3D map light

The graphics chip is shared with the language model, so the map draws nothing unless something moves. `wake()` starts the drawing and it stops by itself. The breathing ring is a page element laid over the map, so it moves while the map rests. A step or number is painted again only when it looks different: whatever changes its look must be in its `as` line.

While the map alone solves puzzles as fast as it can, `runFast` in `src/ui/controls.js` thinks in turns of 8 ms and draws the page every 400 ms. During such a run new strengths move the steps at most once every 6 seconds, and only when they add up to a real change. The last move comes right when the run ends, so nothing shifts later. `node views/check-updates.cjs dist/thought-map.html` checks this.

While a queue runs, Follow, the wire and the soup's spreading rest. If the queue uses a language model, the map also draws only a few times a second (`doze`) and steps move to new places at most every 24 seconds, because the model needs the same chip. `check-window.cjs` counts the pictures.

## Smooth changes

Only the first drawing of a map is put in place at once. After that, steps glide to new places and the view moves along with them. Lines ease towards their new strength: `seen` is what is drawn, `weight` is what is true. A page names its map with `mapId`. When the queue compares sides, each side has its own name, and the places come from all sides of the job together, so steps stay where they are while the sides take turns. `node views/check-smooth.cjs dist/thought-map.html` checks this.

## Hormones and links on the map

`state().hormones` names the hormones the map has now, such as `['blame']`. Each one needs a line in `HORMONES` in `views.js` and a colour of the same name in the page, and the key then explains it. In 2D, lines of equal strength go around the steps that hold the most (`isolines`, with d3-contour). In 3D, `soup.js` draws a soup of small flakes, shaped like Voronoi cells: none without the hormone, and more on a logarithmic scale the more there is of it. Half float anywhere and half gather at the steps that hold it, and rings go around the densest spots. `node views/check-soup.cjs dist/thought-map.html` checks the soup. The Lines slider under the 3D map sets how thick the lines are, starts in the middle, and is kept in this browser. Hidden lines are not drawn at all, but still hold their steps in place. `node views/check-map.cjs dist/thought-map.html` checks all of this.

## Libraries

3d-force-graph 1.81.9, three-spritetext 1.10.0 and three 0.188.0 (all MIT) and d3-force-3d, bundled with esbuild from `lib.js`. About 1.7 MB.

## Live thinking

What is on screen while a step is being worked on is `live` in `src/ui/live.js`, with its look in `live.css`. It only reads and draws, and nothing waits for it.

## Holding still, newest thought first

`steady.css` and `steady.js` keep every section the same size while the page runs and show the newest line at the top of the thread, under the question. The script runs before the page's own.

`node views/check-steady.cjs dist/thought-map.html [stored answers] [folder for screenshots]` watches a page through every mode and names every part that moves or changes size. `TABLET=1` adds two widths.
