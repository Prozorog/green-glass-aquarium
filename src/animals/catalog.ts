import {cardinal} from './cardinal';
import {rasbora} from './rasbora';
import {glasscat} from './glasscat';
import {gourami} from './gourami';
import {cory} from './cory';
import {shrimp} from './shrimp';
import {rummy} from './rummy';
import {oto} from './oto';
// The order is part of the fish shader: species indices 0-7.
export const species=[cardinal,rasbora,glasscat,gourami,cory,shrimp,rummy,oto];
export function speciesIndex(name:string|null){
  const key=(name||'').toLowerCase().replace(/[^a-z]/g,'');
  return Math.max(0,species.findIndex(s=>[s.name,s.id,s.latin].some(n=>n.toLowerCase().replace(/[^a-z]/g,'').includes(key)) || (key==='glasscat'&&s.id==='glass-catfish') || (key==='shrimp'&&s.id==='amano-shrimp') || (key==='oto'&&s.id==='otocinclus') || (key==='rummy'&&s.id==='rummy-nose-tetra')));
}
