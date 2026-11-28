// A short hash of every source file that shapes the scape's geometry. The bake records it and the browser
// only uses a bake whose hash matches the code it was built with.
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
export const scapeSources=['hardscape','plants','shared','field','plant-audit','leaf-shape','scape-gen','paint','noise'].map(n=>`src/${n}.ts`);
export function scapeHash(){
  const h=createHash('sha256');
  for(const file of scapeSources){try{h.update(readFileSync(file));}catch{h.update(file);}}
  return h.digest('hex').slice(0,16);
}
