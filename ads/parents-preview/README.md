# Ad for parents: the private preview

A 79-second vertical 3D film (1080 × 1920) for parents of children aged 6 to 12.
It shows one real Bodh lesson, "How many fit?" (3 ÷ ¼ = 12), and invites parents to
write to foundingteam@kritxlabs.com for one of 100 free places from 7 January.

Everything in it is drawn by the code here. Nothing is bought or licensed from a stock library.

| Part | Where |
| --- | --- |
| What is said, and when | `make/voice.py`, `data/timing.json`, `voice/track.flac` |
| What is written on screen, and the end card | `src/words.js` |
| The ten scenes | `src/shots.js` |
| Blocks, letters, jugs and Bodh the elephant | `src/things.js`, `make/elephant.py`, `make/glyphs.py` |
| Light, shadow, focus and movement blur | `src/engine.js` |
| Music and sounds, made from plain waves | `make/music.py`, `make/level.sh` |
| Pictures of the real lesson | `data/screens/`, taken by `make/screens.mjs` from a copy on this computer |

## Make the film again

```
sh make.sh
```

It needs Node 22, Python 3, ffmpeg and Playwright's Chromium, and writes `bodh-ad.mp4`
and a lighter copy, `bodh-ad-whatsapp.mp4`.

- To change words on screen, such as the date or the email address, edit `src/words.js`,
  delete `frames/` and run it again.
- To change a spoken line, edit `make/voice.py`, delete `voice/track.flac` and `frames/`,
  and run it again. The pictures follow the new timing by themselves.
- To look at single moments: `node render.mjs out=look scale=0.4 n=6 times=1,33,77`.

## Before posting it

- The voice is made by a computer (Kokoro, Apache 2.0). The end card says so. Turn on the
  "AI label" option when posting to Instagram or Facebook.
- The ad says only what is true today: Bodh works in English and Hindi, and Telugu can be added.

The letters are Baloo 2 and Baloo Tammudu 2 (SIL Open Font License).
