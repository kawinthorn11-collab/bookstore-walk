#!/usr/bin/env bash
# Build conservatory/guest62.glb via Blender and render studio previews.
set -u
cd "$(dirname "$0")/.."
B="/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"
REPO="C:/Users/Macka/Desktop/bookstore-walk-ล่าสุด-20261219T032527Z-1-001/bookstore-walk-ล่าสุด"
S="$LOCALAPPDATA/hermes/cache/scratch"
"$B" -b --factory-startup --python build_guest62.py > "$S/guest62_build.log" 2>&1
echo "build exit=$?"
grep -E 'Error|Traceback|DONE|TypeError|AttributeError|ValueError' "$S/guest62_build.log" | tail -6
"$B" -b --factory-startup --python tools/render_preview.py -- "$REPO/conservatory/guest62.glb" "$S/guest62_front.png" 180 full 2>&1 | grep -E 'BOUNDS|WROTE|Error'
"$B" -b --factory-startup --python tools/render_preview.py -- "$REPO/conservatory/guest62.glb" "$S/guest62_side.png" 120 full 2>&1 | grep -E 'WROTE|Error'
"$B" -b --factory-startup --python tools/render_preview.py -- "$REPO/conservatory/guest62.glb" "$S/guest62_back.png" 0 full 2>&1 | grep -E 'WROTE|Error'
"$B" -b --factory-startup --python tools/render_preview.py -- "$REPO/conservatory/guest62.glb" "$S/guest62_face.png" 180 face 2>&1 | grep -E 'WROTE|Error'
ls -la conservatory/guest62.glb
