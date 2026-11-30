import { createFleetStudy } from './study.js';
export const DEMAND_PRESETS = Object.freeze({ low: { households: 15, packages: 30 }, medium: { households: 30, packages: 60 }, high: { households: 60, packages: 120 } });
export function fleetStudySlice(definition, variant = null) {
  if (!definition.variants) return structuredClone(definition);
  const condition = definition.variants.find(v => v.id === variant) || definition.variants[0];
  const slice = { ...structuredClone(definition), variants: undefined, mode: 'fleet', templates: structuredClone(definition.templates.slice(condition.templateOffset, condition.templateOffset + definition.repetitions)) };
  slice.jobs = definition.jobs.filter(job => job.variant === condition.id).map((job, index) => { const next = { ...job, index }; delete next.variant; delete next.templateIndex; return next; });
  return slice;
}
export function createSensitivityStudy(environment, options, reference = null) {
  const { mode = 'fleet', deadlines = [10, 15, 20, 30, 60], demands = ['low', 'medium', 'high'], distributions = ['uniform', 'clustered', 'dispersed'] } = options;
  if (mode === 'fleet') return createFleetStudy(environment, options, reference);
  if (!['deadline', 'demand'].includes(mode)) throw new Error('Unknown study mode.');
  if (mode === 'deadline' && (!deadlines.length || new Set(deadlines).size !== deadlines.length || deadlines.some(d => !Number.isInteger(d) || d < 1 || d > 120))) throw new Error('Select unique integer deadlines from 1 to 120 minutes.');
  if (mode === 'demand' && (!demands.length || !distributions.length || new Set(demands).size !== demands.length || new Set(distributions).size !== distributions.length || demands.some(d => !DEMAND_PRESETS[d]) || distributions.some(d => !['uniform', 'clustered', 'dispersed'].includes(d)))) throw new Error('Choose valid demand presets and distributions.');
  const base = createFleetStudy(environment, { ...options, mission: mode === 'demand' && !reference ? { ...options.mission, ...DEMAND_PRESETS[demands[0]], distribution: distributions[0] } : options.mission }, reference), variants = [], templates = [], jobs = [];
  const conditions = mode === 'deadline' ? deadlines.map(deadlineMinutes => ({ id: `deadline-${deadlineMinutes}`, label: `${deadlineMinutes} min`, deadlineMinutes })) : demands.flatMap(demandLabel => distributions.map(distribution => ({ id: `${demandLabel}-${distribution}`, label: `${demandLabel} / ${distribution}`, demandLabel, distribution, ...DEMAND_PRESETS[demandLabel] })));
  for (const condition of conditions) {
    const child = mode === 'deadline' ? structuredClone(base) : createFleetStudy(environment, { ...options, mission: { ...base.templates[0].mission.config, ...DEMAND_PRESETS[condition.demandLabel], distribution: condition.distribution } });
    if (mode === 'deadline') for (const plan of child.templates) plan.mission.config.deadlineMinutes = condition.deadlineMinutes;
    if (mode === 'demand') for (let repetition = 0; repetition < child.templates.length; repetition++) child.templates[repetition].starts = structuredClone(base.templates[repetition].starts);
    const offset = templates.length; templates.push(...child.templates); variants.push({ ...condition, templateOffset: offset });
    for (const job of child.jobs) jobs.push({ ...job, ...condition, templateIndex: offset + job.repetition, variant: condition.id, index: jobs.length });
  }
  return { ...base, mode, variants, templates, jobs };
}
