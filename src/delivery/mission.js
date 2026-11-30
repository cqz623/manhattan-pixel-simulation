import { metricConnection, metricOccupancyClear } from '../real-city/model.js';
import { GridWorld } from '../agents/world.js';
import { seededRandom, neighbors, positionOf } from '../agents/nav.js';
import { connectedComponents } from '../regions.js';

export const MISSION_DEFAULTS = Object.freeze({ households: 30, packages: 60, robots: 4, capacity: 5, deadlineMinutes: 60, seed: 1, loadingSeconds: 2, deliverySeconds: 5, allocation: 'baseline', routing: 'baseline', activationCost: 20, distanceCost: .2, workingTimeCost: .01, radius: 6, useLandmarks: true, distribution: 'uniform' });
export const manhattan = (a, b, width) => Math.abs(a % width - b % width) + Math.abs(Math.floor(a / width) - Math.floor(b / width));

export function missionConfig(options = {}) {
  const config = { ...MISSION_DEFAULTS, ...options };
  for (const [key, min, max] of [['households', 5, 100], ['packages', 5, 200], ['robots', 1, 10], ['capacity', 1, 10], ['deadlineMinutes', 1, 120], ['seed', 1, 4294967295], ['radius', 1, 20]]) {
    if (!Number.isInteger(config[key]) || config[key] < min || config[key] > max) throw new Error(`${key} must be an integer from ${min} to ${max}.`);
  }
  if(config.navigation!==undefined&&!['grid','hybrid'].includes(config.navigation))throw new Error('Unknown navigation strategy.');
  if(config.coordination!==undefined&&!['legacy','reservations'].includes(config.coordination))throw new Error('Unknown coordination mode.');
  if (!['uniform', 'clustered', 'dispersed'].includes(config.distribution)) throw new Error('Unknown demand distribution.');
  if (config.packages < config.households) throw new Error('Total packages must be at least the household count: every household needs a package.');
  for (const key of ['loadingSeconds', 'deliverySeconds', 'activationCost', 'distanceCost', 'workingTimeCost']) if (!Number.isFinite(config[key]) || config[key] < 0 || config[key] > 1000) throw new Error(`${key} must be between 0 and 1000.`);
  for (const key of ['allocation', 'routing']) if (!(key === 'routing' ? ['baseline', 'intelligent', 'decision'] : ['baseline', 'intelligent']).includes(config[key])) throw new Error(`Unknown ${key} strategy.`);
  return config;
}

