const NS = 'http://www.w3.org/2000/svg';
const colors = { 'baseline:baseline': '#8ed9ff', 'baseline:intelligent': '#ff91c9', 'intelligent:baseline': '#87e4a2', 'intelligent:intelligent': '#c3a6ff', 'baseline:decision': '#ffc477', 'intelligent:decision': '#ffed89' };
const svgNode = (name, attributes = {}) => { const node = document.createElementNS(NS, name); for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value); return node; };
export function fleetChart(host, configurations, { x, y, title, xLabel, yLabel, frontier = [], selected, onSelect }) {
  const data = configurations.filter(c => Number.isFinite(c[x]) && Number.isFinite(c[y]));
  const figure = document.createElement('figure'), caption = document.createElement('figcaption'); caption.textContent = `${title}${data.length < configurations.length ? ` · ${configurations.length - data.length} without time samples omitted` : ''}`;
  const svg = svgNode('svg', { viewBox: '0 0 420 210', role: 'group', 'aria-label': title });
  const xs = data.map(c => c[x]), ys = data.map(c => c[y]);
  const minX = Math.min(...xs, x === 'robots' ? 1 : 0), maxX = Math.max(...xs, minX + 1), minY = 0, maxY = Math.max(...ys, 1) * 1.08;
  const px = value => 54 + (value - minX) / (maxX - minX) * 345, py = value => 170 - (value - minY) / (maxY - minY) * 148;
  svg.append(svgNode('path', { d: 'M54 20V170H399', fill: 'none', stroke: '#666b78' }));
  const text = (value, x, y, attributes = {}) => { const node = svgNode('text', { x, y, fill: '#b8bbc6', 'font-size': 10, ...attributes }); node.textContent = value; svg.append(node); };
  for (let i = 0; i <= 3; i++) { const value = maxY * i / 3; text(value.toFixed(y.includes('eliability') ? 2 : 0), 48, py(value) + 3, { 'text-anchor': 'end' }); }
  for (const value of new Set([minX, (minX + maxX) / 2, maxX])) text(value.toFixed(x === 'robots' ? 1 : 0), px(value), 184, { 'text-anchor': 'middle' });
  text(xLabel, 226, 204, { 'text-anchor': 'middle' }); text(yLabel, 54, 12);
  for (const c of data) {
    const cx = px(c[x]), cy = py(c[y]), color = c.color || colors[`${c.allocation}:${c.routing}`], group = svgNode('g', { tabindex: 0, role: 'button', 'aria-label': `${c.key}: ${x} ${c[x]}, ${y} ${c[y]}, ${c.feasible ? 'feasible' : 'infeasible'}` });
    const isFrontier = frontier.includes(c.key);
    group.append(c.feasible ? svgNode('circle', { cx, cy, r: selected === c.key ? 7 : 4.5, fill: color, stroke: isFrontier ? '#ffe46b' : '#16171b', 'stroke-width': isFrontier ? 2.5 : 1 }) : svgNode('path', { d: `M${cx - 4} ${cy - 4}l8 8m0 -8l-8 8`, stroke: color, 'stroke-width': 2 }));
    const tooltip = svgNode('title'); tooltip.textContent = `${c.deadlineMinutes ? c.deadlineMinutes + ' min · ' : ''}${c.robots} robots · ${c.allocation}/${c.routing} · ${c.successfulRuns}/${c.runs} fully completed · ${(c.reliability * 100).toFixed(0)}% requirement reliability`; group.append(tooltip);
    group.addEventListener('click', () => onSelect(c.key)); group.addEventListener('keydown', event => { if (['Enter', ' '].includes(event.key)) { event.preventDefault(); onSelect(c.key); } }); svg.append(group);
  }
  figure.append(caption, svg); host.append(figure);
}
export function fleetLegend(host) {
  const legend = document.createElement('p'); legend.className = 'section-note fleet-legend';
  for (const [key, color] of Object.entries(colors)) { const span = document.createElement('span'); span.style.color = color; span.textContent = key.replace(':', ' / '); legend.append(span); }
  host.append(legend); const note = document.createElement('p'); note.className = 'section-note'; note.textContent = 'Allocation / routing. ● feasible · × infeasible · yellow rim Pareto. Overlapping points can also be selected in the table.'; host.append(note);
}
