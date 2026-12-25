# Everything from words to finished film. Needs Node, Python 3, ffmpeg and a Chromium that Playwright can start.
set -e; cd "$(dirname "$0")"
[ -d npm/node_modules ] || (mkdir -p npm && cd npm && npm init -y >/dev/null && npm i three@0.188.0 esbuild@0.28.2 @dimforge/rapier3d-compat@0.21.0 @fontsource/baloo-2@5.3.1 @fontsource/baloo-tammudu-2@5.3.1)
[ -d venv ] || (python3 -m venv venv && ./venv/bin/pip install numpy scipy soundfile kokoro-onnx uharfbuzz fonttools brotli scikit-image faster-whisper)
mkdir -p voice/lines data frames
for f in kokoro-v1.0.onnx voices-v1.0.bin; do [ -f voice/track.flac ] || [ -f voice/$f ] || curl -sSL -o voice/$f https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/$f; done
P=./venv/bin/python
# After changing a spoken line, delete voice/track.flac: the voice is then spoken and timed again.
if [ -f voice/track.flac ]; then ffmpeg -v error -y -i voice/track.flac voice/track.wav; else $P make/voice.py; $P make/track.py; ffmpeg -v error -y -i voice/track.wav voice/track.flac; fi
$P make/glyphs.py; $P make/elephant.py; sh bundle.sh
ffmpeg -v error -y -i voice/track.wav -af "highpass=f=75,equalizer=f=220:t=q:w=1:g=-1.5,equalizer=f=3400:t=q:w=1.2:g=2.2,acompressor=threshold=-21dB:ratio=2.6:attack=6:release=90:makeup=2,aresample=44100" -ar 44100 voice/voice44.wav
node render.mjs out=frames scale=0.1 n=1 cues=data/cues.json; $P make/music.py; sh make/level.sh
node render.mjs out=frames scale=1 n=10 from=0 to=$(node -p "Math.floor(require('./data/timing.json').total*24)") keep=1
ffmpeg -v error -y -framerate 24 -i frames/f%05d.jpg -i data/final.wav -c:v libx264 -preset slow -crf 19 -pix_fmt yuv420p -profile:v high -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 192k -movflags +faststart -shortest bodh-ad.mp4
