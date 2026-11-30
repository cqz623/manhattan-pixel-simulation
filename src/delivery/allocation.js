import { planPath as findPath } from '../real-city/hybrid.js';
import { PROFILES } from '../agents/nav.js';
import { manhattan } from './mission.js';

/** Only memory and supplied addresses enter estimates. Unknown routes use a labeled lower bound. */
export function estimateDeliveryTravel(agent, from, to) {
  const route = findPath(agent.memory, from, to, { type: 'courier' });
  return route ? { cost: route.cost, basis: 'observed route' } : { cost: manhattan(from, to, agent.memory.width), basis: 'address Manhattan lower bound' };
}

export function allocateDeliveryPackages(packages, households, robots, config, depotIndex) {
  const assignments = new Map(robots.map(robot => [robot.id, []])), estimates = new Map(robots.map(robot => [robot.id, { finish: 0, last: depotIndex }]));
  const assign = (parcel, robot) => { if (parcel.assignedRobot) throw new Error('Package already assigned.'); parcel.assignedRobot = robot.id; parcel.status = 'assigned'; assignments.get(robot.id).push(parcel.id); };
  if (config.allocation === 'baseline') packages.forEach((parcel, n) => assign(parcel, robots[n % robots.length]));
  else for (const household of households) {
    const demand = packages.filter(parcel => parcel.householdId === household.id);
    for (let offset = 0; offset < demand.length; offset += config.capacity) {
      const batch = demand.slice(offset, offset + config.capacity);
      const score = robot => {
        const current = estimates.get(robot.id), count = assignments.get(robot.id).length;
        const travel = estimateDeliveryTravel(robot, current.last, household.index);
        const extraBatches = Math.ceil((count + batch.length) / config.capacity) - Math.ceil(count / config.capacity);
        const returnEstimate = estimateDeliveryTravel(robot, household.index, depotIndex).cost;
        return current.finish + travel.cost / (robot.speedCellsPerSecond ?? PROFILES.courier.speed) + extraBatches * returnEstimate / (robot.speedCellsPerSecond ?? PROFILES.courier.speed) + batch.length * (config.loadingSeconds + config.deliverySeconds);
      };
      const robot = [...robots].sort((a, b) => score(a) - score(b) || a.id.localeCompare(b.id))[0];
      const finish = score(robot); for (const parcel of batch) assign(parcel, robot);
      estimates.set(robot.id, { finish, last: household.index });
    }
  }
  return assignments;
}

export function deliverySequence(agent, cargo, packages, households, strategy) {
  const ids = [...new Set(cargo.map(id => packages.get(id).householdId))];
  if (strategy === 'baseline') return ids;
  const result = []; let from = agent.position.y * agent.memory.width + agent.position.x;
  while (ids.length) {
    ids.sort((a, b) => estimateDeliveryTravel(agent, from, households.get(a).index).cost - estimateDeliveryTravel(agent, from, households.get(b).index).cost || cargo.filter(id => packages.get(id).householdId === b).length - cargo.filter(id => packages.get(id).householdId === a).length || a.localeCompare(b));
    const id = ids.shift(); result.push(id); from = households.get(id).index;
  }
  return result;
}
