import fs from 'node:fs';
import assert from 'node:assert/strict';
import { validateScenario, serializeScenario, parseScenario } from '../src/scenario.js';
import { createFleetStudy, createFleetRun, recordFleetRun, fleetCSV } from '../src/optimization/study.js';
import { auditDelivery } from '../src/delivery/runtime.js';
import { isTraversable } from '../src/environment.js';
import { metricConnection, metricOccupancyClear } from '../src/real-city/model.js';
const environment=validateScenario(JSON.parse(fs.readFileSync(new URL('../data/real-city/environment.json',import.meta.url))));
assert.deepEqual(parseScenario(serializeScenario(environment)),environment);
const started=performance.now();
const definition=createFleetStudy(environment,{minimum:1,maximum:2,repetitions:1,label:'Real Morningside / 5 inferred access households / 10 synthetic packages / 30 minutes',mission:{households:5,packages:10,capacity:5,deadlineMinutes:30,seed:1,allocation:'intelligent',routing:'intelligent'}}),records=[];
for(const job of definition.jobs){const runStarted=performance.now(),run=createFleetRun(definition,job);while(!run.done){run.advance(1);const occupied=new Set();for(const actor of run.simulation.occupants()){const i=actor.position.y*environment.grid.width+actor.position.x;assert.ok(metricOccupancyClear(environment,i,occupied),'Physical robot footprints overlap');occupied.add(i);}}auditDelivery(run.simulation.delivery);for(const agent of run.simulation.agents)for(let i=1;i<agent.trail.length;i++){assert.ok(isTraversable(environment,agent.trail[i].index));assert.ok(metricConnection(environment,agent.trail[i-1].index,agent.trail[i].index));}records.push({...recordFleetRun(definition,job,run),validationDiagnostics:{wallSeconds:(performance.now()-runStarted)/1000,actors:run.simulation.agents.map(a=>({id:a.id,status:a.status,distanceSteps:a.distance,position:a.position,knownCells:a.memory.known}))}});console.log(`${job.robots} ${job.allocation}/${job.routing}: ${records.at(-1).metrics.deliveredPackages}/10 · ${records.at(-1).metrics.status}`);}
fs.writeFileSync(new URL('../docs/REAL_CITY_VALIDATION.json',import.meta.url),JSON.stringify({format:'pixel-city-real-city-validation',generatedAt:new Date().toISOString(),scope:'Real source geometry, inferred building access, synthetic demand and illustrative physical/cost assumptions. No abstract performance is relabeled as real-city results.',definition,records,checks:{packageConservation:true,metricScenarioRoundTrip:true,allMovementsPedestrianAccessible:true,allMovesMeetSweptClearance:true,physicalSeparationEveryTick:true},wallSeconds:(performance.now()-started)/1000},null,2)+'\n');
fs.writeFileSync(new URL('../docs/REAL_CITY_RUNS.csv',import.meta.url),fleetCSV(records,definition));
