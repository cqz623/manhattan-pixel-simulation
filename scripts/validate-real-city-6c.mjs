import fs from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {FixedEnvironmentRun} from '../src/ab-comparison.js';
import {fleetPlan} from '../src/optimization/study.js';
import {findPath,findFrontier} from '../src/agents/pathfinding.js';
import {neighbors,observedOccupancy,walkable,knownConnection} from '../src/agents/nav.js';
import {metricConnection,metricOccupancyClear} from '../src/real-city/model.js';
import {isTraversable} from '../src/environment.js';
import {analyzeNavigation} from '../src/real-city/diagnostics.js';
import {crossingScenario} from '../src/real-city/network.js';
import {auditDelivery} from '../src/delivery/runtime.js';
const root=new URL('../',import.meta.url),read=p=>fs.readFileSync(new URL(p,root)),json=p=>JSON.parse(read(p)),hash=b=>createHash('sha256').update(b).digest('hex');
const protectedFiles=['docs/REAL_CITY_VALIDATION.json','docs/REAL_CITY_RUNS.csv','docs/FLEET_STANDARD_RESULTS.json','docs/SPATIAL_STUDIES.json','docs/PRESENTATION_DEMOS.json','data/real-city/geometry.json'],protectedHashes=Object.fromEntries(protectedFiles.map(p=>[p,hash(read(p))]));
const saved=json('docs/REAL_CITY_VALIDATION.json'),source=json('data/real-city/environment.json'),geometry=json('data/real-city/geometry.json'),evidence=json('data/real-city/crossing-evidence.json');
const baseline=crossingScenario(source,false),hypothetical=crossingScenario(source,true),environments={baseline,hypothetical};
const network={};for(const [id,env]of Object.entries(environments)){const {labels,...report}=analyzeNavigation(env,geometry,saved.definition.templates[0].mission,evidence);network[id]=report;assert.equal(report.reachableDestinations,5);console.log('Network',id,report.componentCount,report.reachableEntrances+'/'+report.totalEntrances);}
const cases=[],started=performance.now();
for(const [networkId,environment]of Object.entries(environments))for(const condition of [...saved.definition.jobs.map(job=>({job,actors:'fleet-with-two-explorers'})),...saved.definition.jobs.filter(job=>job.robots===1&&job.allocation==='baseline').map(job=>({job,actors:'individual-courier-no-explorers'}))]){
 const {job,actors}=condition,plan=fleetPlan(saved.definition,job);plan.navigationVersion=2;plan.perceptionUnits='meters';if(actors.startsWith('individual'))plan.starts=plan.starts.filter(s=>s.type==='courier');
 assert.deepEqual(plan.mission.households,saved.definition.templates[0].mission.households);assert.equal(plan.seed,1);assert.equal(plan.mission.config.deadlineMinutes,30);
 const run=new FixedEnvironmentRun(environment,plan,1800),before=performance.now();while(!run.done){run.advance(1);const occupied=new Set();for(const a of run.simulation.occupants()){const i=a.position.y*environment.grid.width+a.position.x;assert.ok(isTraversable(environment,i));assert.ok(metricOccupancyClear(environment,i,occupied));occupied.add(i);}}
 auditDelivery(run.simulation.delivery);const result=run.result(),sim=run.simulation,m=result.mission;
 for(const a of sim.agents)for(let n=1;n<a.trail.length;n++){assert.ok(isTraversable(environment,a.trail[n].index));assert.ok(metricConnection(environment,a.trail[n-1].index,a.trail[n].index));}
 assert.equal(m.distance,sim.agents.filter(a=>a.type==='courier').reduce((n,a)=>n+a.distance*environment.grid.cellSizeMeters,0));assert.equal(m.cost.movement,m.distance*plan.mission.config.distanceCost);assert.ok(m.status==='completed'?m.completionTime<=1800:sim.time===1800);
 const failures=sim.agents.filter(a=>a.delivery&&!a.delivery.completed).map(a=>{const target=sim.delivery.households.get(a.delivery.destination)?.index??(a.delivery.phase==='parking'?a.home:sim.delivery.definition.depot.index),here=a.position.y*environment.grid.width+a.position.x,blocked=observedOccupancy(a,[...Object.values(a.delivery.rememberedOccupants).map(p=>p.index),...a.seenOccupants.map(p=>p.position.y*environment.grid.width+p.position.x)]),route=findPath(a.memory,here,target),occupiedRoute=findPath(a.memory,here,target,{blocked});return {robot:a.id,target:a.delivery.destination,targetIndex:target,targetObserved:!!a.memory.cells[target],knownRouteIgnoringPeople:route?.route.length??null,knownRouteWithObservedPeople:occupiedRoute?.route.length??null,status:a.status,explanation:!a.memory.cells[target]?'Target remains unobserved at deadline':route&&!occupiedRoute?'Observed/recently remembered occupants block a known route':route?'Known route/return not completed within the fixed deadline':'No route exists in current private knowledge; this does not imply ground-truth unreachability'};});
 const id=networkId+'|'+actors+'|'+job.robots+':'+job.allocation+':'+job.routing;
 cases.push({id,network:networkId,actors,robots:job.robots,allocation:job.allocation,routing:job.routing,seed:1,seconds:1800,navigationVersion:2,plan,metrics:sim.delivery.metrics(sim.time),failedDeliveries:plan.mission.packages.length-m.deliveredPackages,failures,spatial:result.spatial,trips:result.trips,robotRecords:m.robots,localYield:sim.agents.map(a=>({id:a.id,attempts:a.metricYieldAttempts||0,moves:a.metricYieldMoves||0})),wallSeconds:(performance.now()-before)/1000});
 console.log(id,m.deliveredPackages+'/10',m.status,'distance',m.distance,'waiting',m.waitingTime.toFixed(1));
}
for(const [p,sha]of Object.entries(protectedHashes))assert.equal(hash(read(p)),sha,'Protected source changed: '+p);
const output={format:'pixel-city-real-city-6c-validation',version:1,generatedAt:new Date().toISOString(),protectedHashes,sourceEnvironment:source,network,conditions:{seed:1,households:5,packages:10,capacity:5,deadlineSeconds:1800,physicsStepSeconds:.2,source:'Frozen Phase 6B addresses, demand, cargo, starts and policies; individual condition removes only Explorers.',hypothesis:'Only precomputed explicitly inferred crossing corridors are enabled in B. No verified crossing geometry is claimed.'},checks:{packageConservation:true,sourceRecordsUnchanged:true,identicalDemandAndSeeds:true,allMovementsOnMetricNetwork:true,physicalSeparationEveryTick:true,metricCostAndDistance:true},cases,totalWallSeconds:(performance.now()-started)/1000};
fs.writeFileSync(new URL('docs/REAL_CITY_6C_VALIDATION.json',root),JSON.stringify(output)+'\n');
const columns=['id','network','actors','robots','allocation','routing','seed','reachableDestinations','completedDeliveries','failedDeliveries','completionTimeSeconds','distanceMeters','waitingSeconds','operatingCost','replans','failureEvidence'];const quote=v=>'"'+String(v??'').replaceAll('"','""')+'"';
fs.writeFileSync(new URL('docs/REAL_CITY_6C_RUNS.csv',root),[columns,...cases.map(c=>[c.id,c.network,c.actors,c.robots,c.allocation,c.routing,c.seed,network[c.network].reachableDestinations,c.metrics.deliveredPackages,c.failedDeliveries,c.metrics.completionTime,c.metrics.distance,c.metrics.waitingTime,c.metrics.cost.total,c.metrics.replans,c.failures.map(f=>f.explanation).join('; ')])].map(row=>row.map(quote).join(',')).join('\n')+'\n');

const summary={format:'pixel-city-real-city-6c-summary',version:1,generatedAt:output.generatedAt,conditions:output.conditions,checks:output.checks,network:Object.fromEntries(Object.entries(network).map(([id,n])=>[id,Object.fromEntries(['componentCount','navigableCells','depotReachableCells','reachableEntrances','totalEntrances','reachableEntrancePercent','reachableDestinations','verifiedCrossingPolygons','documentedRampPoints','documentedCrossingPoints','buildingsWithoutAccess'].map(k=>[k,n[k]]))])),cases:cases.map(({id,network,actors,robots,allocation,routing,metrics,failedDeliveries,failures})=>({id,network,actors,robots,allocation,routing,metrics,failedDeliveries,failures}))};
fs.writeFileSync(new URL('docs/REAL_CITY_6C_SUMMARY.json',root),JSON.stringify(summary)+'\n');
