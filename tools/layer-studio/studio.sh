#!/usr/bin/env bash
# Layer studio: one command from Adrian's layered drawing and a photo of the
# finished piece to a 3D model, studio stills, a film and a web model.
# See tools/layer-studio/README.md. Run from the repository root.
#
#   tools/layer-studio/studio.sh LAYERS.pdf|svg --work SIG-105 --width-mm 710 \
#       [--photo finished.jpg] [--names "Back,...,Front"] [--thickness 5] \
#       [--out "~/4 Coding/private/studio/SIG-105"] [--film] [--quality draft|final]
set -euo pipefail

SRC="${1:?layer file (PDF or SVG) first}"; shift
WORK=""; WIDTH=""; PHOTO=""; NAMES=""; THICK=5; OUT=""; FILM=0; QUALITY=draft
while [ $# -gt 0 ]; do
  case "$1" in
    --work) WORK="$2"; shift 2;;
    --width-mm) WIDTH="$2"; shift 2;;
    --photo) PHOTO="$2"; shift 2;;
    --names) NAMES="$2"; shift 2;;
    --thickness) THICK="$2"; shift 2;;
    --out) OUT="$2"; shift 2;;
    --film) FILM=1; shift;;
    --quality) QUALITY="$2"; shift 2;;
    *) echo "Unknown option $1"; exit 1;;
  esac
done
: "${WORK:?--work is required}"; : "${WIDTH:?--width-mm is required}"
OUT="${OUT:-$HOME/layer-studio/$WORK}"
REPO="$(pwd)"
case "$(cd "$(dirname "$OUT")" 2>/dev/null && pwd)/" in "$REPO"/*) echo "The output folder must be outside the repository: it holds traces of the cut file."; exit 1;; esac
mkdir -p "$OUT"
KEY="$WORK-layers"
BLENDER="${BLENDER:-$(command -v blender || echo /Applications/Blender.app/Contents/MacOS/Blender)}"
CHROMIUM_PATH="${CHROMIUM_PATH:-}"
if [ "$QUALITY" = final ]; then SAMPLES=256; RES=3840x2160; else SAMPLES=32; RES=1600x1000; fi

echo "1/4  Sheets from the layer file"
NAMEARG=(); [ -n "$NAMES" ] && NAMEARG=(--names "$NAMES")
MODEL=$(npx tsx scripts/v2/build-layer-model.ts "$SRC" --work "$WORK" --width-mm "$WIDTH" --thickness "$THICK" --key "$KEY" --out-dir "$OUT" "${NAMEARG[@]}" | tee /dev/stderr | sed -n 's/^MODEL=//p')

if [ -n "$PHOTO" ]; then
  echo "2/4  Skin from the photograph"
  CHROMIUM_PATH="$CHROMIUM_PATH" npx tsx scripts/v2/bake-layer-frames.ts "$MODEL" --key "$KEY" --out "$OUT/masks" --masks 1600
  python3 scripts/v2/build-photo-skin.py "$PHOTO" "$OUT/masks" "$OUT" --name "$(basename "$MODEL" .bin)" --jpg
else
  echo "2/4  No photograph: plain wood tones"
fi

echo "3/4  A standard 3D file"
npx tsx tools/layer-studio/to-glb.ts "$MODEL" --key "$KEY" --skins "$OUT" --out "$OUT/$WORK.glb"

echo "4/4  Blender: stills, web model$( [ $FILM = 1 ] && echo ', film')"
FILMARG=(); [ $FILM = 1 ] && FILMARG=(--film)
"$BLENDER" -b -P tools/layer-studio/finish.py -- --glb "$OUT/$WORK.glb" --out "$OUT" --stills --web "${FILMARG[@]}" --samples "$SAMPLES" --res "$RES"
echo "Done: $OUT (stills/, web.glb$( [ $FILM = 1 ] && echo ', film.mp4'), $WORK.glb)"
