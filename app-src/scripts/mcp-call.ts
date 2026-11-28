// Appel ponctuel d'un outil du serveur MCP (debug / usage sans Claude Code) :
//   npx tsx scripts/mcp-call.ts <outil> '<json>'      (images écrites dans data/.mcp-out/)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const [name, json] = process.argv.slice(2);
const client = new Client({ name: 'cli', version: '1.0.0' });
await client.connect(new StdioClientTransport({ command: process.execPath, args: [path.join(root, 'node_modules/tsx/dist/cli.mjs'), path.join(root, 'mcp/server.ts')], cwd: root, env: { ...process.env } as Record<string, string> }));
if (!name || name === 'list') {
  const { tools } = await client.listTools();
  for (const t of tools) console.log(`- ${t.name}: ${t.description}`);
} else {
  const r = (await client.callTool({ name, arguments: json ? JSON.parse(json) : {} }, undefined, { timeout: 30 * 60_000 })) as { content: { type: string; text?: string; data?: string }[] };
  const out = path.join(root, 'data/.mcp-out');
  fs.mkdirSync(out, { recursive: true });
  r.content.forEach((c, i) => {
    if (c.type === 'text') console.log(c.text);
    else if (c.type === 'image' && c.data) { const f = path.join(out, `${name}_${Date.now()}_${i}.jpg`); fs.writeFileSync(f, Buffer.from(c.data, 'base64')); console.log(`[IMAGE] ${f}`); }
  });
}
await client.close();
