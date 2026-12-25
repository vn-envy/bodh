# Writing a lesson

One idea is one file in `lib/ideas/`. `half.ts` is the pattern to follow.

Every idea has the same three parts, and nothing else:

1. **Build.** The child makes the idea out of blocks they already know. 3 to 6 steps.
2. **Why.** Two to four still pictures that say, in plain words, why it works.
3. **Practise.** Real questions that never run out; none comes back within ten others. Four right answers and the idea is learned.

## Rules

**One idea.** Each lesson adds exactly one new thing to the lessons before it (`buildsOn` in `lib/path.ts`). Use nothing the child has not met. Start the build from something the earlier idea left on the table.

**The child does the maths.** A tap must be a decision: where to cut, which piece fits, how many to take. Offer a wrong option and let the blocks show what went wrong (`notice`). Never a step whose only content is pressing a button, except to move between two pictures worth seeing.

**The blocks are the proof.** Compare by stacking, left ends together, shorter piece on top. Never let a gap, a tilt or an overlap make equal things look unequal. The tray shows one whole, always.

**One sentence at a time.** Up to about 14 words, never over 26. Say what to do or what to notice, not both. No praise padding, no jargon, no "Great job!".

**A slip is a kindness.** It names what the child probably did and points back to the blocks. No blame, never "wrong". Only list a slip when its value could not be the right answer for those numbers.

**Practise is real.** At least three kinds of question, mixed from the first four seeds, with at least one in an everyday setting. Easy kinds come first in the cycle. The numbers must be ones a person would really meet. `show` works the same numbers through with blocks; `explain(problem)` in `lib/explain.ts` usually does this well.

## Shared pieces

Look in `lib/ideas/kit.ts` before writing a helper: `cards` to choose an answer from, `piece` and `track` for loose parts, `raised`, `labelled` and `same`, and `inTurn` to vary the numbers. `lib/ideas/number-line.ts` has the line and `lib/ideas/same-amount.ts` the stacks with names beside them.

A label or tag shrinks to fit its block and always gets room in the picture. Every picture is also put into words for a child who cannot see it, from the blocks themselves (`lib/describe.ts`), so keep the ids, tones and sizes honest.

## Words

- Hindi first, then English. Both say the same thing with the same numbers. Hindi is spoken school Hindi, not a translation of the English.
- Speak to the child as तुम, and never in a way that makes the child a boy or a girl: काटो, गिनो, कहाँ काटना है?, तुमने 3 हिस्से लिए. Not काटोगे, कर सकते हो, सीख चुके हो.
- Avoid three words that mean two things: हर is the bottom number (for "each" write हरेक); भाग is ÷ (a part is हिस्सा); भिन्न is a fraction (for "different" write अलग). भिन्न is feminine.
- पट्टी is the bar, पूरा is the whole, हिस्सा is a part. Avoid अंश, हर, तुल्य, व्युत्क्रम; say ऊपर की संख्या, नीचे की संख्या.
- A fraction is never "3 out of 4" (4 में से 3). It is 3 parts of 1/4 (1/4 के 3 हिस्से).
- Word order flips in Hindi: 12 का 3/4.
- Write fractions as `3/4` and mixed numbers as `2 1/4`. The screen draws them, and the voice says 3 बटा 4 and 2 सही 1 बटा 4.
- Settings that suit a bar: चिक्की, रिबन, रास्ता, दूध, आटा, खेत, टंकी. Laddoos are for groups. Not a round roti next to a long bar, never part of a person or a cricket over, thirds only of things people cut in thirds.
- `1 1/2`, `3/2` and `6/4` are the same amount and all count as right, unless the question asks for the simplest form.

## Checks

```sh
IDEA=half node --test tests/ideas.test.mjs
npx tsc --noEmit && npx eslint lib/ideas
```

The checks play every build from every state, look for blocks inside other blocks, recompute 200 answers with separate arithmetic, and compare the numbers in both languages. They cannot tell whether a lesson teaches. Look at every picture, then read it aloud to a child.
