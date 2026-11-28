# Motion Studio

Free Claude Desktop extension to make motion-design videos with Claude: voice, music and sound effects, rendered on your computer.

**Get it here: https://hialexai.com/motion-studio**

## Install

1. Download the file for your computer from your download page (link sent by email).
2. Double-click it: Claude Desktop opens and asks to install the extension.
3. Add your ElevenLabs key (optional, the free plan works) and pick a folder for your videos.
4. In Claude Desktop, type **"Open Motion Studio"**.

| File | Computer |
|---|---|
| `motion-studio-mac-arm.mcpb` | Mac with Apple Silicon (M1, M2, M3, M4, M5…) |
| `motion-studio-mac-intel.mcpb` | Mac with an Intel processor |
| `motion-studio-windows.mcpb` | Windows 10 / 11, 64-bit |

Problem with the app? Email alex.lrz.nx@gmail.com

## Releasing a new version

1. Change `"version"` in `app-src/package.json` (e.g. `1.0.0` → `1.0.1`) and push to `main`.
2. GitHub Actions builds the 3 versions, tests each one on a real machine (Mac Intel, Mac Apple Silicon, Windows: MCP server, studio UI, ffmpeg, TypeScript and a real Remotion render), then publishes the release **only if every test passes**.
3. hialexai.com always links to the latest release: nothing else to update.

Build locally: `./build.sh [mac-intel|mac-arm|windows]` → `dist/`. Test a build: `node smoke-test.mjs <extracted .mcpb folder>`.
