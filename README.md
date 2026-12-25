<p align="center"><img src="./public/art/bodh/bodh-welcome-512.webp" alt="Bodh, a friendly blue-grey elephant" width="130" /></p>

<h1 align="center">Bodh</h1>

<p align="center"><strong>Fractions, one idea at a time.</strong><br />In Hindi and English, for ages 8 to 12.</p>

Bodh teaches fractions as one path of 16 small ideas. It starts with half and ends with dividing one fraction by another. Every idea is built out of the ones before it, and every idea has the same three parts:

1. **Build** it out of 3D blocks.
2. **Why** it works, in two to four pictures.
3. **Practise** on real questions, with new numbers from one to the next.

Four right answers and an idea is learned. It comes back after 1, 3, 7 and 21 days, because remembering is the real test. Every idea is open from the start; the first time through one, its three parts come in order. There are no scores and no accounts.

A child who is stuck on homework can type the question, `5/6 + 1/4` or `तीन बटा चार भाग एक बटा आठ`. Bodh finds the idea it is about, shows the simpler ideas underneath, and works it through in blocks with the child's own numbers.

## The path

| Make parts | Count parts | Put parts together | Share parts out |
|---|---|---|---|
| 1. Half | 5. More than one | 9. Add same-size parts | 13. Share it fairly |
| 2. Equal parts | 6. On the number line | 10. Add different-size parts | 14. How many fit? |
| 3. Part of a group | 7. Same amount, new name | 11. Same part, many times | 15. Share a part |
| 4. Name the part | 8. Which is more? | 12. Part of a part | 16. Divide by a fraction |

The order is not a chapter list. It comes from the prerequisite graph of the open [Marble Skill Taxonomy](https://github.com/withmarbleapp/os-taxonomy), and `npm run marble:update` refuses an order that the graph contradicts.

## Run it

Needs Node 22.18 or newer.

```sh
npm ci
npm run dev
```

```sh
npm test           # builds, then plays every lesson and checks every answer
npm run typecheck
npm run lint
```

Nothing else is needed: lessons, practice, reviews and typed questions all run on the device. [`.env.example`](./.env.example) lists two optional extras that use OpenAI, reading a photo or a word problem, and an AI voice for the Why sentences.

## How it is made

| | |
|---|---|
| `lib/ideas/` | The 16 lessons, one file each. [How to write one](./docs/LESSONS.md). |
| `lib/blocks.ts` | The block world. A scene is plain data, so a lesson can be checked without a screen. |
| `lib/lesson.ts` | What a build, a question and a slip are, and how an answer is marked. |
| `lib/ask.ts`, `lib/explain.ts` | Reads a typed question, and works any fraction question through in blocks. |
| `lib/practice.ts` | Which question comes next, so that none repeats within ten. |
| `lib/path.ts`, `lib/progress.ts` | The order of ideas, what is learned, and when it comes back. |
| `app/blocks/` | Draws a scene in 3D (three.js) or as SVG. Both use the same flat projection, so equal parts always look equal. |
| `app/` | Five screens: home, lesson, your question, review, parents. |
| `worker/` | Two optional routes, `/api/read` and `/api/voice`. |

**The model reads, the code teaches.** When OpenAI is switched on it may only copy a question out of a photo or a story. What it returns has to pass the same rules as a typed question, and no answer or explanation ever comes from it.

**What is stored.** Progress stays in the browser. The server keeps no questions and no photos. When the optional reader is on, it keeps a keyed hash of the network address, to limit how often it can be called, and old entries are deleted as new ones arrive.

## Putting it online

It is a standard Cloudflare Worker with static files, so any host that runs one will do. Two rules matter because Bodh is for children under 13:

- **ChatGPT Sites** asks that a site made for children under 13 [stays private and non-commercial](https://learn.chatgpt.com/docs/sites.md). A public Bodh needs another host. Change `metadataBase` in `app/layout.tsx` to the new address.
- **OpenAI** asks for [zero data retention](https://platform.openai.com/docs/guides/safety-checks/under-18-api-guidance) before its API handles personal data of children under 13. Leave `OPENAI_API_KEY` empty until that is in place. Bodh teaches everything without it.

## Earlier version

Bodh began as a build-week prototype with a science journey, a live diagnosis and a judge tour. Its records are in [`docs/archive/build-week-2026`](./docs/archive/build-week-2026), and its code is in the history at `de8b9e3`.

Third-party notices: [NOTICE.md](./NOTICE.md).
