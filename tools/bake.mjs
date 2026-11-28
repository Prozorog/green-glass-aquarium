// Bundles tools/bake-entry.ts for Node with esbuild (it comes with Vite) and runs it. Usage: node tools/bake.mjs [out]
import {build} from 'esbuild';
import {pathToFileURL} from 'node:url';
import {scapeHash} from './scape-hash.mjs';
const outfile='node_modules/.cache/green-glass/bake.mjs';
await build({entryPoints:['tools/bake-entry.ts'],bundle:true,platform:'node',format:'esm',target:'node20',outfile,external:['@napi-rs/canvas'],logLevel:'warning',define:{__SCAPE_HASH__:JSON.stringify(scapeHash())}});
await import(pathToFileURL(outfile).href+'?t='+Date.now());
