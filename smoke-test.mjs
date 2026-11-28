// End-to-end smoke test of a built Motion Studio extension, run ON the target machine.
//   node smoke-test.mjs <extracted .mcpb folder>
// Checks every native piece: MCP server boot (tsx/esbuild), studio UI (Next.js), ffmpeg/ffprobe,
// TypeScript, sharp, and a real Remotion render (bundler + headless Chrome + compositor → mp4).
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const ROOT = path.resolve(process.argv[2] ?? '.');
const req = createRequire(path.join(ROOT, 'package.json'));
const imp = (m) => import(pathToFileURL(req.resolve(m)).href);
const HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'motion-home-'));
// open_studio opens the browser: replace `open`/`xdg-open` by no-ops for the server we launch.
const FAKE_BIN = path.join(HOME, 'fakebin');
fs.mkdirSync(FAKE_BIN);
for (const n of ['open', 'xdg-open']) fs.writeFileSync(path.join(FAKE_BIN, n), '#!/bin/sh\nexit 0\n', { mode: 0o755 });
const PATH_ENV = process.platform === 'win32' ? process.env.PATH : `${FAKE_BIN}${path.delimiter}${process.env.PATH}`;
const results = [];
let failed = 0;

async function step(name, fn) {
  const t = Date.now();
  try {
    const info = await fn();
    results.push(`✅ ${name} (${((Date.now() - t) / 1000).toFixed(1)}s)${info ? ` — ${info}` : ''}`);
  } catch (e) {
    failed++;
    results.push(`❌ ${name}: ${e?.stack ?? e}`);
  }
  console.log(results.at(-1));
}

console.log(`Platform ${process.platform}/${process.arch}, node ${process.version}, root ${ROOT}`);

// 1. Manifest
await step('manifest', () => {
  const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.json'), 'utf8'));
  if (!m.compatibility.platforms.includes(process.platform)) throw new Error(`built for ${m.compatibility.platforms}, running on ${process.platform}`);
  return `${m.display_name} ${m.version}, platforms ${m.compatibility.platforms}`;
});

// 2. Native binaries
await step('ffmpeg', () => {
  const bin = req('ffmpeg-static');
  return execFileSync(bin, ['-version']).toString().split('\n')[0];
});
await step('ffprobe', () => {
  const bin = req('ffprobe-static').path;
  return execFileSync(bin, ['-version']).toString().split('\n')[0];
});
await step('sharp', async () => {
  const sharp = (await imp('sharp')).default;
  const png = await sharp({ create: { width: 8, height: 8, channels: 3, background: '#E8703F' } }).png().toBuffer();
  return `png ${png.length} bytes`;
});
await step('typescript (tsc, like check_composition)', () => {
  // Same call as lib/render.ts typecheck(): node node_modules/typescript/bin/tsc -p <cfg>
  const dir = fs.mkdtempSync(path.join(HOME, 'tsc-'));
  const tsc = path.join(ROOT, 'node_modules/typescript/bin/tsc');
  const run = (code) => {
    fs.writeFileSync(path.join(dir, 'a.ts'), code);
    fs.writeFileSync(path.join(dir, 'tsconfig.json'), JSON.stringify({ compilerOptions: { strict: true, noEmit: true }, include: ['a.ts'] }));
    try {
      execFileSync(process.execPath, [tsc, '-p', path.join(dir, 'tsconfig.json')], { stdio: 'pipe' });
      return true;
    } catch {
      return false;
    }
  };
  if (!run('export const a: number = 1;')) throw new Error('valid file rejected');
  if (run('export const a: number = "x";')) throw new Error('type error not detected');
  return execFileSync(process.execPath, [tsc, '-v']).toString().trim();
});

// 3. MCP server, launched like Claude Desktop does (node mcp/boot.mjs over stdio)
let client;
await step('MCP server boots + lists tools', async () => {
  const { Client } = await imp('@modelcontextprotocol/sdk/client/index.js');
  const { StdioClientTransport } = await imp('@modelcontextprotocol/sdk/client/stdio.js');
  client = new Client({ name: 'smoke', version: '1.0.0' });
  await client.connect(
    new StdioClientTransport({
      command: process.execPath,
      args: [path.join(ROOT, 'mcp/boot.mjs')],
      cwd: os.homedir(),
      env: { ...process.env, PATH: PATH_ENV, MOTION_ROOT: ROOT, MOTION_IN_PROCESS: '1', MOTION_HOME: HOME, ELEVENLABS_API_KEY: '' },
      stderr: 'pipe',
    }),
  );
  const { tools } = await client.listTools();
  if (tools.length < 10) throw new Error(`only ${tools.length} tools`);
  return `${tools.length} tools`;
});

// 4. Studio UI (Next.js) via the open_studio tool, then HTTP
await step('studio UI responds', async () => {
  if (!client) throw new Error('no MCP client');
  const r = await client.callTool({ name: 'open_studio', arguments: {} }, undefined, { timeout: 180_000 });
  const url = JSON.parse(r.content[0].text).url;
  for (const p of ['/', '/new', '/api/jobs']) {
    const res = await fetch(new URL(p, url));
    if (!res.ok) throw new Error(`${p} → HTTP ${res.status}`);
  }
  return url;
});

// 5. Real Remotion render: bundle → headless Chrome → compositor → mp4
await step('Remotion renders a video', async () => {
  const dir = fs.mkdtempSync(path.join(ROOT, '.smoke-'));
  fs.writeFileSync(
    path.join(dir, 'index.jsx'),
    `import React from 'react';
import { registerRoot, Composition, AbsoluteFill, useCurrentFrame, interpolate } from 'remotion';
const Scene = () => { const f = useCurrentFrame(); const s = interpolate(f, [0, 29], [0.2, 1]);
  return <AbsoluteFill style={{ background: '#F4EFE2', alignItems: 'center', justifyContent: 'center' }}>
    <div style={{ width: 300, height: 300, borderRadius: 150, background: '#E8703F', transform: 'scale(' + s + ')' }} /></AbsoluteFill>; };
registerRoot(() => <Composition id="Smoke" component={Scene} width={640} height={360} fps={30} durationInFrames={30} />);`,
  );
  try {
    const { bundle } = await imp('@remotion/bundler');
    const { selectComposition, renderMedia, renderStill, ensureBrowser } = await imp('@remotion/renderer');
    await ensureBrowser();
    const serveUrl = await bundle({ entryPoint: path.join(dir, 'index.jsx') });
    const composition = await selectComposition({ serveUrl, id: 'Smoke' });
    const still = path.join(dir, 'still.png');
    await renderStill({ composition, serveUrl, output: still, frame: 29 });
    const mp4 = path.join(dir, 'out.mp4');
    await renderMedia({ composition, serveUrl, codec: 'h264', outputLocation: mp4, concurrency: 2 });
    const probe = execFileSync(req('ffprobe-static').path, ['-v', 'error', '-show_entries', 'stream=codec_name,width,height,nb_frames', '-of', 'csv=p=0', mp4]).toString().trim();
    if (!probe.startsWith('h264,640,360')) throw new Error(`unexpected video: ${probe}`);
    return `still ${fs.statSync(still).size} B, mp4 ${probe}`;
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

await client?.close().catch(() => {});
console.log(`\n${failed ? `FAILED (${failed})` : 'ALL GOOD'} on ${process.platform}/${process.arch}`);
fs.rmSync(HOME, { recursive: true, force: true });
process.exit(failed ? 1 : 0);
