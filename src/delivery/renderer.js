export const ROBOT_COLORS = ['#69e4ff', '#ff91ce', '#c9a0ff', '#ffd36b', '#7ff09c', '#ff9c71', '#9caeff', '#b6ee73', '#e8b0ff', '#86d6ba'];
const colorFor = id => ROBOT_COLORS[(Number(id?.split('-')[1]) - 1 || 0) % ROBOT_COLORS.length];

/** Designer overlays never enter perception, allocation or pathfinding. */
export function drawDeliveryOverlay(ctx, camera, { definition, runtime, simulation, options = {}, historical = false }, columns, individual = null) {
  if (!definition) return;
  const { x: ox, y: oy, cell } = camera;
  const households = runtime?.households instanceof Map ? [...runtime.households.values()] : runtime?.households || definition.households;
  const point = index => [ox + (index % columns + .5) * cell, oy + (Math.floor(index / columns) + .5) * cell];
  const route = (indices, color, dashed) => {
    if (indices.length < 2) return;
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, Math.min(2, cell * .13)); ctx.setLineDash(dashed ? [4, 3] : []); ctx.beginPath();
    indices.forEach((index, n) => { const [x, y] = point(index); if (n) ctx.lineTo(x, y); else ctx.moveTo(x, y); }); ctx.stroke();
  };
  ctx.save();
  if (!historical) for (const agent of simulation?.agents || []) {
    if (!agent.delivery || individual && individual.id !== agent.id) continue;
    if (options.actual) { ctx.globalAlpha = .45; route(agent.trail.map(sample => sample.index), colorFor(agent.id), false); }
    if (options.planned) { ctx.globalAlpha = .9; route([agent.position.y * columns + agent.position.x, ...agent.path], colorFor(agent.id), true); }
  }
  ctx.globalAlpha = 1; ctx.setLineDash([]);
  if (options.demand || options.status || options.assignments) for (const household of households) {
    if (individual && !individual.memory.cells[household.index]) continue;
    const [x, y] = point(household.index), delivered = household.deliveredPackages || 0;
    const complete = delivered === household.requestedPackages, partial = delivered > 0 && !complete, assigned = household.assignedRobots?.length;
    const color = !options.status ? '#ffe655' : complete ? '#7ff09c' : partial ? '#ffac64' : assigned ? '#69e4ff' : '#ffe655';
    const size = Math.max(2, cell * .65);
    ctx.fillStyle = '#111216'; ctx.fillRect(x - size / 2, y - size / 2, size, size);
    ctx.strokeStyle = options.assignments && assigned ? colorFor(household.assignedRobots[0]) : color; ctx.lineWidth = Math.max(1.3, cell * .12); ctx.strokeRect(x - size / 2, y - size / 2, size, size);
    ctx.fillStyle = color; const fill = size * (complete ? .7 : partial ? .45 : .2); ctx.fillRect(x - fill / 2, y - fill / 2, fill, fill);
    if (options.demand && cell >= 16) { ctx.fillStyle = '#f8fbff'; ctx.font = `${Math.min(11, cell * .55)}px monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(household.requestedPackages - delivered), x, y); }
  }
  const depot = definition.depot;
  if (!individual || individual.memory.cells[depot.index]) {
    const [x, y] = point(depot.index); ctx.fillStyle = '#fafaf7'; ctx.fillRect(x - cell * .45, y - cell * .45, cell * .9, cell * .9);
    ctx.strokeStyle = '#69e4ff'; ctx.lineWidth = Math.max(1.5, cell * .12); ctx.strokeRect(x - cell * .65, y - cell * .65, cell * 1.3, cell * 1.3);
    if (cell > 9) { ctx.fillStyle = '#000'; ctx.font = `bold ${Math.max(7, cell * .6)}px monospace`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('D', x, y); }
  }
  ctx.restore();
}