/** Host-only authoring: addresses are public tasks; these checks never populate robot memory. */
export function createDeliveryPlan(environment, options = {}) {
  const config = missionConfig(options), world = new GridWorld(environment), random = seededRandom(config.seed);
  const components = connectedComponents(environment, world.area);
  const component = environment.urban ? (components.find(cells => cells.some(index => environment.layers.semantic[index] === 'depot')) || components[0]) : components.find(cells => cells.some(index => environment.layers.static[index] === 'road'));
  if (!component) throw new Error('Mission generation needs a connected road network.');
  const connected = new Set(component), pedestrians = new Set(world.placements('pedestrian'));
  const roads = component.filter(index => (environment.urban ? ['sidewalk','crossing','public'].includes(environment.layers.static[index]) : environment.layers.static[index] === 'road') && !pedestrians.has(index));
  const depotIndex = roads.find(index => environment.layers.semantic[index] === 'depot') ?? roads.find(index => !environment.layers.semantic[index]);
  if (depotIndex === undefined) throw new Error('Add an accessible depot or open road cell.');
  const bayCandidates = roads.filter(index => manhattan(index, depotIndex, world.width) >= 2 && !environment.layers.semantic[index] && (!environment.urban || !environment.urban.accessPoints.some(point => point.index === index)) && neighbors(index, world.width, world.height).filter(next => connected.has(next) && metricConnection(environment,index,next)).length >= 3)
    .sort((a, b) => manhattan(a, depotIndex, world.width) - manhattan(b, depotIndex, world.width) || a - b);
  const bays = [];
  for (const index of bayCandidates) {
    if (!metricOccupancyClear(environment,index,new Set(bays))) continue;
    // Curb staging must leave a connected road network even when idle robots stay parked.
    const occupied = new Set([...bays, index]), seen = new Set([depotIndex]), queue = [depotIndex];
    for (let head = 0; head < queue.length; head++) for (const next of neighbors(queue[head], world.width, world.height)) if (connected.has(next) && metricConnection(environment,queue[head],next) && !occupied.has(next) && !seen.has(next)) { seen.add(next); queue.push(next); }
    if (seen.size !== component.length - occupied.size || [...occupied].some(bay => !neighbors(bay, world.width, world.height).some(next => seen.has(next) && metricConnection(environment,bay,next)))) continue;
    bays.push(index); if (bays.length === 12) break;
  }
  if (bays.length < 12) throw new Error('The depot needs 12 non-blocking staging cells for reusable fleet experiments and two fixed Explorers. Open nearby roads or use a larger area.');
  const reserved = new Set([depotIndex, ...bays]);
  const candidates = environment.urban ? environment.urban.accessPoints.filter(point => connected.has(point.index) && !reserved.has(point.index) && !pedestrians.has(point.index)).map(point => ({ ...point, entranceId: point.id })) : component.flatMap(index => {
    if (reserved.has(index) || pedestrians.has(index) || environment.layers.semantic[index]) return [];
    const building = neighbors(index, world.width, world.height).find(next => environment.layers.static[next] === 'building');
    return building === undefined ? [] : [{ index, buildingIndex: building }];
  });
  for (let n = candidates.length - 1; n > 0; n--) { const other = Math.floor(random() * (n + 1)); [candidates[n], candidates[other]] = [candidates[other], candidates[n]]; }
  if (candidates.length < config.households) throw new Error(`Only ${candidates.length} accessible building delivery points exist here; requested ${config.households}. Open roads beside buildings or use a larger area.`);
  if (config.distribution === 'clustered') {
    const center = candidates[0].index;
    candidates.sort((a, b) => manhattan(a.index, center, world.width) - manhattan(b.index, center, world.width));
  } else if (config.distribution === 'dispersed') {
    const remaining = [...candidates], selected = [], distances = new Map(remaining.map(point => [point.index, Infinity]));
    while (selected.length < config.households) {
      const next = selected.length ? remaining.reduce((best, point) => distances.get(point.index) > distances.get(best.index) ? point : best) : remaining[0];
      selected.push(next); remaining.splice(remaining.indexOf(next), 1);
      for (const point of remaining) distances.set(point.index, Math.min(distances.get(point.index), manhattan(point.index, next.index, world.width)));
    }
    candidates.splice(0, candidates.length, ...selected, ...remaining);
  }
  const households = candidates.slice(0, config.households).map((point, n) => ({ id: `H${String(n + 1).padStart(3, '0')}`, ...point, position: positionOf(point.index, world.width), buildingPosition: positionOf(point.buildingIndex, world.width), requestedPackages: 1 }));
  for (let n = config.households; n < config.packages; n++) households[Math.floor(random() * households.length)].requestedPackages++;
  let serial = 0;
  const packages = households.flatMap(household => Array.from({ length: household.requestedPackages }, () => ({ id: `P${String(++serial).padStart(4, '0')}`, householdId: household.id, status: 'pending', assignedRobot: null, deliveredAt: null })));
  const headings = bays.map(() => Math.floor(random() * 4) * Math.PI / 2);
  const startSlots = [...Array.from({ length: config.robots }, (_, n) => n), 10, 11];
  const starts = startSlots.map((slot, n) => ({ id: n < config.robots ? `C-${n + 1}` : `E-${n - config.robots + 1}`, type: n < config.robots ? 'courier' : 'explorer', index: bays[slot], heading: headings[slot], assignments: [], pickupId: 'DEPOT', batteryEnabled: false }));
  const plan = { width: world.width, height: world.height, area: { ...world.area }, seed: config.seed, radius: config.radius, useLandmarks: config.useLandmarks, taskLimit: null, starts, jobs: [], requiredCells: [depotIndex, ...households.map(household => household.index)], mission: { version: 1, config, depot: { id: 'DEPOT', index: depotIndex, position: positionOf(depotIndex, world.width) }, stagingCells: [...bays], households, packages } };
  if (environment.urban) { plan.navigationVersion=environment.urban.navigationVersion||1;plan.perceptionUnits=plan.navigationVersion===2?'meters':'grid cells';plan.environmentId=environment.urban.datasetId; plan.robotProfile={...environment.urban.robot,cargoCapacity:config.capacity}; plan.mission.cellSizeMeters=environment.grid.cellSizeMeters; plan.mission.config.distanceUnit='meters'; plan.mission.demandEligibility={sourceBuildings:environment.urban.buildingInventory?.length??null,accessCandidates:environment.urban.accessPoints.length,depotComponentCandidates:candidates.length,unreachableAccessCandidates:environment.urban.accessPoints.filter(p=>!connected.has(p.index)).length,buildingsWithoutCandidates:environment.urban.buildingInventory?.filter(b=>!environment.urban.accessPoints.some(a=>a.buildingId===b.id)).length??null,selection:'Existing generator selects within the depot component; disconnected buildings are disclosed, not represented as delivered demand.'};plan.mission.accessPointStatus='Inferred source-building sidewalk access; household demand remains synthetic.'; }
  if (!plan.requiredCells.every(index => connected.has(index))) throw new Error('Mission addresses must share the depot road component.');
  return plan;
}

export function validateDeliveryEnvironment(environment, plan) {
  const world = new GridWorld(environment);
  if (plan.environmentId && plan.environmentId !== environment.urban?.datasetId || environment.urban && !plan.environmentId) throw new Error('Mission belongs to a different environment mode or real-city dataset.');
  if (plan.environmentId && (plan.navigationVersion||1) !== (environment.urban?.navigationVersion||1)) throw new Error('Navigation version changed; generate a new mission for matched comparisons.');
  if (plan.robotProfile && ['width','length','height','speedMps','explorerSpeedMps','minimumClearance'].some(key=>plan.robotProfile[key]!==environment.urban.robot[key])) throw new Error('Robot metric assumptions changed. Generate a new mission.');
  if (world.width !== plan.width || world.height !== plan.height || ['x', 'y', 'width', 'height'].some(key => world.area[key] !== plan.area[key])) throw new Error('Mission grid/active area changed. Generate a new mission.');
  for (const index of [...plan.requiredCells, ...plan.starts.map(start => start.index)]) if (!world.canStand(index)) throw new Error(`A locked delivery point, depot or start is blocked at (${index % world.width}, ${Math.floor(index / world.width)}). Restore it or generate a new mission.`);
  // Disconnected but standable addresses remain honest finite-time failures in edited B.
  return true;
}
