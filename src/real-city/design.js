import { isTraversable } from '../environment.js';
import { robotRadius } from './model.js';
/** Hypothetical design patches retain the immutable source geometry and explicit provenance. */
export function realCityIntervention(environment,type,center,{sizeMeters=9,protectedCells=[]}={}) {
 if(!environment.urban)throw new Error('Real-city intervention requires a metric environment.');
 if(!['closure','barrier','widen','connection','congestion','depot'].includes(type))throw new Error('Unknown real-city intervention.');
 const next=structuredClone(environment),u=next.urban,w=next.grid.width,h=next.grid.height,size=next.grid.cellSizeMeters,r=robotRadius(u.robot),protectedSet=new Set(protectedCells),changed=[];
 const cx=Array.isArray(center)?center[0]:center%w,cy=Array.isArray(center)?center[1]:Math.floor(center/w);
 if(!Number.isInteger(cx)||!Number.isInteger(cy)||cx<0||cy<0||cx>=w||cy>=h)throw new Error('Select a cell inside the real-city grid.');
 const index=cy*w+cx;
 if(type==='depot') { if(!isTraversable(next,index)||protectedSet.has(index)||next.layers.dynamic[index])throw new Error('Depot needs an accessible, unoccupied, unprotected pedestrian cell.'); for(let n=0;n<w*h;n++)if(next.layers.semantic[n]==='depot'){next.layers.semantic[n]=null;changed.push(n);}next.layers.semantic[index]='depot';changed.push(index); }
 else if(['closure','barrier','congestion'].includes(type)){if(!isTraversable(next,index)||protectedSet.has(index)||next.layers.semantic[index]||next.layers.dynamic[index])throw new Error('Choose an unprotected pedestrian cell for this treatment.');next.layers.static[index]=type==='congestion'?'crowd':'construction';changed.push(index);}
 else {
  if(!Number.isFinite(sizeMeters)||sizeMeters<3||sizeMeters>31)throw new Error('Editable design square must be 3–31 meters.');
  const half=sizeMeters/2;
  for(let y=Math.max(0,cy-Math.ceil(half/size));y<=Math.min(h-1,cy+Math.ceil(half/size));y++)for(let x=Math.max(0,cx-Math.ceil(half/size));x<=Math.min(w-1,cx+Math.ceil(half/size));x++){
   const at=y*w+x;if(protectedSet.has(at)||next.layers.semantic[at]||next.layers.dynamic[at]||u.freeClearanceMeters?.[at]<r||['building','obstacle'].includes(next.layers.static[at])||half-Math.max(Math.abs(x-cx),Math.abs(y-cy))*size<r)continue;
   if(isTraversable(next,at))continue;
   u.designMask ||= {};u.designMask[at]=true;next.layers.static[at]=type==='connection'?'crossing':'sidewalk';next.layers.overlays[at]=null;changed.push(at);
  }
 }
 if(!changed.length)throw new Error('No safe editable cells found; source buildings, trees and boundary clearance are protected.');
 u.hypotheticalEdits.push({type,center:[cx,cy],sizeMeters,changedCells:[...new Set(changed)],geometry:{type:'Polygon',coordinates:[[[cx*size-sizeMeters/2,u.heightMeters-cy*size-sizeMeters/2],[cx*size+sizeMeters/2,u.heightMeters-cy*size-sizeMeters/2],[cx*size+sizeMeters/2,u.heightMeters-cy*size+sizeMeters/2],[cx*size-sizeMeters/2,u.heightMeters-cy*size+sizeMeters/2],[cx*size-sizeMeters/2,u.heightMeters-cy*size-sizeMeters/2]]]},status:'Hypothetical design, not surveyed baseline infrastructure.'});
 next.name='Morningside Heights · hypothetical '+type;return next;
}
