import {defineConfig} from 'vite';
// @ts-expect-error: a plain Node module shared with the bake script.
import {scapeHash} from './tools/scape-hash.mjs';
export default defineConfig({define:{__SCAPE_HASH__:JSON.stringify(scapeHash())}});
