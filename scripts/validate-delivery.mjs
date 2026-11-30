/** Reproducible observations, not promised improvements or a fleet optimizer. */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createAbstractEnvironment } from '../src/abstract-manhattan.js';
import { createDeliveryPlan } from '../src/delivery/mission.js';
import { auditDelivery } from '../src/delivery/runtime.js';
import { EnvironmentComparison } from '../src/ab-comparison.js';

const finish = run => { while (!run.advance(100)) auditDelivery(run.simulation.delivery); auditDelivery(run.simulation.delivery); return run.result(); };
const fingerprint = spatial => createHash('sha256').update(JSON.stringify(spatial)).digest('hex');
const environment = createAbstractEnvironment(), experiments = []; let reference = null;
for (const allocation of ['baseline', 'intelligent']) for (const routing of ['baseline', 'intelligent']) {
  const plan = createDeliveryPlan(environment, { allocation, routing });
  if (reference) { assert.deepEqual(plan.mission.households, reference.mission.households); assert.deepEqual(plan.mission.packages, reference.mission.packages); assert.deepEqual(plan.starts, reference.starts); } else reference = plan;
  const study = new EnvironmentComparison(environment, { missionPlan: plan }), run = study.runA(), result = finish(run);
  const { households, packages, robots, ...metrics } = result.mission;
  experiments.push({ allocation, routing, plan, metrics, households, packages, robots: robots.map(({ decisions, rememberedOccupants, ...robot }) => ({ ...robot, decisionCount: decisions.length })), spatialSha256: fingerprint(result.spatial) });
}
const small = createAbstractEnvironment({ width: 32, height: 32 }), plan = createDeliveryPlan(small, { households: 5, packages: 12, robots: 2, capacity: 3, deadlineMinutes: 15 }), study = new EnvironmentComparison(small, { missionPlan: plan });
const a = finish(study.runA()), b = finish(study.runB(study.duplicateB())); assert.deepEqual(a, b);
const animated = study.runA();
for (let n = 0; !animated.done; n++) { animated.simulation.advance([16, 17, 33, 8][n % 4] * 16); animated.refreshDone(); }
assert.deepEqual(animated.result(), a);
process.stdout.write(JSON.stringify({ format: 'pixel-city-delivery-validation', version: 1, generatedAt: new Date().toISOString(),
  assumptions: 'Cells and simulated seconds, no physical meter conversion. Two fixed Explorers. Independent partial memories; supplied delivery addresses are public tasks. Illustrative cost units. Runs stop after deliveries and depot/staging returns or the common deadline. No globally optimal or superior strategy is assumed.',
  checks: { packageConservation: true, noDuplicateDeliveries: true, cargoCapacity: true, commonDemandAndStartsAcrossStrategies: true, identicalABResults: true, fastAndAnimatedEquivalent: true },
  experiments, identicalAB: { plan, mission: a.mission, spatialSha256: fingerprint(a.spatial) } }, null, 2) + '\n');
