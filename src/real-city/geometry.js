/** Shared exact polygon adapter; geographic height remains separate from the flat navigation datum. */
export const polygons = geometry => geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.type === 'MultiPolygon' ? geometry.coordinates : [];
export function shapes(THREE, geometry) {
 return polygons(geometry).map(rings => { const shape=new THREE.Shape(rings[0].map(([x,y])=>new THREE.Vector2(x,y))); for(const ring of rings.slice(1))shape.holes.push(new THREE.Path(ring.map(([x,y])=>new THREE.Vector2(x,y)))); return shape; });
}
export function drawFootprints(renderer, geometry) {
 const env=renderer.displayEnvironment(), view=renderer.simulationView;
 if(!env.urban||geometry?.datasetId!==env.urban.datasetId||view?.knowledgeView||view?.mode==='shared')return;
 const {ctx,camera:{x:ox,y:oy,cell}}=renderer,s=cell/env.grid.cellSizeMeters;
 ctx.save();ctx.translate(ox,oy+env.urban.heightMeters*s);ctx.scale(s,-s);ctx.lineWidth=.5/s;ctx.strokeStyle='#d6d7d8';
 for(const building of geometry.buildings){ctx.beginPath();for(const rings of polygons(building.geometry))for(const ring of rings){ring.forEach(([x,y],n)=>n?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();}ctx.stroke();}ctx.restore();
}
