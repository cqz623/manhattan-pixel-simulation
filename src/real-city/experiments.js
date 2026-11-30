import { realCityIntervention } from './design.js';
import { isTraversable } from '../environment.js';
import { hasValidRoutes, environmentChanges } from '../design.js';
import { validateDeliveryEnvironment } from '../delivery/mission.js';
/** Authoring has source geometry; only the frozen per-agent perception reaches planning. */
export function metricIntervention(definition,type,{records=[],depotIndex=null}={}){
 const before=definition.environment,w=before.grid.width,protectedCells=[...new Set(definition.templates.flatMap(p=>[...p.requiredCells,...p.starts.map(s=>s.index),...p.mission.stagingCells,p.mission.depot.index]))];
 const usage=new Map();for(const record of records)for(const [i,n]of record.usage||[])usage.set(i,(usage.get(i)||0)+n);
 const safe=env=>definition.templates.every(plan=>{try{validateDeliveryEnvironment(env,plan);return hasValidRoutes(env,plan);}catch{return false;}});
 let chosen=null,templates=structuredClone(definition.templates),evidence;
 if(type==='depot'){
  const old=templates[0].mission.depot.index;
  const candidates=depotIndex===null?[...usage.keys()].filter(i=>i!==old):[depotIndex];
  for(const index of candidates){try{const env=realCityIntervention(before,'depot',index,{protectedCells:protectedCells.filter(i=>i!==old)}),plans=structuredClone(templates);for(const plan of plans){plan.mission.depot={id:'DEPOT',index,position:{x:index%w,y:Math.floor(index/w)}};plan.requiredCells=[index,...plan.mission.households.map(h=>h.index)];}if(plans.every(p=>{try{validateDeliveryEnvironment(env,p);return hasValidRoutes(env,p);}catch{return false;}})){chosen=env;templates=plans;evidence={oldDepot:old,newDepot:index,starts:'Demand, starts and garage positions unchanged.'};break;}}catch{}}
 }else{
  if(!usage.size)throw new Error('Real-city interventions require recorded movement evidence. Run a local Real City study first.');
  const ranked=[...usage].sort((a,b)=>b[1]-a[1]||a[0]-b[0]);
  for(const [index,visits]of ranked.slice(0,80)){try{const env=realCityIntervention(before,type==='connectivity'?'connection':type,index,{protectedCells,sizeMeters:9});if(safe(env)){chosen=env;evidence={baselineVisits:visits,center:index,source:'Recorded Real City Courier movements',interpretation:'Hypothetical source-safe intervention; benefit must be measured.'};break;}}catch{}}
 }
 if(!chosen)throw new Error('No valid source-safe intervention found for the frozen mission. Paint a design manually and validate it.');
 definition.environment=chosen;definition.templates=templates;definition.label=chosen.name;definition.intervention={type,changes:environmentChanges(before,chosen),evidence,designCost:{enabled:false,total:0,units:'No calibrated construction cost assigned.'}};return definition;
}
