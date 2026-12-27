// New ways to say what the practice stories say, and sentences that only look close. Both lists were written before any way of matching
// was tried. "dev" is for choosing and tuning. "test" is only for scoring. A * marks wordings that turn the order of the parts around.
export const FRAMES = [
  { id: 'picked', from: /^([A-Z]\w+) picked up (the \w+)\.$/, dev: ['$1 grabbed $2.', '$1 took $2.', '$1 lifted $2.', '$1 got hold of $2.'], test: ['$1 scooped up $2.', '$1 collected $2.', '$1 snatched $2.', '$1 pocketed $2.', '$1 gathered up $2.', '$1 seized $2.'] },
  { id: 'went', from: /^([A-Z]\w+) went to (the \w+)\.$/, dev: ['$1 walked to $2.', '$1 travelled to $2.', '$1 ran over to $2.', '$1 headed to $2.'], test: ['$1 strolled to $2.', '$1 hurried to $2.', '$1 made their way to $2.', '$1 wandered into $2.', '$1 moved to $2.', '$1 entered $2.'] },
  { id: 'put', from: /^([A-Z]\w+) put down (the \w+)\.$/, dev: ['$1 dropped $2.', '$1 set down $2.', '$1 let go of $2.'], test: ['$1 laid down $2.', '$1 left $2 behind.', '$1 placed $2 on the floor.', '$1 discarded $2.', '$1 parted with $2.'] },
  { id: 'gave', from: /^([A-Z]\w+) gave (the \w+) to ([A-Z]\w+)\.$/, dev: ['$1 handed $2 to $3.', '$1 passed $2 to $3.', '*$3 got $2 from $1.'], test: ['$1 presented $2 to $3.', '$1 delivered $2 to $3.', '$1 handed $3 $2.', '*$3 received $2 from $1.', '*$3 was given $2 by $1.', '$1 let $3 have $2.'] },
  { id: 'older', from: /^([A-Z]\w+) is older than ([A-Z]\w+)\.$/, dev: ['$1 has more years than $2.', '*$2 is younger than $1.'], test: ['$1 was born before $2.', '$1 has lived longer than $2.', '*$2 was born after $1.', '*$2 is not as old as $1.'] },
  { id: 'taller', from: /^([A-Z]\w+) is taller than ([A-Z]\w+)\.$/, dev: ['$1 is higher than $2.', '*$2 is shorter than $1.'], test: ['$1 towers over $2.', '$1 stands taller than $2.', '*$2 is not as tall as $1.', '*$2 is smaller than $1.'] },
  { id: 'heavier', from: /^([A-Z]\w+) is heavier than ([A-Z]\w+)\.$/, dev: ['$1 weighs more than $2.', '*$2 is lighter than $1.'], test: ['$1 has more weight than $2.', '*$2 weighs less than $1.', '*$2 is not as heavy as $1.'] },
  { id: 'faster', from: /^([A-Z]\w+) is faster than ([A-Z]\w+)\.$/, dev: ['$1 is quicker than $2.', '*$2 is slower than $1.'], test: ['$1 outruns $2.', '$1 is speedier than $2.', '*$2 is not as fast as $1.'] },
  { id: 'in', from: /^(The \w+) is in (the \w+)\.$/, dev: ['$1 is inside $2.', '$1 can be found in $2.', '*$2 contains $1.'], test: ['$1 sits in $2.', '$1 is kept in $2.', '$1 lies within $2.', '$1 is stored in $2.', '*$2 holds $1.', '*Inside $2 is $1.'] },
  { id: 'notin', from: /^(The \w+) is not in (the .+)\.$/, dev: ["$1 isn't in $2.", '$1 is not inside $2.'], test: ['$1 is nowhere in $2.', '$1 cannot be found in $2.', '$1 is absent from $2.', '*$2 does not hold $1.'] },
  { id: 'if', from: /^If (.+), (.+)\.$/, dev: ['When $1, $2.', 'Once $1, $2.', '*$2 if $1.'], test: ['Whenever $1, $2.', 'As soon as $1, $2.', 'Each time $1, $2.', '*$2 whenever $1.', '*$2 as soon as $1.'] },
  { id: 'lies', from: /^([A-Z]\w+) always lies\.$/, dev: ['$1 is a liar.', '$1 never tells the truth.'], test: ['$1 is never honest.', 'Nothing $1 says is true.', '$1 only tells lies.', '$1 cannot be trusted.'] },
  { id: 'truth', from: /^([A-Z]\w+) always tells the truth\.$/, dev: ['$1 is honest.', '$1 never lies.'], test: ['$1 is always truthful.', 'Everything $1 says is true.', '$1 can be trusted.'] },
  { id: 'says', from: /^([A-Z]\w+) says (the .+)\.$/, dev: ['$1 claims $2.', '$1 tells us that $2.'], test: ['$1 states that $2.', '$1 insists $2.', '$1 swears that $2.', 'According to $1, $2.'] },
  { id: 'afraid', from: /^Every (\w+) is afraid of (\w+)\.$/, dev: ['Every $1 is scared of $2.', 'Each $1 fears $2.'], test: ['Every $1 is frightened of $2.', 'Any $1 is terrified of $2.', 'Every $1 dreads $2.', '*$2 scare every $1.'] },
  { id: 'found', from: /^([A-Z]\w+) found (\w+) more\.$/, dev: ['$1 got $2 more.', '$1 picked up $2 more.'], test: ['$1 was given $2 more.', '$1 gained $2 more.', '$1 came across $2 more.', '$1 bought $2 more.'] },
  { id: 'lost', from: /^([A-Z]\w+) lost (\w+) of them\.$/, dev: ['$1 dropped $2 of them.', '$1 gave away $2 of them.'], test: ['$1 misplaced $2 of them.', '$1 sold $2 of them.', '$1 ate $2 of them.', '$1 threw away $2 of them.'] }
];
/* Sentences that no practice sentence means the same as. The right thing is to leave them alone. */
export const TRAPS = {
  dev: ['Omar looked at the ring.', 'Omar wanted the ring.', 'Omar did not pick up the ring.', 'Omar left the barn.', 'Omar thought about the barn.', 'June offered the coin to Eli.', 'June showed the coin to Eli.', 'Eli is as tall as Cal.', 'Eli likes Cal.', 'The jar is next to the cupboard.', 'The jar was in the cupboard.', 'The dog wakes up but the cat hides.', 'Fay sometimes lies.', 'Fay asks whether the map is in the blue cup.', 'Some deer are afraid of storms.', 'Fay counted two of them.'],
  test: ['Nia reached for the map.', 'Nia nearly picked up the map.', 'Nia forgot the map.', 'Nia painted the map.', 'Nia came from the hall.', 'Nia avoided the hall.', 'Nia refused to go to the hall.', 'Ivo promised the key to June.', 'Ivo hid the key from June.', 'Ivo described the key to June.', 'Fay is as old as Cal.', 'Fay met Cal.', 'Fay is no older than Cal.', 'The crate is behind the attic.', 'The crate might be in the attic.', 'The crate is heading for the attic.', 'The crate is bigger than the attic.', 'The snow melts unless the path clears.', 'The snow melts and the path clears.', 'Gus rarely lies.', 'Gus lies on the sofa.', 'Gus wonders if the ball is in the white cup.', 'Few hens are afraid of dogs.', 'No hen is afraid of dogs.', 'Gus wants two more.', 'Gus kept two of them.']
};
const cap = s => s.replace(/^./, c => c.toUpperCase()), small = s => s.replace(/^The /, 'the ');
/* One story line said another way, or null where the list has no other way. Clause lines keep their clauses as they are. */
export function reword(line, list, pick) {
  for (const f of FRAMES) { const m = f.from.exec(line); if (!m) continue; const w = f[list][Math.floor(pick * f[list].length)];
    return { frame: f.id, wording: w, turned: w[0] === '*', text: cap(w.replace(/^\*/, '').replace(/\$(\d)/g, (_, i) => small(m[i]))) }; }
  return null;
}
