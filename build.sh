#!/bin/bash
# Fabrique l'extension Claude Desktop « Motion Studio » (.mcpb) à partir de app-src/.
#   ./build.sh            → dist/motion-studio-mac-intel.mcpb (Mac Intel, la machine de build)
#   ./build.sh mac-arm    → dist/motion-studio-mac-arm.mcpb   (Mac Apple Silicon)
#   ./build.sh windows    → dist/motion-studio-windows.mcpb   (Windows x64)
# Pour mac-arm / windows, les modules natifs de la cible sont installés par « npm ci --os --cpu »
# (le .next construit ici est du JavaScript, identique partout).
# INSTALL_ALL=1 (CI GitHub) : même chose pour mac-intel, on ne réutilise jamais les node_modules locaux.
# Ne contient AUCUNE clé ni vidéo : la clé ElevenLabs est demandée par Claude Desktop à l'installation,
# les vidéos vivent dans Documents/Motion Studio chez l'utilisateur.
set -euo pipefail
cd "$(dirname "$0")"
HERE="$PWD"
SRC="$HERE/app-src"
VERSION=$(node -p "require('$SRC/package.json').version || '1.0.0'")
# Outil d'empaquetage : celui de tools/ s'il est installé, sinon téléchargé (CI).
if [ -x "$HERE/tools/node_modules/.bin/mcpb" ]; then MCPB="$HERE/tools/node_modules/.bin/mcpb"; else MCPB="npx -y @anthropic-ai/mcpb@2.1.2"; fi
TARGET="${1:-mac-intel}"
case "$TARGET" in
  mac-intel) NODE_OS=darwin; NODE_CPU=x64;   PLATFORMS='["darwin"]' ;;
  mac-arm)   NODE_OS=darwin; NODE_CPU=arm64; PLATFORMS='["darwin"]' ;;
  windows)   NODE_OS=win32;  NODE_CPU=x64;   PLATFORMS='["win32"]' ;;
  *) echo "Cible inconnue : $TARGET (mac-intel | mac-arm | windows)"; exit 1 ;;
esac
STAGE="$HERE/build/$TARGET"
OUT="$HERE/dist/motion-studio-$TARGET.mcpb"

if [ "${SKIP_NEXT_BUILD:-0}" != 1 ]; then
  echo "→ Build de l'interface (Next.js)"
  (cd "$SRC" && npx tsc --noEmit -p . && npx next build >/dev/null)
fi

echo "→ Copie dans $STAGE"
rm -rf "$STAGE" && mkdir -p "$STAGE" "$HERE/dist"
rsync -a \
  --exclude '.git' --exclude '.DS_Store' --exclude '/data' --exclude '/bin' --exclude '.claude' \
  --exclude 'CLAUDE.md' --exclude 'AGENTS.md' --exclude '.env*' --exclude '*.tsbuildinfo' \
  --exclude '.next/cache' --exclude 'node_modules/.cache' --exclude 'node_modules/.remotion' \
  --exclude 'studio.log' --exclude '.elevenlabs_key' --exclude '.llmgateway_key' \
  $([ "$TARGET" != mac-intel ] || [ "${INSTALL_ALL:-0}" = 1 ] && echo "--exclude /node_modules") \
  "$SRC/" "$STAGE/"

if [ "$TARGET" != mac-intel ] || [ "${INSTALL_ALL:-0}" = 1 ]; then
  echo "→ Modules pour $NODE_OS/$NODE_CPU (npm ci)"
  # npm_config_platform/arch : ffmpeg-static télécharge le binaire de la cible, pas celui de ce Mac.
  (cd "$STAGE" && npm_config_platform=$NODE_OS npm_config_arch=$NODE_CPU \
    npm ci --os=$NODE_OS --cpu=$NODE_CPU --include=optional --no-audit --no-fund --loglevel=error)
fi

