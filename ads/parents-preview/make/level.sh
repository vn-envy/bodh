# one steady gain to -15 LUFS, then a gentle limiter: keeps the quiet moments quiet
cd "$(dirname "$0")/.."; I=$(ffmpeg -hide_banner -i data/mix.wav -af ebur128 -f null - 2>&1 | grep "I:" | tail -1 | awk '{print $2}'); G=$(awk "BEGIN{print -15-($I)}")
ffmpeg -v error -y -i data/mix.wav -af "volume=${G}dB,aresample=192000,alimiter=limit=0.7:attack=4:release=60:level=false,aresample=48000" -ar 48000 data/final.wav; echo "was $I, gain $G"; ffmpeg -hide_banner -i data/final.wav -af ebur128=peak=true -f null - 2>&1 | grep -E " I:|LRA:|Peak:" | tail -3
