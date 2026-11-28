// Démarre l'interface Next.js (déjà compilée) dans ce processus/thread, sans la commande `next start`
// (qui lancerait d'autres processus Node.js, impossibles dans Claude Desktop).
//   <node> scripts/studio.mjs <port>
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
const root = process.env.MOTION_ROOT;
const port = Number(process.argv[2] || 4455);
process.env.NODE_ENV = 'production';
const require = createRequire(path.join(root, 'package.json'));
const next = require('next');
const app = next({ dev: false, dir: root, hostname: '127.0.0.1', port });
await app.prepare();
const handle = app.getRequestHandler();
http.createServer((req, res) => handle(req, res)).listen(port, '127.0.0.1', () => console.log(`Motion Studio ready on http://127.0.0.1:${port}`));
