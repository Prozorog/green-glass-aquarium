import type {WebGLRenderer} from 'three';

export const renderPasses=['wave field','room sun shadow','moving shadows','scene and room','tank mirrors','suspended particles','light shafts','room ambient','water and display','Calm dissolve'] as const;
type Pass=typeof renderPasses[number];
interface TimerExtension {TIME_ELAPSED_EXT:number;GPU_DISJOINT_EXT:number}
interface Pending {pass:Pass;query:WebGLQuery}

export function gpuTimers(renderer:WebGLRenderer){
  const gl=renderer.getContext() as WebGL2RenderingContext;
  const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2') as TimerExtension|null;
  const pending:Pending[]=[],free:WebGLQuery[]=[];
  const times:Partial<Record<Pass,number[]>>={};
  let running=false,record=false,active:WebGLQuery|null=null,frame=0,invalid=0;
  let omitted:Pass|null=null;
  function harvest(){
    if(!ext||!pending.length)return;
    if(gl.getParameter(ext.GPU_DISJOINT_EXT)){
      invalid+=pending.length;
      for(const {query} of pending)gl.deleteQuery(query);
      pending.length=0;return;
    }
    while(pending.length&&gl.getQueryParameter(pending[0].query,gl.QUERY_RESULT_AVAILABLE)){
      const {pass,query}=pending.shift()!;
      const value=Number(gl.getQueryParameter(query,gl.QUERY_RESULT))*1e-6;
      if(Number.isFinite(value)&&value>0)(times[pass]??=[]).push(value);
      free.push(query);
    }
  }
  return {
    supported:!!ext,
    start(){
      for(const {query} of pending)gl.deleteQuery(query);
      pending.length=0;for(const pass of renderPasses)delete times[pass];
      frame=invalid=0;running=true;
    },
    read(){
      harvest();running=false;record=false;
      return {available:!!ext,invalid,unresolved:pending.length,passes:Object.fromEntries(renderPasses.map(pass=>{
        const samples=(times[pass]??[]).sort((a,b)=>a-b);
        const at=(p:number)=>samples.length?+(samples[Math.ceil(samples.length*p)-1]).toFixed(3):null;
        return [pass,{samples:samples.length,medianMs:at(.50),p95Ms:at(.95)}];
      }))};
    },
    omit(pass:Pass|null){omitted=pass;},
    frame(){if(running){harvest();record=frame++%3===0&&pending.length<72;}},
    begin(pass:Pass){
      if(!record||!ext||active)return;
      const query=free.pop()??gl.createQuery();
      if(!query)return;
      active=query;pending.push({pass,query});gl.beginQuery(ext.TIME_ELAPSED_EXT,query);
    },
    end(){if(active&&ext){gl.endQuery(ext.TIME_ELAPSED_EXT);active=null;}},
    run(pass:Pass,draw:()=>void){
      if(omitted===pass)return;
      this.begin(pass);draw();this.end();
    },
    includes(pass:Pass){return omitted!==pass;}
  };
}
export type GpuTimers=ReturnType<typeof gpuTimers>;
