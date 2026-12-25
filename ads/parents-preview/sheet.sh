# sh sheet.sh dir out.jpg columns width
cd "$(dirname "$0")"; n=$(ls $1/*.jpg | wc -l); rows=$(( (n + $3 - 1) / $3 ))
ffmpeg -v error -y -pattern_type glob -i "$1/*.jpg" -vf "scale=$4:-2,tile=$3x$rows:padding=6:color=white" -frames:v 1 -q:v 3 $2