echo "→ Allègement (binaires des autres systèmes)"
find "$STAGE/node_modules" -type d -name .bin -prune -exec rm -rf {} +
find -L "$STAGE" -type l -print -delete 2>/dev/null | sed 's/^/  lien cassé retiré : /' | head -5
# ffprobe-static embarque tous les systèmes : on ne garde que la cible.
for d in "$STAGE"/node_modules/ffprobe-static/bin/*/*; do
  [ "$d" = "$STAGE/node_modules/ffprobe-static/bin/$NODE_OS/$NODE_CPU" ] || rm -rf "$d"
done
find "$STAGE/node_modules/ffprobe-static/bin" -type d -empty -delete
if [ "$TARGET" = mac-arm ]; then
  # ffprobe-static ne fournit qu'un ffprobe Intel (Rosetta requis) : on passe par celui, natif arm64,
  # du compositeur Remotion (ses .dylib sont chargées par nom → DYLD_LIBRARY_PATH).
  cat > "$STAGE/node_modules/ffprobe-static/bin/darwin/arm64/ffprobe" <<'SH'
#!/bin/sh
D="$(cd "$(dirname "$0")/../../../../@remotion/compositor-darwin-arm64" && pwd)"
DYLD_LIBRARY_PATH="$D" exec "$D/ffprobe" "$@"
SH
  chmod 755 "$STAGE/node_modules/ffprobe-static/bin/darwin/arm64/ffprobe"
fi

echo "→ Vérification : binaires natifs de la cible"
(cd "$STAGE/node_modules" && ls -d @remotion/compositor-* @esbuild/* @next/swc-* 2>/dev/null | tr '\n' ' '; echo)
file "$STAGE/node_modules/ffmpeg-static/ffmpeg"* | sed 's|.*/node_modules/|  |'
file "$STAGE"/node_modules/ffprobe-static/bin/*/*/ffprobe* | sed 's|.*/node_modules/|  |'

echo "→ Vérification : aucun chemin contenant « .. » (refusé par Claude Desktop)"
BAD=$(cd "$STAGE" && find . -name "*..*" | head -5)
if [ -n "$BAD" ]; then echo "!! Chemins refusés par Claude Desktop :"; echo "$BAD"; exit 1; fi
echo "→ Vérification : aucune clé dans le paquet"
if grep -rIlE "sk_[a-f0-9]{40}|llmgtwy_[A-Za-z0-9]{20}|sk-proj-|ELEVENLABS_API_KEY=.+" "$STAGE" --exclude-dir=node_modules 2>/dev/null; then echo "!! Clé trouvée, arrêt"; exit 1; fi

cp "$HERE/assets/icon.png" "$STAGE/icon.png"
cat > "$STAGE/manifest.json" <<EOF
{
  "manifest_version": "0.3",
  "name": "motion-studio",
  "display_name": "Motion Studio",
  "version": "$VERSION",
  "description": "Create 100% motion-design videos with Claude: voice, music, sound effects, rendered on your computer.",
  "long_description": "Motion Studio turns a voice or a script into a fully animated video. Prepare your video in the Motion Studio app (ask Claude: \"Open Motion Studio\"), then ask Claude to create the motion design. Voice generation, word-by-word sync, music and sound effects use your own ElevenLabs key (optional: without it, videos are made without sound effects or music). Your videos are saved in the folder you choose (Documents/Motion Studio by default).",
  "author": { "name": "Motion Studio" },
  "icon": "icon.png",
  "server": {
    "type": "node",
    "entry_point": "mcp/boot.mjs",
    "mcp_config": {
      "command": "node",
      "args": ["\${__dirname}/mcp/boot.mjs"],
      "env": {
        "MOTION_ROOT": "\${__dirname}",
        "MOTION_IN_PROCESS": "1",
        "MOTION_HOME": "\${user_config.home_folder}",
        "ELEVENLABS_API_KEY": "\${user_config.elevenlabs_api_key}"
      }
    }
  },
  "user_config": {
    "elevenlabs_api_key": {
      "type": "string",
      "title": "ElevenLabs API key (optional)",
      "description": "Optional. Gives voices, word-by-word sync, music and sound effects. Without it, upload a voice file and videos are made without sound effects or music. Stored securely by Claude Desktop on this computer only. Create one at elevenlabs.io → Developers → API keys.",
      "sensitive": true,
      "required": false
    },
    "home_folder": {
      "type": "directory",
      "title": "Videos folder (optional)",
      "description": "Where your videos, styles and sounds are saved. Leave empty to use Documents/Motion Studio (created automatically).",
      "required": false
    }
  },
  "tools_generated": true,
  "keywords": ["video", "motion design", "animation", "remotion", "youtube"],
  "license": "MIT",
  "compatibility": {
    "platforms": $PLATFORMS,
    "runtimes": { "node": ">=20.0.0" }
  }
}
EOF
$MCPB validate "$STAGE/manifest.json"

cat > "$STAGE/.mcpbignore" <<'EOF'
scripts/check-mix.ts
scripts/preview-range.ts
# Indispensables à la vérification TypeScript des animations (exclus par défaut par mcpb)
!*.d.ts
!*.d.mts
!*.d.cts
!tsconfig.json
EOF

echo "→ Empaquetage"
rm -f "$OUT"
$MCPB pack "$STAGE" "$OUT" | tail -5
ls -lh "$OUT"
