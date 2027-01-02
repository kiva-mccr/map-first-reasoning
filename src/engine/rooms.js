/* The escape rooms: what opens what, where something is now, and what has to come first. Made by packs/make-rooms.mjs.
   Not among PRACTICE. The short ones are for practice, and with SET.rooms 'on' their worked examples also go into the
   map's memory (memory/learn.js). The longer ones and the mixes are held back: they have no worked steps and never
   teach. */
const ROOMS = (({ families, puzzles }) => ({
  families,
  puzzles: puzzles.filter(p => !p.held),
  held: puzzles.filter(p => p.held).map(p => ({ ...p, held: 'room' }))
}))(/*{{packs/escape-rooms-1.json}}*/);
PUZZLES.push(...ROOMS.puzzles, ...ROOMS.held);
Object.assign(FAMILIES, ROOMS.families);
