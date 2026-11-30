import { neighbors,walkable,knownConnection,observedOccupancy,traversalCost } from '../agents/nav.js';
/** Local clearance maneuver. Candidates, people and connections come only from this agent's memory. */
export function observedYield(agent,time){
 if(agent.memory.metricNavigationVersion!==2||!agent.seenOccupants.length)return null;
 const m=agent.memory,w=m.width,here=agent.position.y*w+agent.position.x,people=agent.seenOccupants;
 if(!people.some(o=>o.type==='courier'&&Math.hypot(o.position.x-agent.position.x,o.position.y-agent.position.y)<=4))return null;
 const blocked=observedOccupancy(agent,people.map(o=>o.position.y*w+o.position.x));
 const clearance=i=>Math.min(...people.map(o=>Math.hypot(i%w-o.position.x,Math.floor(i/w)-o.position.y)));
 const options=neighbors(here,w,m.height).filter(i=>walkable(m.cells[i])&&knownConnection(m,here,i)&&!blocked.has(i)&&!m.cells[i].semantic);
 options.sort((a,b)=>clearance(b)-clearance(a)||Number(a===agent.trail.at(-2)?.index)-Number(b===agent.trail.at(-2)?.index)||a-b);
 const next=options[0];if(next===undefined)return null;
 // Avoid an actor oscillating in empty space: yield only to an observed near Courier.
 agent.heading=Math.atan2(Math.floor(next/w)-agent.position.y,next%w-agent.position.x);agent.path=[next];agent.goal={kind:'observed clearance yield',index:next};agent.credit=Math.min(1.5,agent.credit+.2*(agent.speedCellsPerSecond||1)/traversalCost(m.cells[next],agent.type));agent.status='Yielding known pedestrian space to an observed Courier';agent.metricYieldAttempts=(agent.metricYieldAttempts||0)+1;agent.metricYielding=true;
 return agent.credit>=1?next:null;
}
