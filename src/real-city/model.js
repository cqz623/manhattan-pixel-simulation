/** Metric adapter only. Planning still consumes each agent's private observed cells. */
export const isRealCity = environment => environment?.urban?.version === 1;
export const robotRadius = robot => Math.hypot(robot.width, robot.length) / 2 + robot.minimumClearance;
export function validateRobot(robot,cellSizeMeters=null) {
  for (const [key,min,max] of [['width',.2,2],['length',.2,3],['height',.1,2],['speedMps',.1,3],['explorerSpeedMps',.1,3],['minimumClearance',0,1],['cargoCapacity',1,10]]) if (!Number.isFinite(robot?.[key]) || robot[key]<min || robot[key]>max) throw new Error(`Real robot ${key} must be ${min}–${max}.`);
  if(cellSizeMeters!==null&&Math.max(robot.speedMps,robot.explorerSpeedMps)*.2>cellSizeMeters+1e-9)throw new Error(`Robot speed exceeds the ${cellSizeMeters/.2} m/s limit of this grid at the fixed 0.2 s step.`);
  if (!Number.isInteger(robot.cargoCapacity)) throw new Error('Cargo capacity must be an integer.');
  return true;
}
export function validateUrban(urban, grid) {
  const count=grid.width*grid.height; if(urban?.version!==1 || typeof urban.datasetId!=='string' || urban.datasetId.length>100 || urban.cellSizeMeters!==grid.cellSizeMeters)throw new Error('Invalid real-city grid identity.');
  validateRobot(urban.robot,grid.cellSizeMeters);
  if(urban.navigationVersion!==undefined&&![1,2].includes(urban.navigationVersion))throw new Error('Invalid metric navigation version.');
  if(urban.buildingInventory!==undefined&&(!Array.isArray(urban.buildingInventory)||urban.buildingInventory.length>5000||urban.buildingInventory.some(b=>typeof b.id!=='string'||b.id.length>100)||new Set(urban.buildingInventory.map(b=>b.id)).size!==urban.buildingInventory.length))throw new Error('Invalid source building inventory.');
  for(const key of ['clearanceMeters','crossingClearanceMeters','freeClearanceMeters']) if(!Array.isArray(urban[key])||urban[key].length!==count||urban[key].some(x=>!Number.isFinite(x)||x< -1))throw new Error('Invalid metric clearance raster.');
  for(const key of ['east','south','cross-east','cross-south','free-east','free-south']) if(!Array.isArray(urban.edgeClearance?.[key])||urban.edgeClearance[key].length!==count||urban.edgeClearance[key].some(x=>!Number.isFinite(x)||x< -1))throw new Error('Invalid swept-edge clearance.');
  if(!Array.isArray(urban.originUTM)||urban.originUTM.length!==2||!urban.originUTM.every(Number.isFinite)||!Array.isArray(urban.accessPoints)||urban.accessPoints.some(p=>!Number.isInteger(p.index)||p.index<0||p.index>=count||typeof p.buildingId!=='string'))throw new Error('Invalid metric origin or inferred access points.');
  if (!Number.isFinite(urban.heightMeters) || urban.heightMeters !== grid.height*grid.cellSizeMeters || !urban.designMask || typeof urban.designMask !== 'object' || Object.entries(urban.designMask).some(([i,v])=>!Number.isInteger(Number(i))||Number(i)<0||Number(i)>=count||v!==true) || !Array.isArray(urban.hypotheticalEdits)) throw new Error('Invalid metric design metadata.');
  return true;
}
export function pedestrianAllowed(environment,index) {
  if(!isRealCity(environment))return true;
  const {urban,layers}=environment,terrain=layers.static[index];
  if(['road','roadway','building','unverified','water','obstacle'].includes(terrain))return false;
  if(terrain==='crossing'&&!urban.crossingsEnabled&&!urban.designMask?.[index])return false;
  if(!artificialClearance(environment,index))return false;
  if(urban.designMask?.[index])return urban.freeClearanceMeters?.[index]>=robotRadius(urban.robot);
  const clearance=(urban.crossingsEnabled?urban.crossingClearanceMeters:urban.clearanceMeters)[index];
  return clearance>=robotRadius(urban.robot);
}
export function metricLinkMask(environment,index) {
  if(!isRealCity(environment))return undefined;
  const {urban,grid}=environment,prefix=urban.crossingsEnabled?'cross-':'',r=robotRadius(urban.robot),edges=urban.edgeClearance; let mask=0;
  const edge = (key,at,to) => (urban.designMask?.[index] || urban.designMask?.[to]) ? edges['free-'+key]?.[at] ?? -1 : edges[prefix+key][at];
  if(index>=grid.width&&edge('south',index-grid.width,index-grid.width)>=r)mask|=1;
  if(index%grid.width<grid.width-1&&edge('east',index,index+1)>=r)mask|=2;
  if(index<grid.width*(grid.height-1)&&edge('south',index,index+grid.width)>=r)mask|=4;
  if(index%grid.width&&edge('east',index-1,index-1)>=r)mask|=8;
  return mask;
}
export function metricConnection(environment,from,to) {
  if(!isRealCity(environment))return true;
  const delta=to-from,bit=delta===1?2:delta===-1?8:delta===environment.grid.width?4:delta===-environment.grid.width?1:0;
  return !!(metricLinkMask(environment,from)&bit);
}
export function gridToLocal(environment,x,y) { const size=environment.grid.cellSizeMeters;return {east:(x+.5)*size,north:environment.urban.heightMeters-(y+.5)*size}; }
export function localToGrid(environment,east,north) {const size=environment.grid.cellSizeMeters;return {x:Math.floor(east/size),y:Math.floor((environment.urban.heightMeters-north)/size)};}
export function gridToWorld(environment,x,y,height=0) {const p=gridToLocal(environment,x,y);return {x:p.east,y:height,z:-p.north};}
export function worldToGrid(environment,x,z) {return localToGrid(environment,x,-z);}
// WGS84 / UTM zone 18N, Snyder transverse-Mercator series. Validated against PyProj controls.
const a=6378137,e2=.0066943799901413165,k=.9996,ep=e2/(1-e2),rad=Math.PI/180;
export function geographicToUTM(longitude,latitude) {
 const phi=latitude*rad,lambda=(longitude+75)*rad,s=Math.sin(phi),c=Math.cos(phi),t=Math.tan(phi),N=a/Math.sqrt(1-e2*s*s),T=t*t,C=ep*c*c,A=c*lambda;
 const M=a*((1-e2/4-3*e2**2/64-5*e2**3/256)*phi-(3*e2/8+3*e2**2/32+45*e2**3/1024)*Math.sin(2*phi)+(15*e2**2/256+45*e2**3/1024)*Math.sin(4*phi)-35*e2**3/3072*Math.sin(6*phi));
 return {east:500000+k*N*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*ep)*A**5/120),north:k*(M+N*t*(A*A/2+(5-T+9*C+4*C*C)*A**4/24+(61-58*T+T*T+600*C-330*ep)*A**6/720))};
}
export function utmToGeographic(east,north) {
 const e1=(1-Math.sqrt(1-e2))/(1+Math.sqrt(1-e2)),mu=north/k/(a*(1-e2/4-3*e2**2/64-5*e2**3/256));
 const phi=mu+(3*e1/2-27*e1**3/32)*Math.sin(2*mu)+(21*e1**2/16-55*e1**4/32)*Math.sin(4*mu)+151*e1**3/96*Math.sin(6*mu)+1097*e1**4/512*Math.sin(8*mu),s=Math.sin(phi),c=Math.cos(phi),t=Math.tan(phi),C=ep*c*c,T=t*t,N=a/Math.sqrt(1-e2*s*s),R=a*(1-e2)/(1-e2*s*s)**1.5,D=(east-500000)/(N*k);
 return {latitude:(phi-N*t/R*(D*D/2-(5+3*T+10*C-4*C*C-9*ep)*D**4/24+(61+90*T+298*C+45*T*T-252*ep-3*C*C)*D**6/720))/rad,longitude:-75+(D-(1+2*T+C)*D**3/6+(5-2*C+28*T-3*C*C+8*ep+24*T*T)*D**5/120)/c/rad};
}

