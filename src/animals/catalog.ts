import {cardinal} from './cardinal';
import {rasbora} from './rasbora';
import {glasscat} from './glasscat';
import {gourami} from './gourami';
import {cory} from './cory';
import {shrimp} from './shrimp';
export const species=[cardinal,rasbora,glasscat,gourami,cory,shrimp];
export function speciesIndex(name:string|null){
  const key=(name||'').toLowerCase().replace(/[^a-z]/g,'');
  return Math.max(0,species.findIndex(s=>[s.name,s.id,s.latin].some(n=>n.toLowerCase().replace(/[^a-z]/g,'').includes(key)) || (key==='glasscat'&&s.id==='glass-catfish') || (key==='shrimp'&&s.id==='amano-shrimp')));
}
