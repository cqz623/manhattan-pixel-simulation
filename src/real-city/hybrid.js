import {findPath,findFrontier,isFrontier} from '../agents/pathfinding.js';
import {walkable,traversalCost} from '../agents/nav.js';
import {knownGraph,attachGraph,graphRoute} from './graph.js';
const caches=new WeakMap();
export function privateGraph(memory){let cached=caches.get(memory);if(!cached||cached.revision!==(memory.networkRevision||0)){const frontiers=[...(memory.knownNavigable||memory.cells.flatMap((c,i)=>walkable(c)?[i]:[]))].filter(i=>isFrontier(memory,i));const graph=knownGraph(memory,frontiers);cached={revision:memory.networkRevision||0,graph,queries:new Map(),builds:(cached?.builds||0)+1};caches.set(memory,cached);memory.hybridDiagnostics ||= {graphBuilds:0,globalSearches:0,localSearches:0,expandedNodes:0,decisions:[]};memory.hybridDiagnostics.graphBuilds++;}return cached.graph;}
function planned(memory,start,goal,options={},frontier=false){
 if(!memory.hybridNavigation)return frontier?findFrontier(memory,start,options):findPath(memory,start,goal,options);
 if(!frontier&&!walkable(memory.cells[goal]))return null;
 const base=privateGraph(memory),cache=caches.get(memory),key=JSON.stringify([start,goal,frontier,options.type||'courier',options.address??null,[...(options.blocked||[])].sort((a,b)=>a-b)]),stats=memory.hybridDiagnostics;if(cache.queries.has(key)){stats.cacheHits=(stats.cacheHits||0)+1;const saved=cache.queries.get(key);return saved?{...saved,route:[...saved.route]}:null;}
 const graph=attachGraph(base,[start,...(frontier?[]:[goal])]);stats.globalSearches++;
 const route=graphRoute(graph,start,goal,{...options,blocked:new Set(),frontierPredicate:frontier?i=>isFrontier(memory,i):null});stats.expandedNodes+=route?.expanded||0;if(!route){cache.queries.set(key,null);return null;}
 const blocked=options.blocked||new Set(),near=route.route.slice(1,Math.max(3,Math.ceil(12/(memory.cellSizeMeters||1))));
 if(near.some(i=>blocked.has(i))){const max=Math.min(route.route.length-1,Math.ceil(12/(memory.cellSizeMeters||1))),anchor=route.route[max];stats.localSearches++;const radius=Math.ceil(14/(memory.cellSizeMeters||1)),w=memory.width,x=start%w,y=Math.floor(start/w),left=Math.max(memory.area.x,x-radius),top=Math.max(memory.area.y,y-radius),right=Math.min(memory.area.x+memory.area.width,x+radius+1),bottom=Math.min(memory.area.y+memory.area.height,y+radius+1),lens=Object.assign(Object.create(memory),{area:{x:left,y:top,width:right-left,height:bottom-top}});const local=findPath(lens,start,anchor,options);if(local){route.route=[...local.route,...route.route.slice(max+1)];route.cost=route.route.slice(1).reduce((n,i)=>n+traversalCost(memory.cells[i],options.type),0);}else{const alternative=graphRoute(graph,start,goal,{...options,frontierPredicate:frontier?i=>isFrontier(memory,i):null});if(!alternative)return null;Object.assign(route,alternative);}}
 const entry={observedRevision:memory.networkRevision||0,start,target:goal,frontier,graphNodes:graph.nodes.length,routeCells:route.route.length};stats.decisions.push(entry);if(stats.decisions.length>120)stats.decisions.shift();memory.currentGraphRoute=route.route;if(cache.queries.size>128)cache.queries.clear();cache.queries.set(key,{...route,route:[...route.route]});return route;
}
export const planPath=(memory,start,goal,options)=>planned(memory,start,goal,options);
export const planFrontier=(memory,start,options={})=>planned(memory,start,null,options,true);