export function metricOccupancyClear(environment,index,occupied) {
 if(!environment.urban)return !occupied.has(index);
 const minimum=2*robotRadius(environment.urban.robot)/environment.grid.cellSizeMeters,w=environment.grid.width;
 for(const other of occupied)if(Math.hypot(index%w-other%w,Math.floor(index/w)-Math.floor(other/w))<minimum-1e-8)return false;
 return true;
}

/** Grid-authored barriers occupy their full square. Original footprints use exact polygon clearance. */
export function artificialClearance(environment,index) {
 const u=environment.urban;
 if((!u.manualEdits||!Object.keys(u.manualEdits).length)&&!u.hypotheticalEdits.some(e=>e.type==='closure'||e.type==='barrier'))return true;
 const barriers=u.hypotheticalEdits.filter(e=>e.type==='closure'||e.type==='barrier');
 const {urban,grid,layers,rules}=environment,r=robotRadius(urban.robot),s=grid.cellSizeMeters,w=grid.width,x=index%w,y=Math.floor(index/w),reach=Math.ceil(r/s+.5);
 for(let dy=-reach;dy<=reach;dy++)for(let dx=-reach;dx<=reach;dx++){
  const xx=x+dx,yy=y+dy;if(xx<0||xx>=w||yy<0||yy>=grid.height)continue;const at=yy*w+xx,t=layers.static[at];
  const authored=!!urban.manualEdits?.[at]||barriers.some(e=>e.changedCells.includes(at));
  const blocked=authored&&(t==='obstacle'||t==='construction'&&rules.constructionMode==='blocked'||layers.overlays[at]==='closure'||t==='building');
  if(blocked&&Math.hypot(Math.max(0,Math.abs(dx)*s-s/2),Math.max(0,Math.abs(dy)*s-s/2))<r-1e-8)return false;
 }return true;
}
