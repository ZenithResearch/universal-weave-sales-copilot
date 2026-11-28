#!/usr/bin/env bash

set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
output_path="${1:-$repo_root/apps/web/public/demo/northstar-discovery-mock-call.mp3}"
task_tmp="$(mktemp -d -t weave-demo-audio)"

cleanup() {
  find "$task_tmp" -type f -delete
  rmdir "$task_tmp"
}
trap cleanup EXIT

if ! command -v say >/dev/null 2>&1; then
  echo "macOS 'say' is required to generate the local synthetic voices." >&2
  exit 1
fi

if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "ffmpeg is required to assemble the mock call." >&2
  exit 1
fi

mkdir -p "$(dirname "$output_path")"

speakers=(
  prospect
  agent
  prospect
  agent
  prospect
  agent
  prospect
  prospect
  agent
  prospect
  agent
)

lines=(
  "Hi, this is Maya."
  "The reason for my call is that operations teams often lose context between tools. Can I take thirty seconds?"
  "Sure, go ahead."
  "For transparency, this call is recorded and transcribed for live assistance and coaching. Is that okay?"
  "That's fine."
  "Could you walk me through how you handle lead handoffs today?"
  "It is mostly spreadsheets and Slack. It is manual, and follow-ups sometimes fall through."
  "It is annoying, but honestly not a priority this month. You can send me something."
  "That makes sense. A similar operations team made the handoffs calmer by making ownership visible—no magic numbers. What would need to change for it to move up the list?"
  "I own it for a team of eighteen. If we can address it this quarter without a giant rollout, I would look at it."
  "A useful next step could be a thirty minute diagnostic with you and the process owner. We would leave with the handoff map either way."
)

ffmpeg -hide_banner -loglevel error \
  -f lavfi -i "anullsrc=r=24000:cl=mono" -t 0.38 \
  -c:a pcm_s16le "$task_tmp/pause.wav"

manifest="$task_tmp/segments.txt"
: > "$manifest"

for index in "${!lines[@]}"; do
  number="$(printf '%02d' "$index")"
  raw="$task_tmp/$number.aiff"
  normalized="$task_tmp/$number.wav"

  if [[ "${speakers[$index]}" == "agent" ]]; then
    voice="Daniel"
    rate="181"
  else
    voice="Samantha"
    rate="174"
  fi

  say -v "$voice" -r "$rate" -o "$raw" "${lines[$index]}"
  ffmpeg -hide_banner -loglevel error -i "$raw" -ar 24000 -ac 1 -c:a pcm_s16le "$normalized"

  printf "file '%s'\n" "$normalized" >> "$manifest"
  if [[ "$index" -lt "$((${#lines[@]} - 1))" ]]; then
    printf "file '%s'\n" "$task_tmp/pause.wav" >> "$manifest"
  fi
done

ffmpeg -hide_banner -loglevel error -y \
  -f concat -safe 0 -i "$manifest" \
  -af "highpass=f=140,lowpass=f=3900,acompressor=threshold=0.15:ratio=2.5:attack=20:release=200,loudnorm=I=-16:TP=-1.5:LRA=7" \
  -ar 24000 -ac 1 -c:a libmp3lame -b:a 96k \
  -metadata title="Northstar discovery mock call" \
  -metadata artist="Synthetic demo voices" \
  -metadata comment="Fully synthetic fixture; contains no customer data" \
  "$output_path"

echo "$output_path"
