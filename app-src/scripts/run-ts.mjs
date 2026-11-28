// Lance un fichier TypeScript SANS relancer de processus : tsx est activé « en place ».
// Indispensable dans Claude Desktop, où process.execPath est l'app elle-même (moteur Node.js intégré) :
// le CLI de tsx se relancerait avec ce programme et ouvrirait Claude au lieu d'exécuter le script.
//   <node> scripts/run-ts.mjs <fichier.ts> [args…]
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const { register } = await import(pathToFileURL(path.join(here, '../node_modules/tsx/dist/esm/api/index.mjs')).href);
register();
// Et l'ancien système de modules (require) : certains fichiers (compositions .tsx hors d'un package « module ») y passent.
const cjs = await import(pathToFileURL(path.join(here, '../node_modules/tsx/dist/cjs/api/index.cjs')).href);
(cjs.register ?? cjs.default?.register)();
const target = process.argv[2];
process.argv.splice(1, 2, path.resolve(target));
await import(pathToFileURL(path.resolve(target)).href);
