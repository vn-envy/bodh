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

To try it from a phone on the same network, put `BODH_OPEN_TO=everyone` in `.env.local`; otherwise only `localhost` opens without an invite.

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
| `worker/` | Lets invited families in, and runs two optional routes, `/api/read` and `/api/voice`. Everything else online is a file. |

**The model reads, the code teaches.** When OpenAI is switched on it may only copy a question out of a photo or a story. What it returns has to pass the same rules as a typed question, and no answer or explanation ever comes from it.

**What is stored.** Progress stays in the browser, and one cookie holds the family's invite code. The server keeps no questions and no photos. When the optional reader is on, it keeps a keyed hash of the network address, to limit how often it can be called, and old entries are deleted as new ones arrive.

## Putting it online

Bodh runs on [Cloudflare](https://developers.cloudflare.com/workers/static-assets/). Every page is a finished file. A small Worker checks the invite before it hands one over, and runs the two optional routes. The free plan allows 100,000 such checks a day, and one visit takes about 20. Past that, pages stop opening until midnight UTC.

```sh
npm run preview    # the finished site on this computer, in Cloudflare's own runtime
npx wrangler login # once
npm run deploy     # runs every test, then puts it online
npx wrangler rollback # if something is wrong, goes back to the version before; see the warning below
```

The address is `SITE` in `lib/site.ts`, and the account's name is part of it. For your own domain, change `SITE` add the `routes` line shown in `wrangler.jsonc`, and switch on Always Use HTTPS for the domain, because an invite is only remembered over https.

| | |
|---|---|
| `wrangler.jsonc` | The site's name and settings. It keeps no logs, because they would hold children's network addresses. |
| `public/_headers` | Tells browsers that a page may load from and send to this site only. |
| `public/_redirects` | Where links to Bodh's first version lead now. |

### Who can open it

During the private preview only invited families can. An invite is a link such as `/invite/BCDF-2345`. Opening it once is enough for that browser; the code can also be typed on the page that everyone else sees.

```sh
node scripts/make-invites.mjs 100                              # writes outputs/invites.csv and outputs/invites.txt
npx wrangler secret put BODH_INVITES < outputs/invites.txt     # replaces the whole list online
```

`outputs/` is never committed. Keep both files somewhere safe: Cloudflare never shows the codes again. `invites.csv` is the list to send links from and to note which family has which.

- **To add invites later**, rename `invites.csv` and run both commands again. `invites.txt` keeps the earlier codes, so nobody is shut out.
- **To withdraw an invite**, add its code to `BODH_WITHDRAWN` in `wrangler.jsonc` and deploy. It stops working within a minute or two. Push the change only after that, because the repository is public.
- **To open Bodh to everyone**, set `BODH_OPEN_TO` there to `everyone` and deploy.
- A link can be passed on, and Bodh does not count who uses it. That would mean keeping records of families.
- **A rollback brings the old rules back too.** Codes withdrawn since that version work again, and any version from before invites were first deployed is open to everyone. Uploading codes counts as a version too, so `wrangler rollback` alone may only undo that: pick the version from `npx wrangler deployments list` and add its id. Afterwards, fix the fault and deploy again soon.

### Optional extras

**Photos, word problems and the AI voice** stay off until you switch them on. OpenAI asks for [zero data retention](https://platform.openai.com/docs/guides/safety-checks/under-18-api-guidance) before its API handles personal data of children under 13, so get that first. Use an OpenAI project of its own with a [monthly spend limit that is enforced](https://help.openai.com/en/articles/9186755), because Bodh only limits how often it calls. Then:

```sh
npx wrangler d1 create bodh --binding DB --update-config
npx wrangler d1 execute bodh --remote --file drizzle/0001_wide_mach_iv.sql
npx wrangler secret put BODH_RATE_LIMIT_SALT # any long random text
npx wrangler secret put OPENAI_API_KEY
npm run deploy
```

The database only counts how often they are used. The voice also needs `BODH_TTS_RUNTIME_ENABLED` set to `true` in the same way, and your own domain: on a `workers.dev` address Cloudflare may not keep recordings, so each one would be paid for again and again.

## Earlier version

Bodh began as a build-week prototype with a science journey, a live diagnosis and a judge tour. Its records are in [`docs/archive/build-week-2026`](./docs/archive/build-week-2026), and its code is in the history at `de8b9e3`.

Third-party notices: [NOTICE.md](./NOTICE.md).
