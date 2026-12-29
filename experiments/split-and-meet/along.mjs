// Splitting and meeting beside the improver's loop: a switch, and one round of building ways after each round of the loop.
import { groupsOf } from '../improver/improver.mjs';
import { shuffled } from '../improver/mind.mjs';
import { TRY, think } from '../improver/story.mjs';
import { BUILD, build, newBuilder } from './builder.mjs';
import { WAY, WAYS } from './ways.mjs';

/* On: the map thinks with the ways it built, where they do better than its one path. Off: everything is as if there were no ways. */
export function splitting(on) {
  TRY.ways = on ? WAYS : null;
  Object.assign(WAY, { made: on, careful: on });
}
/* loop.builder is the map that builds. With the side 'random' it picks its parts by luck. */
export function buildAlong(loop, round = loop.round - 1, luck = loop.side === 'random') {
  const { map, seed, pool, gate } = loop;
  loop.builder ??= newBuilder(seed);
  BUILD.learned = !luck;
  if (!map.ways) for (const p of shuffled(pool, seed, 1)) think(map, p);
  const b = build(loop.builder, map, loop.groups, pool, gate, round);
  if (b?.v.kept) {
    for (const p of shuffled(pool, seed, round)) think(map, p);
    loop.groups = groupsOf(map, pool);
  }
  return b;
}
