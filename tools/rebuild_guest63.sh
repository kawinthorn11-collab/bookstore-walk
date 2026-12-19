#!/usr/bin/env bash
# Build conservatory/guest63.glb via Blender and render studio previews.
set -u
cd "$(dirname "$0")/.."
B="/c/Program Files/Blender Foundation/Blender 5.3/blender.exe"
REPO="C:/Users/Macka/Desktop/bookstore-walk-ล่าสุด-20261219T032527Z-1-001/bookstore-walk-ล่าสุด"
S="$LOCALAPPDATA/hermes/cache/scratch"
"$B" -b --factory-startup --python build_guest63.py > "$S/guest63_build.log" 2>&1
echo "build exit=$?"
grep -E 'Error|Traceback|DONE|TypeError|AttributeError|ValueError' "$S/guest63_build.log" | tail -6
"$B" -b --factory-startup --python tools/render_preview.py -- "$REPO/conservatory/guest63.glb" "$S/guest63_front.png" 180 full 2>&1 | grep -E 'BOUNDS|WROTE|Error'
"$B" -b --factory-startup --python tools/render_preview.py -- "$REPO/conservatory/guest63.glb" "$S/guest63_side.png" 120 full 2>&1 | grep -E 'WROTE|Error'
"$B" -b --factory-startup --python tools/render_preview.py -- "$REPO/conservatory/guest63.glb" "$S/guest63_back.png" 0 full 2>&1 | grep -E 'WROTE|Error'
"$B" -b --factory-startup --python tools/render_preview.py -- "$REPO/conservatory/guest63.glb" "$S/guest63_face.png" 180 face 2>&1 | grep -E 'WROTE|Error'
ls -la conservatory/guest63.glb
